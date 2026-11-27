// Scrip, vendors (buy, sell, barter), Monopoly-style properties and rent,
// the notice board's quests, and Hearth upgrades. Every action validates and
// returns an error string or null, like the rest of the action layer.

import { TILE } from '../engine/grid'
import { dist } from '../engine/math'
import { ITEMS, itemValue } from '../content/items'
import { STRUCTURES, HEARTH_LEVELS } from '../content/structures'
import { ENEMIES } from '../content/enemies'
import {
  EXPLORE_TARGETS, GATHER_TARGETS, HUNT_TARGETS, PROPERTY_GROUPS, QUEST_GIVERS, UPGRADE_COST, UPGRADE_NAMES, VENDORS, type QuestOffer,
} from '../content/economy'
import type { Enemy, Player, World } from './types'
import { addItem, countItem, hasItems, removeItem, removeItems } from './inventory'
import { emit, giveXp, hearthStructure, newId, stat } from './world'

// ——— Scrip ———

export function addScrip(w: World, p: Player, n: number, why?: string) {
  if (n === 0) return
  p.scrip = Math.max(0, p.scrip + n)
  stat(w, n > 0 ? 'scrip_earned' : 'scrip_spent', Math.abs(n))
  if (why) emit(w, { type: 'toast', text: `${n > 0 ? '+' : ''}${n} scrip`, sub: why })
}

// ——— Vendors ———

export function vendorOpen(w: World, id: string): boolean {
  const v = VENDORS[id]
  return Boolean(v) && (!v.after || Boolean(w.flags[v.after]))
}

export function restockVendors(w: World) {
  for (const v of Object.values(VENDORS)) w.vendorStock[v.id] = v.stock.map((s) => ({ ...s }))
  if (w.event?.id === 'trader') {
    w.vendorStock.peddler.push({ item: 'w_rifle', price: 340, qty: 1 }, { item: 'adrenaline', price: 55, qty: 2 }, { item: 'smelling_salts', price: 45, qty: 2 }, { item: 'soul_fragment', price: 40, qty: 4 })
  }
}

const barterSkill = (p: Player) => p.skills.scav_barter ?? 0

export function buyPrice(w: World, p: Player, price: number): number {
  const diff = w.difficulty === 'story' ? 0.85 : w.difficulty === 'nightmare' ? 1.2 : 1
  return Math.max(1, Math.round(price * diff * (1 - 0.08 * barterSkill(p))))
}

export function sellPrice(_w: World, p: Player, vendorId: string, item: string): number {
  const v = VENDORS[vendorId]
  return Math.max(0, Math.floor(itemValue(item) * (v?.buys ?? 0.4) * (1 + 0.1 * barterSkill(p))))
}

function nearVendor(w: World, p: Player, vendorId: string): boolean {
  return w.npcs.some((n) => n.vendor === vendorId && dist(n.x, n.y, p.x, p.y) < 70)
}

export function buy(w: World, p: Player, vendorId: string, item: string, qty = 1): string | null {
  if (!vendorOpen(w, vendorId)) return 'They are not trading yet.'
  if (!nearVendor(w, p, vendorId)) return 'Too far from the vendor.'
  const line = w.vendorStock[vendorId]?.find((s) => s.item === item)
  if (!line || line.qty <= 0) return 'Sold out until dawn.'
  const n = Math.min(qty, line.qty)
  const cost = buyPrice(w, p, line.price) * n
  if (p.scrip < cost) return `Not enough scrip (${cost} needed).`
  const left = addItem(p.inv, item, n)
  if (left === n) return 'Your pack is full.'
  const bought = n - left
  line.qty -= bought
  addScrip(w, p, -buyPrice(w, p, line.price) * bought)
  if (ITEMS[item]?.weapon) {
    const s = p.inv.find((st) => st && st.item === item && st.loaded === 0)
    if (s && ITEMS[item].weapon) s.loaded = 0
  }
  emit(w, { type: 'synth', name: 'pickup', x: p.x, y: p.y })
  stat(w, 'bought', bought)
  return null
}

