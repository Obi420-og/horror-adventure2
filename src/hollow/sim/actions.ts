// Discrete player actions requested by the UI (build, craft, research, move items…).
// Every action validates against world state and returns an error string or null.
// This is the boundary a multiplayer server would validate.

import { TILE } from '../engine/grid'
import { dist } from '../engine/math'
import { STRUCTURES } from '../content/structures'
import { RECIPES, RESEARCH, STATION_NAMES, type Station } from '../content/recipes'
import { ITEMS } from '../content/items'
import { SKILLS } from '../content/skills'
import { SOULS } from '../content/souls'
import type { Player, Stack, World } from './types'
import { addItem, hasItems, moveSlot, removeItems } from './inventory'
import { dropStack, emit, hearthStructure, placeStructure, removeStructure, stat } from './world'
import { beginUse, onAcquire } from './player'

export const SETTLEMENT_RADIUS = 220

export function isUnlocked(w: World, flag: string | undefined): boolean {
  if (!flag) return true
  return w.research.includes(flag) || Boolean(w.flags[flag])
}

export function placementError(w: World, p: Player, defId: string, tx: number, ty: number): string | null {
  const def = STRUCTURES[defId]
  if (!def || def.kind === 'hearth') return 'Unknown structure.'
  if (!isUnlocked(w, def.unlock)) return 'Not yet researched.'
  const hearth = hearthStructure(w)
  if (!hearth || !w.flags.ev_hearth_lit) return 'Light the Hearth first.'
  const x = tx * TILE + 8
  const y = ty * TILE + 8
  if (dist(x, y, w.hearth.x, w.hearth.y) > SETTLEMENT_RADIUS) return 'Too far from the Hearth.'
  if (dist(x, y, p.x, p.y) > 110) return 'Too far away.'
  if (w.grid.solid(tx, ty)) return 'Something is in the way.'
  if (w.structures.some((s) => s.tx === tx && s.ty === ty)) return 'Occupied.'
  if (w.doors.some((d) => d.tx === tx && d.ty === ty)) return 'Occupied.'
  if (def.solid) {
    for (const o of [...w.players, ...w.enemies.filter((e) => e.ai !== 'dead')]) {
      const r = 'def' in o ? o.def.radius : o.r
      const cx = Math.max(tx * TILE, Math.min(o.x, tx * TILE + TILE))
      const cy = Math.max(ty * TILE, Math.min(o.y, ty * TILE + TILE))
      if ((o.x - cx) ** 2 + (o.y - cy) ** 2 < r * r) return 'Someone is standing there.'
    }
  }
  if (!hasItems(p.inv, def.cost)) return 'Not enough materials.'
  return null
}

export function build(w: World, p: Player, defId: string, tx: number, ty: number): string | null {
  const err = placementError(w, p, defId, tx, ty)
  if (err) return err
  const def = STRUCTURES[defId]
  removeItems(p.inv, def.cost)
  placeStructure(w, defId, tx, ty, 1 + 0.2 * (p.skills.warden_walls ?? 0))
  stat(w, 'built')
  emit(w, { type: 'milestone', kind: `build:${defId}` })
  emit(w, { type: 'synth', name: 'hammer', x: tx * TILE + 8, y: ty * TILE + 8, vol: 0.8 })
  return null
}

export function demolish(w: World, p: Player, tx: number, ty: number): string | null {
  const s = w.structures.find((o) => o.tx === tx && o.ty === ty)
  if (!s) return 'Nothing to take down.'
  const def = STRUCTURES[s.def]
  if (def.kind === 'hearth') return 'The Hearth cannot be moved.'
  if (dist(tx * TILE + 8, ty * TILE + 8, p.x, p.y) > 110) return 'Too far away.'
  for (const [item, n] of Object.entries(def.cost)) {
    const back = Math.floor((n * s.hp) / s.maxHp / 2)
    if (back > 0) addItem(p.inv, item, back)
  }
  removeStructure(w, s)
  emit(w, { type: 'synth', name: 'break', x: tx * TILE + 8, y: ty * TILE + 8, vol: 0.5 })
  return null
}

export function stationsNear(w: World, p: Player): Set<Station> {
  const out = new Set<Station>(['hand'])
  for (const s of w.structures) {
    const def = STRUCTURES[s.def]
    if (def.station && dist(s.tx * TILE + 8, s.ty * TILE + 8, p.x, p.y) < 44) out.add(def.station)
    // Any lit fire you can stand at will boil water and cook.
    if (s.lit && (def.kind === 'hearth' || def.id === 'brazier') && dist(s.tx * TILE + 8, s.ty * TILE + 8, p.x, p.y) < 50) out.add('cook')
  }
  return out
}

