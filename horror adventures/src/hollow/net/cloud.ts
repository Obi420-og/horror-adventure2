// Browser side of the account / cloud-save / supporter API (see /api).
// Everything degrades gracefully: when the API is not configured or offline,
// the game keeps saving locally and the store says it is unavailable.

import type { Tier } from '../content/supporter'

const ACCOUNT_KEY = 'hollow.account.v1'
const ENT_KEY = 'hollow.entitlements.v1'

export interface Account {
  userId: string
  token: string
}

function get(k: string) {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
function put(k: string, v: string | null) {
  try {
    if (v === null) localStorage.removeItem(k)
    else localStorage.setItem(k, v)
  } catch {
    /* ignore */
  }
}

export function storedAccount(): Account | null {
  try {
    const a = JSON.parse(get(ACCOUNT_KEY) ?? 'null') as Account | null
    return a && a.userId && a.token ? a : null
  } catch {
    return null
  }
}

/** Entitlements last confirmed by the server (cosmetic unlocks only read this cache). */
export function cachedEntitlements(): Tier[] {
  try {
    return (JSON.parse(get(ENT_KEY) ?? '[]') as Tier[]).filter((t) => t === 'tier_5' || t === 'tier_10')
  } catch {
    return []
  }
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function call<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body) headers.set('Content-Type', 'application/json')
  if (auth) {
    const a = await ensureAccount()
    headers.set('Authorization', `Bearer ${a.token}`)
  }
  let res: Response
  try {
    res = await fetch(path, { ...init, headers })
  } catch {
    throw new ApiError(0, 'Offline — could not reach the server.')
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (!res.ok) throw new ApiError(res.status, data.error ?? `Server error ${res.status}.`)
  return data
}

let creating: Promise<Account> | null = null
/** The anonymous account for this browser, created on first use. */
export function ensureAccount(): Promise<Account> {
  const a = storedAccount()
  if (a) return Promise.resolve(a)
  creating ??= call<Account>('/api/account', { method: 'POST' }, false).then((acc) => {
    put(ACCOUNT_KEY, JSON.stringify(acc))
    return acc
  }).finally(() => {
    creating = null
  })
  return creating
}

/** Use an account key copied from another device (carries purchases and cloud saves over). */
export async function linkAccount(key: string): Promise<Account> {
  const token = key.trim()
  const res = await fetch('/api/account', { headers: { Authorization: `Bearer ${token}` } })
  const data = (await res.json().catch(() => ({}))) as { userId?: string; error?: string }
  if (!res.ok || !data.userId) throw new ApiError(res.status, data.error ?? 'That key was not accepted.')
  const acc = { userId: data.userId, token }
  put(ACCOUNT_KEY, JSON.stringify(acc))
  return acc
}

export interface Me {
  userId: string
  entitlements: Tier[]
  pass: string
}

export async function fetchMe(): Promise<Me> {
  const me = await call<Me>('/api/account')
  put(ENT_KEY, JSON.stringify(me.entitlements))
  return me
}

/** Open Stripe Checkout (card or Cash App Pay). */
export async function startCheckout(tier: Tier) {
  const { url } = await call<{ url: string }>('/api/checkout', { method: 'POST', body: JSON.stringify({ tier }) })
  window.location.assign(url)
}

/** Claim this world's run-start kit: returns a single-use grant for the host to redeem. */
export async function claimKit(worldId: string): Promise<{ tier: Tier; grant: string }> {
  return call('/api/kit', { method: 'POST', body: JSON.stringify({ worldId }) })
}

/** Host side: check a pass or redeem a kit grant with the server. */
export async function verifyToken(token: string): Promise<{ k: string; uid: string; ent?: Tier[]; tier?: Tier; worldId?: string }> {
  return call('/api/verify', { method: 'POST', body: JSON.stringify({ token }) }, false)
}

// ——— Cloud saves ———

export interface CloudState {
  profile: Record<string, unknown> | null
  inventory: unknown
  ver: number
  world: { save: unknown; ver: number } | null
}

let profileVer = 0
let worldVer = 0

export async function loadCloud(): Promise<CloudState> {
  const s = await call<CloudState>('/api/save')
  profileVer = s.ver
  worldVer = s.world?.ver ?? 0
  return s
}

/** Versioned write; on a stale version, adopt the server's and retry once (last writer for the same account wins). */
async function putSave(kind: 'profile' | 'world', payload: Record<string, unknown>) {
  const attempt = () => call<{ ver: number }>('/api/save', { method: 'PUT', body: JSON.stringify({ kind, ver: kind === 'profile' ? profileVer : worldVer, ...payload }) })
  try {
    const { ver } = await attempt()
    if (kind === 'profile') profileVer = ver
    else worldVer = ver
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 409) throw err
    const s = await call<CloudState>('/api/save')
    profileVer = s.ver
    worldVer = s.world?.ver ?? 0
    const { ver } = await attempt()
    if (kind === 'profile') profileVer = ver
    else worldVer = ver
  }
}

export const saveProfileCloud = (profile: unknown, inventory: unknown) => putSave('profile', { profile, inventory })
export const saveWorldCloud = (save: unknown) => putSave('world', { save })

/** True once the API has answered at least once (so we know cloud saving is available). */
let available: boolean | null = null
export async function cloudAvailable(): Promise<boolean> {
  if (available !== null) return available
  try {
    const res = await fetch('/api/account?probe=1', { method: 'GET' })
    // 200 means the API is up and configured; 503 means not configured; 404 means no API at all.
    available = res.ok
  } catch {
    available = false
  }
  return available
}