export function sell(w: World, p: Player, vendorId: string, slot: number, qty = 1): string | null {
  if (!vendorOpen(w, vendorId)) return 'They are not trading yet.'
  if (!nearVendor(w, p, vendorId)) return 'Too far from the vendor.'
  const s = p.inv[slot]
  if (!s) return null
  const def = ITEMS[s.item]
  if (!def || def.kind === 'key' || def.kind === 'currency') return 'They will not take that.'
  const price = sellPrice(w, p, vendorId, s.item)
  if (price <= 0) return 'Worthless to them.'
  const n = Math.min(qty, s.count)
  s.count -= n
  if (s.count <= 0) p.inv[slot] = null
  addScrip(w, p, price * n)
  stat(w, 'sold', n)
  emit(w, { type: 'synth', name: 'pickup', x: p.x, y: p.y })
  return null
}

/** Pay for an item with goods instead of scrip. Offered goods are valued at full worth. */
export function barter(w: World, p: Player, vendorId: string, item: string, offer: { slot: number; count: number }[]): string | null {
  if (!vendorOpen(w, vendorId)) return 'They are not trading yet.'
  if (!nearVendor(w, p, vendorId)) return 'Too far from the vendor.'
  const line = w.vendorStock[vendorId]?.find((s) => s.item === item)
  if (!line || line.qty <= 0) return 'Sold out until dawn.'
  const price = buyPrice(w, p, line.price)
  let value = 0
  for (const o of offer) {
    const s = p.inv[o.slot]
    if (!s || s.count < o.count) return 'You no longer have that.'
    const def = ITEMS[s.item]
    if (def.kind === 'key' || def.kind === 'currency') return 'They will not take that.'
    value += itemValue(s.item) * (0.75 + 0.08 * barterSkill(p)) * o.count
  }
  if (value < price) return `Not enough. They want goods worth ${price}; you offer ${Math.floor(value)}.`
  for (const o of offer) {
    const s = p.inv[o.slot]!
    s.count -= o.count
    if (s.count <= 0) p.inv[o.slot] = null
  }
  addItem(p.inv, item, 1)
  line.qty--
  stat(w, 'bartered')
  emit(w, { type: 'toast', text: `Bartered for ${ITEMS[item].name}` })
  return null
}

export function barterValue(p: Player, item: string, count: number) {
  return Math.floor(itemValue(item) * (0.75 + 0.08 * barterSkill(p)) * count)
}

// ——— Properties ———

export function groupOwner(w: World, group: string): string | null {
  const props = w.properties.filter((pr) => pr.group === group)
  const owner = props[0]?.owner
  return owner && props.every((pr) => pr.owner === owner) ? owner : null
}

export function currentRent(w: World, id: number): number {
  const pr = w.properties.find((o) => o.id === id)
  if (!pr || !pr.owner) return 0
  const owner = w.players.find((p) => p.id === pr.owner)
  const set = groupOwner(w, pr.group) === pr.owner ? 2 : 1
  return Math.round(pr.rent[pr.level] * set * (1 + 0.15 * (owner?.skills.eng_landlord ?? 0)))
}

export function claimProperty(w: World, p: Player, id: number): string | null {
  const pr = w.properties.find((o) => o.id === id)
  if (!pr) return 'No such property.'
  if (pr.locked && !w.flags[pr.locked]) return 'Something still lives here. Reclaim it first.'
  if (pr.owner && pr.owner !== p.id) return `Owned by ${w.players.find((o) => o.id === pr.owner)?.name ?? 'someone else'}.`
  if (pr.owner === p.id) return upgradeProperty(w, p, id)
  if (p.scrip < pr.price) return `The deed costs ${pr.price} scrip.`
  addScrip(w, p, -pr.price)
  pr.owner = p.id
  pr.level = 0
  stat(w, 'properties')
  emit(w, { type: 'toast', text: `${pr.name} is yours.`, sub: `Rent ${currentRent(w, id)} scrip each dawn. ${PROPERTY_GROUPS[pr.group].name}.` })
  emit(w, { type: 'sound', name: 'page', x: p.x, y: p.y, vol: 0.6 })
  if (groupOwner(w, pr.group) === p.id) emit(w, { type: 'toast', text: `You own all of ${PROPERTY_GROUPS[pr.group].name}.`, sub: 'Rent doubled.' })
  return null
}

