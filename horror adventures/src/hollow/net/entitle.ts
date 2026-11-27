// Applying supporter perks and kits on the machine that runs the world.
// The token (a signed pass or a single-use kit grant) is checked with the
// server first; only then are perks or items applied. Clients send tokens to
// the host instead of applying anything themselves.

import type { World } from '../sim/types'
import type { Tier } from '../content/supporter'
import { grantKit, setPerks } from '../sim/loadout'
import { emit, setActor } from '../sim/world'
import { verifyToken } from './cloud'

const top = (ents: Tier[] = []): Tier | null => (ents.includes('tier_10') ? 'tier_10' : ents.includes('tier_5') ? 'tier_5' : null)

/** Verify `token` with the server and apply it to player `pid`. Returns an error message or null. */
export async function redeemToken(world: () => World, pid: string, token: string): Promise<string | null> {
  let data: Awaited<ReturnType<typeof verifyToken>>
  try {
    data = await verifyToken(token)
  } catch (err) {
    return (err as Error).message
  }
  const w = world()
  const p = w.players.find((o) => o.id === pid)
  if (!p) return 'Player left.'
  setActor(pid)
  try {
    if (data.k === 'pass') {
      const tier = top(data.ent)
      if (!tier) return null
      // One account's perks follow one survivor per world.
      if (w.players.some((o) => o.id !== pid && o.perks?.uid === data.uid)) return 'Those supporter perks are already in use by another survivor here.'
      setPerks(w, p, tier, data.uid)
      return null
    }
    if (data.k === 'kit' && data.tier) {
      const err = grantKit(w, p, data.tier, data.uid)
      if (err) emit(w, { type: 'toast', text: err })
      return err
    }
    return 'Not a supporter token.'
  } finally {
    setActor(null)
  }
}