export function craft(w: World, p: Player, recipeId: string): string | null {
  const r = RECIPES.find((o) => o.id === recipeId)
  if (!r) return 'Unknown recipe.'
  if (!isUnlocked(w, r.unlock)) return 'Recipe not yet known.'
  if (r.supporter && p.perks?.tier !== r.supporter) return 'A Founder’s blueprint. Only Vanguard supporters can forge it.'
  if (!stationsNear(w, p).has(r.station)) return `Requires a ${STATION_NAMES[r.station]} nearby.`
  if (!hasItems(p.inv, r.inputs)) return 'Not enough materials.'
  removeItems(p.inv, r.inputs)
  const left = addItem(p.inv, r.out, r.count)
  if (left > 0) dropStack(w, p.x, p.y, { item: r.out, count: left })
  onAcquire(w, p, r.out)
  stat(w, 'crafted')
  if (r.category === 'medical' || r.out.startsWith('bag_') || r.out === 'w_hatchet') emit(w, { type: 'milestone', kind: `craft:${r.id}` })
  emit(w, { type: 'synth', name: 'craft', x: p.x, y: p.y })
  emit(w, { type: 'toast', text: `Crafted ${ITEMS[r.out].name}${r.count > 1 ? ` ×${r.count}` : ''}` })
  return null
}

export function researchError(w: World, p: Player, id: string): string | null {
  const r = RESEARCH.find((o) => o.id === id)
  if (!r) return 'Unknown research.'
  if (w.research.includes(id)) return 'Already known.'
  if (!stationsNear(w, p).has('workbench')) return 'Research needs a Workbench nearby.'
  for (const req of r.requires ?? []) if (!isUnlocked(w, req)) return req === 'soul_any' ? 'Requires an absorbed soul.' : `Requires ${RESEARCH.find((o) => o.id === req)?.name ?? req}.`
  if (!hasItems(p.inv, r.cost)) return 'Not enough materials.'
  return null
}

export function research(w: World, p: Player, id: string): string | null {
  const err = researchError(w, p, id)
  if (err) return err
  const r = RESEARCH.find((o) => o.id === id)!
  removeItems(p.inv, r.cost)
  w.research.push(id)
  stat(w, 'researched')
  emit(w, { type: 'toast', text: `Research complete: ${r.name}`, sub: r.desc })
  emit(w, { type: 'sound', name: 'page', x: p.x, y: p.y, vol: 0.6 })
  return null
}

export type SlotRef = { where: 'inv'; index: number } | { where: 'chest'; id: number; index: number }

function container(w: World, p: Player, ref: SlotRef): (Stack | null)[] | null {
  if (ref.where === 'inv') return p.inv
  const s = w.structures.find((o) => o.id === ref.id)
  if (!s || dist(s.tx * TILE + 8, s.ty * TILE + 8, p.x, p.y) > 60) return null
  return s.store
}

export function moveItem(w: World, p: Player, from: SlotRef, to: SlotRef): string | null {
  const a = container(w, p, from)
  const b = container(w, p, to)
  if (!a || !b) return 'Too far from the chest.'
  if (from.index < 0 || from.index >= a.length || to.index < 0 || to.index >= b.length) return 'Invalid slot.'
  moveSlot(a, from.index, b, to.index)
  return null
}

export function dropItem(w: World, p: Player, index: number): string | null {
  const s = p.inv[index]
  if (!s) return null
  p.inv[index] = null
  dropStack(w, p.x + Math.cos(p.facing) * 14, p.y + Math.sin(p.facing) * 14, s)
  return null
}

export function useItem(w: World, p: Player, index: number): string | null {
  const s = p.inv[index]
  if (!s) return null
  const def = ITEMS[s.item]
  if (def?.kind === 'consumable') {
    beginUse(w, p, index)
    return null
  }
  if (def?.kind === 'weapon' && index >= 6) {
    // Equip into the hotbar.
    const free = p.inv.slice(0, p.hotbarSize ?? 6).findIndex((o) => !o)
    const target = free >= 0 ? free : p.selected
    moveSlot(p.inv, index, p.inv, target)
    p.selected = target
  }
  return null
}

export function spendSkill(_w: World, p: Player, id: string): string | null {
  const def = SKILLS.find((s) => s.id === id)
  if (!def) return 'Unknown skill.'
  if (p.skillPoints <= 0) return 'No skill points. Earn experience to level up.'
  if ((p.skills[id] ?? 0) >= def.ranks) return 'Already mastered.'
  p.skills[id] = (p.skills[id] ?? 0) + 1
  p.skillPoints--
  return null
}

export function setActiveSoul(w: World, p: Player, soulId: string): string | null {
  if (!p.souls.includes(soulId) || !SOULS[soulId]) return 'You do not bear that soul.'
  if (dist(p.x, p.y, w.hearth.x, w.hearth.y) > 80) return 'Souls can only be exchanged beside the Hearth.'
  p.soul = soulId
  p.soulCd = 3
  emit(w, { type: 'toast', text: `${SOULS[soulId].name} rises to the surface.` })
  return null
}
