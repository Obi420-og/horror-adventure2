// Cloud saves (Upstash Redis), versioned with atomic compare-and-set.
//
// GET /api/save                → { profile, inventory, ver, world: { save, ver } | null }
// PUT /api/save { kind: 'profile', ver, profile, inventory }
//       writes player:{uid}:profile and player:{uid}:inventory (guarded by player:{uid}:ver)
// PUT /api/save { kind: 'world', ver, save }
//       writes game:solo-{uid}:world (guarded by game:solo-{uid}:ver); online
//       rooms are saved by the co-op relay under game:{room}:world instead.
// A stale `ver` gets 409 with the current version, so two tabs can't clobber each other.

import { body, casWrite, configured, fail, json, rateOk, redis, userFrom } from './_lib.js'

const TTL = 60 * 60 * 24 * 180

export default {
  async fetch(req: Request): Promise<Response> {
    const missing = configured('HOLLOW_AUTH_SECRET', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN')
    if (missing) return fail(503, missing)
    const uid = await userFrom(req)
    if (!uid) return fail(401, 'Not signed in.')
    const room = `solo-${uid}`
    if (req.method === 'GET') {
      const [profile, inventory, ver, world, wver] = await Promise.all([
        redis<string | null>('GET', `player:${uid}:profile`),
        redis<string | null>('GET', `player:${uid}:inventory`),
        redis<string | null>('GET', `player:${uid}:ver`),
        redis<string | null>('GET', `game:${room}:world`),
        redis<string | null>('GET', `game:${room}:ver`),
      ])
      return json({
        profile: profile ? JSON.parse(profile) : null,
        inventory: inventory ? JSON.parse(inventory) : null,
        ver: Number(ver ?? 0),
        world: world ? { save: JSON.parse(world), ver: Number(wver ?? 0) } : null,
      })
    }
    if (req.method === 'PUT') {
      if (!(await rateOk(`save:${uid}`, 40, 60))) return fail(429, 'Saving too often.')
      const b = await body<{ kind?: string; ver?: number; profile?: unknown; inventory?: unknown; save?: unknown }>(req)
      if (!b) return fail(400, 'Bad request.')
      if (b.kind === 'profile') {
        const p = JSON.stringify(b.profile ?? {})
        const inv = JSON.stringify(b.inventory ?? null)
        if (p.length > 64_000 || inv.length > 64_000) return fail(413, 'Profile too large.')
        const nv = await casWrite(`player:${uid}:ver`, Number(b.ver) || 0, [[`player:${uid}:profile`, p], [`player:${uid}:inventory`, inv]], TTL)
        if (nv === -1) return json({ error: 'stale', ver: Number((await redis<string | null>('GET', `player:${uid}:ver`)) ?? 0) }, 409)
        return json({ ver: nv })
      }
      if (b.kind === 'world') {
        const s = JSON.stringify(b.save ?? null)
        if (s.length > 900_000) return fail(413, 'World too large for cloud save.')
        const nv = await casWrite(`game:${room}:ver`, Number(b.ver) || 0, [[`game:${room}:world`, s]], TTL)
        if (nv === -1) return json({ error: 'stale', ver: Number((await redis<string | null>('GET', `game:${room}:ver`)) ?? 0) }, 409)
        return json({ ver: nv })
      }
      return fail(400, 'Unknown save kind.')
    }
    return fail(405, 'Method not allowed.')
  },
}