export function upgradeProperty(w: World, p: Player, id: number): string | null {
  const pr = w.properties.find((o) => o.id === id)
  if (!pr || pr.owner !== p.id) return 'Not yours.'
  if (pr.level >= 3) return 'Already fortified.'
  const cost = UPGRADE_COST(pr.price, pr.level + 1)
  if (p.scrip < cost) return `Upgrading costs ${cost} scrip.`
  addScrip(w, p, -cost)
  pr.level++
  emit(w, { type: 'toast', text: `${pr.name}: ${UPGRADE_NAMES[pr.level]}`, sub: `Rent is now ${currentRent(w, id)}.` })
  emit(w, { type: 'synth', name: 'hammer', x: p.x, y: p.y })
  return null
}

export function collectRent(w: World) {
  const totals = new Map<string, number>()
  for (const pr of w.properties) {
    if (!pr.owner) continue
    totals.set(pr.owner, (totals.get(pr.owner) ?? 0) + currentRent(w, pr.id))
  }
  for (const [pid, n] of totals) {
    const p = w.players.find((o) => o.id === pid)
    if (p && n > 0) {
      p.scrip += n
      stat(w, 'rent', n)
      emit(w, { type: 'toast', text: `${p.name} collects ${n} scrip in rent.` })
    }
  }
}

export function propertyAt(w: World, x: number, y: number) {
  const tx = Math.floor(x / TILE)
  const ty = Math.floor(y / TILE)
  return w.properties.find((pr) => tx >= pr.box[0] && tx <= pr.box[2] && ty >= pr.box[1] && ty <= pr.box[3])
}

// ——— Quests ———

export function generateOffers(w: World) {
  const offers: QuestOffer[] = []
  const progress = Math.min(4, (w.stats.nights ?? 0) + (w.players[0] ? [1, 2, 3, 4].filter((i) => w.flags[`ev_got_splinter_${i}`]).length : 0))
  const scale = 1 + progress * 0.25
  for (let i = 0; i < 3; i++) {
    const r = w.rng.next()
    const giver = w.rng.pick(QUEST_GIVERS)
    if (r < 0.38) {
      const [item, lo, hi] = w.rng.pick(GATHER_TARGETS)
      const n = w.rng.int(lo, hi)
      offers.push({ id: `q${newId(w)}`, kind: 'gather', title: `Bring ${n} ${ITEMS[item].name}`, text: `${giver} needs ${ITEMS[item].name.toLowerCase()} for the settlement.`, target: item, count: n, reward: { scrip: Math.round((20 + itemValue(item) * n * 0.6) * scale), xp: 40 }, giver })
    } else if (r < 0.7) {
      const [kind, lo, hi] = w.rng.pick(HUNT_TARGETS)
      const n = w.rng.int(lo, hi)
      const name = ENEMIES[kind].name
      offers.push({ id: `q${newId(w)}`, kind: 'hunt', title: `Put down ${n} × ${name}`, text: `${giver} wants the Vale thinned out. ${ENEMIES[kind].counter}`, target: kind, count: n, reward: { scrip: Math.round((30 + n * 12 * (ENEMIES[kind].tier === 'minor' ? 1 : 2.5)) * scale), xp: 60, item: w.rng.chance(0.4) ? ['ammo_pistol', 12] : undefined }, giver })
    } else {
      const [marker, where] = w.rng.pick(EXPLORE_TARGETS)
      offers.push({ id: `q${newId(w)}`, kind: 'explore', title: `Scout ${where.split(',')[0].replace(/^the /, 'the ')}`, text: `${giver}: “Go and look at ${where}. Tell me it is still there.”`, target: marker, count: 1, reward: { scrip: Math.round(45 * scale), xp: 70, item: w.rng.chance(0.5) ? ['medkit', 1] : ['battery', 2] }, giver })
    }
  }
  w.quests.offers = offers
}

export function acceptQuest(w: World, p: Player, id: string): string | null {
  const offer = w.quests.offers.find((q) => q.id === id)
  if (!offer) return 'That request is gone.'
  if (w.quests.active.filter((q) => q.owner === p.id).length >= 3) return 'You already carry three requests.'
  w.quests.offers = w.quests.offers.filter((q) => q.id !== id)
  const base = offer.kind === 'hunt' ? w.stats[`kill_${offer.target}`] ?? 0 : 0
  w.quests.active.push({ ...offer, owner: p.id, progress: 0, base })
  emit(w, { type: 'toast', text: 'Request accepted', sub: offer.title })
  return null
}

