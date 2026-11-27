// Persistence for online rooms, backed by Upstash Redis over its REST API.
//
// The host's browser runs the authoritative simulation, so simultaneous
// harvesting, building and pickups are already serialised by its single tick.
// What Redis adds is durability and safe hand-over:
//
//   game:{room}:meta      hash   seed, difficulty, hostKey, createdAt          (TTL 7d)
//   game:{room}:world     string persistent world (structures, depleted nodes,
//                                felled trees, lore, bestiary, inventories…)  (TTL 7d)
//   game:{room}:ver       int    world version for compare-and-set writes      (TTL 7d)
//   game:{room}:players   hash   pid -> {name, appearance, scrip, level, seen}  (TTL 7d)
//   game:{room}:live      string ephemeral positions/aim/monsters/projectiles   (TTL 30s)
//   game:{room}:host      string lease: which connection is authoritative      (TTL 20s, renewed)
//
// World writes are atomic compare-and-set (a Lua script): a write carrying a
// stale version — say from a second tab that also thinks it is the host — is
// rejected instead of clobbering newer state. The host lease (SET NX PX) makes
// sure only one browser at a time can be authoritative for a room.
//
// Without UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN everything here is
// a no-op and rooms live only as long as the host is connected.

import { readFileSync, existsSync } from 'node:fs'
import { randomBytes } from 'node:crypto'

