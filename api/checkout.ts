// POST /api/checkout { tier } → { url } of a Stripe Checkout page.
// Pay by card or Cash App Pay (Stripe's `cashapp` payment method, USD only).
// The price is decided here, never by the client: the $10 pack costs $5 for
// someone who already owns the $5 pack. Nothing is granted until Stripe's
// signed webhook confirms payment (see stripe-webhook.ts).

import { TIERS, configured, entitlements, env, fail, json, body, rateOk, userFrom, type Tier } from './_lib.js'

export default {
  async fetch(req: Request): Promise<Response> {
    if (req.method !== 'POST') return fail(405, 'Method not allowed.')
    const missing = configured('HOLLOW_AUTH_SECRET', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'STRIPE_SECRET_KEY')
    if (missing) return fail(503, missing)
    const uid = await userFrom(req)
    if (!uid) return fail(401, 'Not signed in.')
    if (!(await rateOk(`checkout:${uid}`, 10, 600))) return fail(429, 'Too many checkout attempts. Wait a few minutes.')
    const b = await body<{ tier?: string }>(req)
    const tier = b?.tier as Tier
    if (!tier || !(tier in TIERS)) return fail(400, 'Unknown supporter tier.')
    const owned = await entitlements(uid)
    if (owned.includes(tier) || (tier === 'tier_5' && owned.includes('tier_10'))) return fail(409, 'You already own this pack.')
    const upgrade = tier === 'tier_10' && owned.includes('tier_5')
    const cents = upgrade ? TIERS.tier_10.cents - TIERS.tier_5.cents : TIERS[tier].cents

    const origin = env('PUBLIC_URL') || new URL(req.url).origin
    const form = new URLSearchParams()
    form.set('mode', 'payment')
    form.append('payment_method_types[]', 'card')
    form.append('payment_method_types[]', 'cashapp')
    form.set('line_items[0][quantity]', '1')
    form.set('line_items[0][price_data][currency]', 'usd')
    form.set('line_items[0][price_data][unit_amount]', String(cents))
    form.set('line_items[0][price_data][product_data][name]', `The Hollow — ${TIERS[tier].name}${upgrade ? ' (upgrade)' : ''}`)
    form.set('line_items[0][price_data][product_data][description]', tier === 'tier_10' ? 'Founder’s Tactical Hatchet, +30 max health, +4 pack slots, founder aura & badge, run-start supply drop.' : 'Weathered duster, torch tint, +15 max health, +2 pack slots, run-start care package.')
    form.set('client_reference_id', uid)
    form.set('metadata[uid]', uid)
    form.set('metadata[tier]', tier)
    form.set('metadata[cents]', String(cents))
    form.set('payment_intent_data[metadata][uid]', uid)
    form.set('payment_intent_data[metadata][tier]', tier)
    form.set('success_url', `${origin}/?supporter=success&session_id={CHECKOUT_SESSION_ID}`)
    form.set('cancel_url', `${origin}/?supporter=cancel`)

    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env('STRIPE_SECRET_KEY')}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': `${uid}-${tier}-${Math.floor(Date.now() / 60000)}` },
      body: form,
    })
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: { message?: string } }
    if (!res.ok || !data.url) return fail(502, data.error?.message ?? 'Stripe did not create a checkout session.')
    return json({ url: data.url })
  },
}
