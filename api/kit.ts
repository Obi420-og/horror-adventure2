// POST /api/kit { worldId } → { tier, grant }
// A supporter's run-start kit can be claimed once per world. The claim is
// recorded atomically (SET NX) before a signed, single-use grant is issued;
// the host redeems the grant through /api/verify before adding any items, so
// reconnecting, refreshing or replaying a request cannot duplicate the kit.

import { body, configured, entitlements, fail, json, rateOk, redis, sign, topTier, userFrom } from './_lib.js'

export default {
  async fetch(req: Request): Promise<Response> {
    if (req.method !== 'POST') return fail(405, 'Method not allowed.')
    const missing = configured('HOLLOW_AUTH_SECRET', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN')
    if (missing) return fail(503, missing)
    const uid = await userFrom(req)
    if (!uid) return fail(401, 'Not signed in.')
    if (!(await rateOk(`kit:${uid}`, 20, 600))) return fail(429, 'Slow down.')
    const b = await body<{ worldId?: string }>(req)
    const worldId = String(b?.worldId ?? '').slice(0, 64)
    if (!/^[A-Za-z0-9:_-]{3,64}$/.test(worldId)) return fail(400, 'Bad world id.')
    const tier = topTier(await entitlements(uid))
    if (!tier) return fail(403, 'No supporter pack on this account.')
    const ok = await redis<string | null>('SET', `player:${uid}:kit:${worldId}`, tier, 'NX', 'EX', 60 * 60 * 24 * 120)
    if (ok === null) return fail(409, 'This world’s supporter kit was already claimed.')
    const nonce = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join('')
    const grant = await sign({ k: 'kit', uid, worldId, tier, nonce, exp: Date.now() + 15 * 60_000 })
    return json({ tier, grant })
  },
}
