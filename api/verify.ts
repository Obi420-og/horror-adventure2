// POST /api/verify { token } → the token's payload if it is genuine.
// Used by whoever runs the world (the host) before applying supporter perks:
//   pass  — entitlement proof from /api/account (reusable until it expires)
//   kit   — single-use kit grant from /api/kit (consumed here, atomically)

import { body, configured, fail, json, redis, verify } from './_lib.js'

export default {
  async fetch(req: Request): Promise<Response> {
    if (req.method !== 'POST') return fail(405, 'Method not allowed.')
    const missing = configured('HOLLOW_AUTH_SECRET', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN')
    if (missing) return fail(503, missing)
    const b = await body<{ token?: string }>(req)
    const data = await verify<{ k: string; uid: string; nonce?: string }>(b?.token ?? '')
    if (!data) return fail(400, 'Invalid or expired token.')
    if (data.k === 'kit') {
      const fresh = await redis<string | null>('SET', `grant:${data.nonce}`, '1', 'NX', 'EX', 60 * 60 * 24 * 2)
      if (fresh === null) return fail(409, 'That kit has already been handed out.')
      return json(data)
    }
    if (data.k === 'pass') return json(data)
    return fail(400, 'Not a verifiable token.')
  },
}
