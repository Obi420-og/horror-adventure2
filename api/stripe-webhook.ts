// POST /api/stripe-webhook — the only place supporter packs are granted.
// Verifies Stripe's signature (HMAC-SHA256 over "timestamp.body", 5-minute
// tolerance), ignores replays by event id, checks the amount paid, then adds
// the entitlement to player:{uid}:entitlements in Upstash Redis.
// Card payments arrive as checkout.session.completed (payment_status "paid");
// delayed methods arrive later as checkout.session.async_payment_succeeded.

import { TIERS, configured, env, fail, hmacHex, json, redis, safeEqual, type Tier } from './_lib.js'

interface Session {
  id: string
  payment_status: string
  amount_total: number | null
  currency: string
  client_reference_id: string | null
  metadata?: Record<string, string>
}

async function validSignature(raw: string, header: string, secret: string) {
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=') as [string, string]))
  const t = Number(parts.t)
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false
  const expected = await hmacHex(secret, `${t}.${raw}`)
  // Stripe may send several v1 signatures during secret rotation.
  return header.split(',').some((kv) => kv.startsWith('v1=') && safeEqual(kv.slice(3), expected))
}

export default {
  async fetch(req: Request): Promise<Response> {
    if (req.method !== 'POST') return fail(405, 'Method not allowed.')
    const missing = configured('STRIPE_WEBHOOK_SECRET', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN')
    if (missing) return fail(503, missing)
    const raw = await req.text()
    const sig = req.headers.get('stripe-signature') ?? ''
    if (!(await validSignature(raw, sig, env('STRIPE_WEBHOOK_SECRET')!))) return fail(400, 'Bad signature.')
    const event = JSON.parse(raw) as { id: string; type: string; data: { object: Session } }
    if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') return json({ received: true })

    const s = event.data.object
    if (s.payment_status !== 'paid') return json({ received: true, pending: true })
    // Replays and retries are fine: each event is applied once.
    const first = await redis<string | null>('SET', `stripe:evt:${event.id}`, '1', 'NX', 'EX', 60 * 60 * 24 * 30)
    if (first === null) return json({ received: true, duplicate: true })

    const uid = s.metadata?.uid ?? s.client_reference_id ?? ''
    const tier = s.metadata?.tier as Tier
    if (!/^u_[0-9a-f]{20}$/.test(uid) || !(tier in TIERS)) return json({ received: true, ignored: 'bad metadata' })
    const minimum = tier === 'tier_10' ? TIERS.tier_10.cents - TIERS.tier_5.cents : TIERS.tier_5.cents
    if (s.currency !== 'usd' || (s.amount_total ?? 0) < minimum) return json({ received: true, ignored: 'amount mismatch' })

    const grant = tier === 'tier_10' ? ['tier_10', 'tier_5'] : ['tier_5']
    await redis('SADD', `player:${uid}:entitlements`, ...grant)
    await redis('SET', `purchase:${s.id}`, JSON.stringify({ uid, tier, amount: s.amount_total, at: Date.now() }))
    return json({ received: true, granted: grant })
  },
}
