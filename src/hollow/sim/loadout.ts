// Per-player loadout: inventory upgrades (pack tier) and verified supporter
// perks. Everything that changes capacity or max health goes through
// applyLoadout, so the numbers always agree.
//
// setPerks and grantKit are NOT in the client action table: only the machine
// running the world calls them, after the server has verified the player's
// signed pass or single-use kit grant (see net/cloud.ts).

import { BAGS, BASE_CARRY, BASE_HOTBAR, BASE_SLOTS, SUPPORTER, type Tier } from '../content/supporter'
import { ITEMS } from '../content/items'
import type { Player, World } from './types'
import { addItem } from './inventory'
import { emit, stat } from './world'

export function bagOf(p: Player) {
  return BAGS[Math.max(0, Math.min(BAGS.length - 1, p.bagTier ?? 0))]
}

export function carryLimit(p: Player): number {
  return BASE_CARRY + bagOf(p).carry
}

/** Recompute slots, hotbar and max health. Inventories only ever grow. */
export function applyLoadout(p: Player) {
  const perk = p.perks ? SUPPORTER[p.perks.tier] : null
  const slots = BASE_SLOTS + bagOf(p).slots + (perk?.slots ?? 0)
  while (p.inv.length < slots) p.inv.push(null)
  p.hotbarSize = BASE_HOTBAR + bagOf(p).hotbar
  const hpBefore = p.maxHp
  p.maxHp = 100 + (perk?.hp ?? 0)
  if (p.maxHp > hpBefore) p.hp += p.maxHp - hpBefore
  p.hp = Math.min(p.hp, p.maxHp)
  if (p.selected >= p.hotbarSize) p.selected = 0
}

/** Use a pack upgrade item. Returns an error (item kept) or null. */
export function useBag(w: World, p: Player, level: number): string | null {
  const cur = p.bagTier ?? 0
  if (level <= cur) return `You already carry ${bagOf(p).name === 'Bare shoulders' ? 'a pack' : `the ${bagOf(p).name}`}, which holds as much or more.`
  if (level > cur + 1) return `You need the ${BAGS[level - 1].name} first.`
  p.bagTier = level
  applyLoadout(p)
  stat(w, 'bag_upgrades')
  emit(w, { type: 'toast', text: BAGS[level].name, sub: `+${BAGS[level].slots} pack slots, ${BASE_HOTBAR + BAGS[level].hotbar} hotbar slots. Kept on your profile for every run.` })
  emit(w, { type: 'milestone', kind: 'inventory' })
  return null
}

/** Verified supporter perks (host only). */
export function setPerks(w: World, p: Player, tier: Tier, uid: string) {
  const had = p.perks?.tier
  p.perks = { tier, uid }
  applyLoadout(p)
  if (had !== tier) emit(w, { type: 'toast', text: `★ ${SUPPORTER[tier].name}`, sub: `+${SUPPORTER[tier].hp} max health · +${SUPPORTER[tier].slots} pack slots. Thank you for supporting The Hollow.` })
}

/** Hand out a verified run-start kit, at most once per player per world (host only). */
export function grantKit(w: World, p: Player, tier: Tier, uid: string): string | null {
  const flag = `kit_${uid}`
  if (w.flags[flag]) return 'This world’s supporter kit was already handed out.'
  w.flags[flag] = true
  for (const [item, n] of SUPPORTER[tier].kit) {
    if (!ITEMS[item]) continue
    const left = addItem(p.inv, item, n)
    if (left > 0) w.pickups.push({ id: w.nextId++, x: p.x, y: p.y, stack: { item, count: left }, t: 0 })
  }
  emit(w, { type: 'sound', name: 'page', x: p.x, y: p.y, vol: 0.7 })
  emit(w, { type: 'toast', text: tier === 'tier_10' ? 'Founder’s supply drop' : 'Survivor’s care package', sub: 'Unpacked into your pack.' })
  emit(w, { type: 'milestone', kind: 'kit' })
  return null
}
