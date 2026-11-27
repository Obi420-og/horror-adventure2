// POST /api/account          → create an anonymous account { userId, token }
// GET  /api/account          → { userId, entitlements, pass } for the bearer
//   `pass` is a short-lived signed proof of entitlements that a co-op host can
//   check with /api/verify, so a client can't claim supporter perks it lacks.

import { configured, entitlements, fail, json, newAccount, rateOk, redis, sign, userFrom } from './_lib.js'

export default {
  async fetch(req: Request): Promise<Response> {
    const missing = configured('HOLLOW_AUTH_SECRET', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN')
    if (missing) return fail(503, missing)
    if (req.method === 'POST') {
      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
      if (!(await rateOk(`acct:${ip}`, 20, 3600))) return fail(429, 'Too many new accounts from here. Try again later.')
      const { id, token } = await newAccount()
      await redis('HSET', `player:${id}:meta`, 'createdAt', Date.now())
      return json({ userId: id, token }, 201)
    }
    if (req.method === 'GET' && new URL(req.url).searchParams.has('probe')) return json({ ok: true })
    if (req.method === 'GET') {
      const uid = await userFrom(req)
      if (!uid) return fail(401, 'Not signed in.')
      const ents = await entitlements(uid)
      const pass = await sign({ k: 'pass', uid, ent: ents, exp: Date.now() + 6 * 3600_000 })
      return json({ userId: uid, entitlements: ents, pass })
    }
    return fail(405, 'Method not allowed.')
  },
}
