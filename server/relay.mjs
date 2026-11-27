// The Hollow — co-op relay server.
//
// A small WebSocket relay: the host's browser runs the authoritative world;
// this server pairs people by room code, forwards messages, and (when Upstash
// Redis is configured) persists each room so a campaign survives the host
// closing the tab and can be resumed later with the same code. See store.mjs.
//
//   npm run relay            (defaults to port 8787)
//   PORT=9000 npm run relay
//
// Players then enter ws://<this machine>:8787 in the game's Co-op screen.
// Vercel cannot hold WebSocket sessions, so run this anywhere Node runs.

import { createServer } from 'node:http'
import { WebSocketServer } from 'ws'
import * as store from './store.mjs'

const PORT = Number(process.env.PORT || 8787)
const MAX_PLAYERS = 4
const rooms = new Map() // code -> { host, owner, clients: Map<id, ws>, saving: Promise, liveT }
let nextId = 1

const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
async function freshCode() {
  for (let tries = 0; tries < 50; tries++) {
    const c = Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join('')
    if (rooms.has(c)) continue
    if (await store.roomExists(c).catch(() => false)) continue
    return c
  }
  throw new Error('no free room codes')
}

const send = (ws, msg) => {
  if (ws.readyState === 1) ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg))
}

/** Pull the ephemeral, fast-changing part of a snapshot for the live key. */
function liveState(snap) {
  return {
    t: Date.now(),
    time: snap.time,
    players: (snap.players ?? []).map((p) => ({ id: p.id, x: Math.round(p.x), y: Math.round(p.y), facing: +p.facing.toFixed(2), aim: p.aim, hp: Math.round(p.hp), state: p.state })),
    monsters: (snap.enemies ?? []).filter((e) => e.ai !== 'dead').map((e) => ({ id: e.id, kind: e.kind, x: Math.round(e.x), y: Math.round(e.y), ai: e.ai, hp: Math.round(e.hp) })),
    projectiles: (snap.projectiles ?? []).length,
  }
}

const httpServer = createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' })
    res.end()
    return
  }
  if (req.url === '/health') {
    const redis = await store.health()
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
    })
    res.end(JSON.stringify({ ok: true, redis: redis.ok, redisConfigured: redis.configured, redisError: redis.error, rooms: rooms.size }))
    return
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' })
  res.end('Not found')
})

const wss = new WebSocketServer({ server: httpServer, maxPayload: 8 * 1024 * 1024 })