// Minimal .env loader (no dependency): KEY=value lines, existing env wins.
for (const file of ['.env.local', '.env']) {
  if (!existsSync(file)) continue
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = raw.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

const cleanEnv = (value) => String(value ?? '').trim().replace(/^["']|["']$/g, '')
const URL_ = cleanEnv(process.env.UPSTASH_REDIS_REST_URL).replace(/\/+$/, '')
const TOKEN = cleanEnv(process.env.UPSTASH_REDIS_REST_TOKEN)
export let enabled = Boolean(URL_ && TOKEN)
let lastRedisError = null

function disableRedis(err) {
  lastRedisError = err.message
  if (!enabled) return
  enabled = false
  console.error(`[relay/store] Redis disabled: ${err.message}`)
}

const DAY = 24 * 60 * 60
const ROOM_TTL = 7 * DAY
const LIVE_TTL = 30
const LEASE_MS = 20_000

const k = (room, part) => `game:${room}:${part}`

/** Run one Redis command through the REST API. */
async function cmd(...args) {
  if (!enabled) return null
  try {
    const res = await fetch(URL_, {
      method: 'POST',
      headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok || body.error) throw new Error(`redis ${args[0]}: ${body.error ?? res.status}`)
    return body.result
  } catch (err) {
    disableRedis(err)
    throw err
  }
}

/** Several commands in one round trip (not atomic; use the Lua script for that). */
async function pipeline(cmds) {
  if (!enabled || !cmds.length) return []
  try {
    const res = await fetch(`${URL_}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(cmds),
    })
    const body = await res.json().catch(() => [])
    if (!res.ok) throw new Error(`redis pipeline: ${res.status}`)
    return body.map((r) => r.result)
  } catch (err) {
    disableRedis(err)
    throw err
  }
}

/** A real round-trip to Redis, not just a check that the env vars exist. */
export async function health() {
  if (!URL_ || !TOKEN) return { configured: false, ok: false, error: 'UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN are not set' }
  if (!enabled) return { configured: true, ok: false, error: lastRedisError ?? 'Redis was disabled after an earlier command failed' }
  try {
    const pong = await cmd('PING')
    if (pong !== 'PONG') return { configured: true, ok: false, error: `unexpected PING reply: ${pong}` }
    // A read-only or mis-scoped token can PING but fail every room write.
    await cmd('SET', 'hollow:health', 'ok', 'EX', 60)
    await cmd('DEL', 'hollow:health')
    return { configured: true, ok: true, error: null }
  } catch (err) {
    return { configured: true, ok: false, error: err.message }
  }
}

// KEYS[1]=ver KEYS[2]=world  ARGV[1]=expected version ARGV[2]=json ARGV[3]=ttl
// Returns the new version, or -1 when the caller's version is stale.
const CAS_WORLD = `
local cur = tonumber(redis.call('GET', KEYS[1]) or '0')
if tonumber(ARGV[1]) ~= cur then return -1 end
redis.call('SET', KEYS[2], ARGV[2], 'EX', ARGV[3])
local nv = redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], ARGV[3])
return nv`

// KEYS[1]=host lease  ARGV[1]=owner ARGV[2]=ms. Take the lease if free or already ours.
const TAKE_LEASE = `
local cur = redis.call('GET', KEYS[1])
if (not cur) or cur == ARGV[1] then
  redis.call('SET', KEYS[1], ARGV[1], 'PX', ARGV[2])
  return 1
end
return 0`

/** Register a brand-new room. Returns the secret key the host needs to resume it later. */
export async function createRoom(room, owner) {
  const hostKey = randomBytes(12).toString('hex')
  if (!enabled) return { hostKey, version: 0, persistent: false }
  try {
    await pipeline([
      ['HSET', k(room, 'meta'), 'hostKey', hostKey, 'createdAt', String(Date.now())],
      ['EXPIRE', k(room, 'meta'), String(ROOM_TTL)],
      ['SET', k(room, 'ver'), '0', 'EX', String(ROOM_TTL)],
      ['SET', k(room, 'host'), owner, 'PX', String(LEASE_MS)],
    ])
    return { hostKey, version: 0, persistent: true }
  } catch (err) {
    // A bad/misconfigured Redis must not stop people playing. The room still
    // runs in memory; it just won't survive the host closing the tab.
    console.error(`[relay/store] room ${room} opened without Redis: ${err.message}`)
    return { hostKey, version: 0, persistent: false }
  }
}

/** Resume a saved room: checks the host key and takes the lease. Returns the saved world or an error. */
export async function resumeRoom(room, hostKey, owner) {
  if (!enabled) return { error: 'Online rooms are not saved on this relay (no Upstash Redis configured).' }
  const [meta, world, ver] = await pipeline([
    ['HGETALL', k(room, 'meta')],
    ['GET', k(room, 'world')],
    ['GET', k(room, 'ver')],
  ])
  const m = {}
  for (let i = 0; i < (meta ?? []).length; i += 2) m[meta[i]] = meta[i + 1]
  if (!m.hostKey) return { error: `No saved campaign with the code ${room}.` }
  if (m.hostKey !== hostKey) return { error: 'That campaign belongs to another host.' }
  const got = await cmd('EVAL', TAKE_LEASE, '1', k(room, 'host'), owner, String(LEASE_MS))
  if (got !== 1) return { error: 'That campaign is already being hosted from somewhere else.' }
  return { world: world ? JSON.parse(world) : null, version: Number(ver ?? 0) }
}

/** Keep the host lease alive. Returns false if someone else holds it. */
export async function renewLease(room, owner) {
  if (!enabled) return true
  return (await cmd('EVAL', TAKE_LEASE, '1', k(room, 'host'), owner, String(LEASE_MS))) === 1
}

export async function releaseLease(room, owner) {
  if (!enabled) return
  const cur = await cmd('GET', k(room, 'host'))
  if (cur === owner) await cmd('DEL', k(room, 'host'))
}

/** Atomic world write. Returns the new version, or -1 if `expected` is stale. */
export async function saveWorld(room, expected, world) {
  if (!enabled) return expected + 1
  const json = typeof world === 'string' ? world : JSON.stringify(world)
  const nv = await cmd('EVAL', CAS_WORLD, '2', k(room, 'ver'), k(room, 'world'), String(expected), json, String(ROOM_TTL))
  if (nv === -1) return -1
  // Per-player summaries for quick lookups and reconnects; refresh room TTLs.
  const players = (typeof world === 'string' ? JSON.parse(world) : world).players ?? []
  const cmds = [['EXPIRE', k(room, 'meta'), String(ROOM_TTL)]]
  if (players.length) {
    const fields = []
    for (const p of players) fields.push(p.id, JSON.stringify({ name: p.name, appearance: p.appearance, scrip: p.scrip, level: p.level, seen: p.seen, at: Date.now() }))
    cmds.push(['HSET', k(room, 'players'), ...fields], ['EXPIRE', k(room, 'players'), String(ROOM_TTL)])
  }
  await pipeline(cmds)
  return nv
}

/** Ephemeral real-time state, overwritten often and allowed to expire. */
export async function saveLive(room, live) {
  if (!enabled) return
  await cmd('SET', k(room, 'live'), JSON.stringify(live), 'EX', String(LIVE_TTL))
}

export async function roomExists(room) {
  if (!enabled) return false
  return (await cmd('EXISTS', k(room, 'meta'))) === 1
}