export function questProgress(w: World, q: World['quests']['active'][number], p: Player): number {
  if (q.kind === 'gather' || q.kind === 'deliver') return Math.min(q.count, countItem(p.inv, q.target))
  if (q.kind === 'hunt') return Math.min(q.count, (w.stats[`kill_${q.target}`] ?? 0) - q.base)
  return q.progress
}

export function turnInQuest(w: World, p: Player, id: string): string | null {
  const q = w.quests.active.find((o) => o.id === id && o.owner === p.id)
  if (!q) return 'No such request.'
  if (questProgress(w, q, p) < q.count) return 'Not finished yet.'
  if (q.kind === 'gather' || q.kind === 'deliver') removeItem(p.inv, q.target, q.count)
  w.quests.active = w.quests.active.filter((o) => o !== q)
  addScrip(w, p, q.reward.scrip, q.title)
  giveXp(w, p, q.reward.xp)
  if (q.reward.item) addItem(p.inv, q.reward.item[0], q.reward.item[1])
  stat(w, 'quests_done')
  emit(w, { type: 'sound', name: 'choose', x: p.x, y: p.y, vol: 0.5 })
  return null
}

export function abandonQuest(w: World, p: Player, id: string): string | null {
  w.quests.active = w.quests.active.filter((o) => !(o.id === id && o.owner === p.id))
  return null
}

/** Called every tick for explore requests. */
export function updateQuests(w: World) {
  for (const q of w.quests.active) {
    if (q.kind !== 'explore' || q.progress >= q.count) continue
    const m = w.markers[q.target]
    const p = w.players.find((o) => o.id === q.owner)
    if (m && p && dist(p.x, p.y, m.x, m.y) < 80) {
      q.progress = q.count
      emit(w, { type: 'toast', text: 'Request complete', sub: `${q.title} — return to the notice board.` })
    }
  }
}

/** Kill rewards: scrip, bounties and quest counters. */
export function onEnemyKilled(w: World, e: Enemy, playerId: string | null) {
  stat(w, `kill_${e.def.id}`)
  const p = w.players.find((o) => o.id === playerId)
  if (!p) return
  const bonus = 1 + 0.25 * (p.skills.hunter_bounty ?? 0)
  const base = e.def.tier === 'minor' ? w.rng.int(1, 4) : e.def.tier === 'intermediate' ? w.rng.int(6, 12) : 0
  if (base) addScrip(w, p, Math.round(base * bonus))
  if (e.bounty) {
    addScrip(w, p, Math.round(e.bounty * bonus), 'Bounty collected')
    stat(w, 'bounties')
  }
}

// ——— Hearth and comfort ———

export function upgradeHearth(w: World, p: Player): string | null {
  const next = HEARTH_LEVELS[w.hearthLevel + 1]
  if (!next) return 'The Hearth cannot burn any brighter.'
  if (!hasItems(p.inv, next.cost)) return `Needs ${Object.entries(next.cost).map(([k, v]) => `${ITEMS[k].name} ×${v}`).join(', ')}.`
  removeItems(p.inv, next.cost)
  w.hearthLevel++
  const h = hearthStructure(w)
  if (h) {
    h.maxHp = next.hp
    h.hp = next.hp
  }
  emit(w, { type: 'toast', text: next.name, sub: 'The circle of safety grows.' })
  emit(w, { type: 'flash', color: '255,170,90', amount: 0.3 })
  stat(w, 'hearth_upgrades')
  return null
}

export function hearthRadius(w: World): number {
  return HEARTH_LEVELS[w.hearthLevel]?.radius ?? 220
}

export function comfort(w: World): number {
  const r = hearthRadius(w)
  let c = 0
  for (const s of w.structures) {
    const def = STRUCTURES[s.def]
    if (def.comfort && dist(s.tx * TILE + 8, s.ty * TILE + 8, w.hearth.x, w.hearth.y) < r) c += def.comfort
  }
  return Math.min(100, Math.round(c))
}