wss.on('connection', async (ws, req) => {
  const url = new URL(req.url ?? '/', 'http://relay')
  const role = url.searchParams.get('role')
  const id = `c${nextId++}`
  ws.isAlive = true
  ws.on('pong', () => (ws.isAlive = true))

  if (role === 'host') {
    // Buffer anything the host sends while we talk to Redis.
    const early = []
    const buffer = (raw) => early.push(raw)
    ws.on('message', buffer)
    const owner = `${id}:${Date.now()}`
    const resume = (url.searchParams.get('resume') || '').toUpperCase()
    let room
    let hello
    try {
      if (resume) {
        if (rooms.has(resume)) {
          send(ws, { t: 'error', message: `The campaign ${resume} is already being hosted.` })
          return ws.close()
        }
        const r = await store.resumeRoom(resume, url.searchParams.get('key') || '', owner)
        if (r.error) {
          send(ws, { t: 'error', message: r.error })
          return ws.close()
        }
        room = resume
        hello = { t: 'room', room, persistent: true, restore: r.world, version: r.version }
        console.log(`[relay] room ${room} resumed (v${r.version})`)
      } else {
        room = await freshCode()
        const { hostKey, version, persistent } = await store.createRoom(room, owner)
        hello = { t: 'room', room, hostKey, persistent, version }
        console.log(`[relay] room ${room} opened${persistent ? ' (persistent)' : ' (in-memory fallback)'}`)
      }
    } catch (err) {
      console.error('[relay] store error', err.message)
      send(ws, { t: 'error', message: 'The relay could not reach its room store. Try again in a moment.' })
      return ws.close()
    }
    const r = { host: ws, owner, clients: new Map(), saving: Promise.resolve(), liveT: 0 }
    rooms.set(room, r)
    send(ws, hello)

    // Keep the authoritative-host lease; lose it and this host must stop.
    const lease = setInterval(async () => {
      try {
        if (!(await store.renewLease(room, owner))) {
          send(ws, { t: 'error', message: 'Another browser took over hosting this campaign.' })
          ws.close()
        }
      } catch (err) {
        console.error('[relay] lease', err.message)
      }
    }, 8000)

    const onMessage = (raw) => {
      let msg
      try {
        msg = JSON.parse(String(raw))
      } catch {
        return
      }
      // Persistence: serialise writes per room; compare-and-set in Redis.
      if (msg.t === 'persist') {
        r.saving = r.saving.then(async () => {
          try {
            const nv = await store.saveWorld(room, Number(msg.ver) || 0, msg.save)
            send(ws, nv === -1 ? { t: 'persist-conflict' } : { t: 'persisted', ver: nv })
          } catch (err) {
            console.error('[relay] persist', err.message)
          }
        })
        return
      }
      if (msg.t === 'snap' && store.enabled && Date.now() - r.liveT > 2000) {
        r.liveT = Date.now()
        store.saveLive(room, liveState(msg.snap)).catch((err) => console.error('[relay] live', err.message))
      }
      if (msg.to) {
        const target = r.clients.get(msg.to)
        if (!target) return
        if (msg.t === 'kick') {
          send(target, msg)
          target.close()
          return
        }
        send(target, String(raw))
      } else for (const c of r.clients.values()) send(c, String(raw))
    }
    ws.off('message', buffer)
    ws.on('message', onMessage)
    for (const raw of early) onMessage(raw)

    ws.on('close', async () => {
      clearInterval(lease)
      if (rooms.get(room) !== r) return
      for (const c of r.clients.values()) {
        send(c, { t: 'error', message: store.enabled ? `The host has left. The campaign is saved — they can resume it with the code ${room}.` : 'The host has left. The campaign is over for now.' })
        c.close()
      }
      rooms.delete(room)
      await r.saving.catch(() => {})
      await store.releaseLease(room, owner).catch(() => {})
      console.log(`[relay] room ${room} closed`)
    })
    return
  }

  if (role === 'join') {
    const room = (url.searchParams.get('room') || '').toUpperCase()
    const r = rooms.get(room)
    if (!r) {
      const saved = await store.roomExists(room).catch(() => false)
      send(ws, { t: 'error', message: saved ? `The campaign ${room} is saved, but its host is offline. Ask them to resume it.` : `No campaign with the code ${room || '(blank)'}.` })
      ws.close()
      return
    }
    if (r.clients.size >= MAX_PLAYERS - 1) {
      send(ws, { t: 'error', message: 'That campaign is full (4 players).' })
      ws.close()
      return
    }
    r.clients.set(id, ws)
    ws.on('message', (raw) => {
      let msg
      try {
        msg = JSON.parse(String(raw))
      } catch {
        return
      }
      if (msg.t === 'hello') msg = { t: 'joined', from: id, name: String(msg.name || 'Survivor').slice(0, 24), appearance: msg.appearance, resume: msg.resume }
      else msg.from = id
      send(r.host, msg)
    })
    ws.on('close', () => {
      r.clients.delete(id)
      send(r.host, { t: 'left', from: id })
    })
    return
  }

  ws.close()
})

// Drop dead connections.
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      ws.terminate()
      continue
    }
    ws.isAlive = false
    ws.ping()
  }
}, 15000)

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`[relay] The Hollow co-op relay listening on ws://0.0.0.0:${PORT}${store.enabled ? ' · rooms persisted to Upstash Redis' : ' · no Upstash Redis configured (rooms are not saved)'}`)
})
