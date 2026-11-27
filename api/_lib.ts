// Shared helpers for the serverless API (Vercel functions; also served by the
// Vite dev server through the middleware in vite.config.ts).
//
// Nothing here trusts the browser: purchases are granted only by a verified
// Stripe webhook, entitlements and kit claims live in Upstash Redis keyed to
// the account, and the tokens the game passes around are HMAC-signed.

export const env = (k: string) => (typeof process !== 'undefined' ? process.env[k] : undefined)

// ——— Responses ———

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } })
}
export const fail = (status: number, error: string) => json({ error }, status)

export async function body<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T
  } catch {
    return null
  }
}

// ——— Upstash Redis (REST) ———

export const redisReady = () => Boolean(env('UPSTASH_REDIS_REST_URL') && env('UPSTASH_REDIS_REST_TOKEN'))

export async function redis<T = unknown>(...args: (string | number)[]): Promise<T> {
  const res = await fetch(env('UPSTASH_REDIS_REST_URL')!, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('UPSTASH_REDIS_REST_TOKEN')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args.map(String)),
  })
  const out = (await res.json().catch(() => ({}))) as { result?: T; error?: string }
  if (!res.ok || out.error) throw new Error(`redis ${args[0]}: ${out.error ?? res.status}`)
  return out.result as T
}

/** Atomic compare-and-set of a JSON document guarded by a version key. Returns the new version or -1. */
const CAS = `
local cur = tonumber(redis.call('GET', KEYS[1]) or '0')
if tonumber(ARGV[1]) ~= cur then return -1 end
for i = 2, #KEYS do redis.call('SET', KEYS[i], ARGV[i], 'EX', ARGV[#ARGV]) end
local nv = redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], ARGV[#ARGV])
return nv`

export async function casWrite(verKey: string, expected: number, docs: [string, string][], ttl: number): Promise<number> {
  const keys = [verKey, ...docs.map((d) => d[0])]
  const argv = [String(expected), ...docs.map((d) => d[1]), String(ttl)]
  return redis<number>('EVAL', CAS, keys.length, ...keys, ...argv)
}

/** Fixed-window rate limit: true if the caller is still under `max` per `seconds`. */
export async function rateOk(key: string, max: number, seconds: number) {
  const n = await redis<number>('INCR', `rl:${key}`)
  if (n === 1) await redis('EXPIRE', `rl:${key}`, seconds)
  return n <= max
}

// ——— Signing ———

const enc = new TextEncoder()
const b64u = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const unb64u = (s: string) => {
  const t = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))
  return Uint8Array.from(t, (c) => c.charCodeAt(0))
}

async function hmac(secret: string, data: string): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return crypto.subtle.sign('HMAC', key, enc.encode(data))
}
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

/** Constant-time string compare. */
export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

export const authSecret = () => env('HOLLOW_AUTH_SECRET') ?? ''

/** A signed, expiring token carrying a small JSON payload. */
export async function sign(payload: Record<string, unknown>): Promise<string> {
  const p = b64u(enc.encode(JSON.stringify(payload)))
  return `${p}.${b64u(await hmac(authSecret(), p))}`
}
export async function verify<T extends Record<string, unknown>>(token: string): Promise<T | null> {
  const [p, s] = String(token).split('.')
  if (!p || !s) return null
  if (!safeEqual(s, b64u(await hmac(authSecret(), p)))) return null
  try {
    const data = JSON.parse(new TextDecoder().decode(unb64u(p))) as T & { exp?: number }
    if (data.exp && Date.now() > data.exp) return null
    return data
  } catch {
    return null
  }
}

// ——— Accounts ———
// Anonymous accounts: an id plus a signed "account key". The key lives in the
// player's browser and can be copied to another device to carry purchases over.

export async function newAccount() {
  const id = `u_${[...crypto.getRandomValues(new Uint8Array(10))].map((b) => b.toString(16).padStart(2, '0')).join('')}`
  const token = await sign({ uid: id, k: 'acct' })
  return { id, token }
}

export async function userFrom(req: Request): Promise<string | null> {
  const h = req.headers.get('authorization') ?? ''
  const tok = h.startsWith('Bearer ') ? h.slice(7) : ''
  if (!tok) return null
  const d = await verify<{ uid: string; k: string }>(tok)
  return d && d.k === 'acct' && /^u_[0-9a-f]{20}$/.test(d.uid) ? d.uid : null
}

export function configured(...keys: string[]): string | null {
  const missing = keys.filter((k) => !env(k))
  return missing.length ? `The server is missing ${missing.join(', ')}. See .env.example.` : null
}

// ——— Entitlements ———

export const TIERS = {
  tier_5: { name: 'Survivor’s Gratitude Pack', cents: 500 },
  tier_10: { name: 'Vanguard — Founder’s Arsenal Pack', cents: 1000 },
} as const
export type Tier = keyof typeof TIERS

export async function entitlements(uid: string): Promise<Tier[]> {
  const list = (await redis<string[]>('SMEMBERS', `player:${uid}:entitlements`)) ?? []
  return list.filter((t): t is Tier => t in TIERS)
}

export const topTier = (ents: Tier[]): Tier | null => (ents.includes('tier_10') ? 'tier_10' : ents.includes('tier_5') ? 'tier_5' : null)

/** HMAC-SHA256 hex, as Stripe uses for webhook signatures. */
export async function hmacHex(secret: string, data: string) {
  return hex(await hmac(secret, data))
}
