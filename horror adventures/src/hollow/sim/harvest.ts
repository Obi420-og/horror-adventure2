// Harvesting the land: chopping living trees (they fall and stay felled),
// filling bottles at water, wells and rain collectors, and thirst.

import { T, TILE } from '../engine/grid'
import { dist } from '../engine/math'
import { ITEMS } from '../content/items'
import { STRUCTURES } from '../content/structures'
import { DIFFICULTY } from '../content/presets'
import type { Player, World } from './types'
import { addItem, countItem, removeItem } from './inventory'
import { emit, noise, stat } from './world'

/** Hits a tree takes before it falls (an axe counts double). */
export const TREE_HITS = 5
const hits = new WeakMap<World, Map<number, number>>()
const hitsOf = (w: World) => {
  let m = hits.get(w)
  if (!m) hits.set(w, (m = new Map()))
  return m
}

/** Melee strike at a world point: chop a tree there if there is one. */
export function chopAt(w: World, p: Player, x: number, y: number, weaponId: string): boolean {
  const tx = Math.floor(x / TILE)
  const ty = Math.floor(y / TILE)
  const cand: [number, number][] = [[tx, ty], [tx, ty - 1], [tx, ty + 1], [tx - 1, ty], [tx + 1, ty]]
  for (const [cx, cy] of cand) {
    if (!w.grid.inside(cx, cy) || w.grid.get(cx, cy) !== T.TREE) continue
    const c = { x: cx * TILE + 8, y: cy * TILE + 10 }
    if (dist(c.x, c.y, p.x, p.y) > 34) continue
    hitTree(w, p, cx, cy, weaponId)
    return true
  }
  return false
}

function hitTree(w: World, p: Player, cx: number, cy: number, weaponId: string) {
  const idx = w.grid.idx(cx, cy)
  const m = hitsOf(w)
  const power = weaponId === 'axe' || weaponId === 'hatchet' ? 2 : weaponId === 'machete' || weaponId === 'cleaver' ? 1.5 : weaponId === 'fists' ? 0.5 : 1
  const n = (m.get(idx) ?? 0) + power
  m.set(idx, n)
  const x = cx * TILE + 8
  const y = cy * TILE + 12
  emit(w, { type: 'chips', x, y: y - 4, color: '#8a6a45', n: 6 })
  emit(w, { type: 'chips', x, y: y - 16, color: '#3f5a36', n: 4 })
  emit(w, { type: 'synth', name: 'wood', x, y, vol: 0.8 })
  noise(w, x, y, 110, p.id)
  if (n < TREE_HITS) {
    if (Math.floor(n) !== Math.floor(n - power)) give(w, p, 'wood', 1, x, y)
    return
  }
  m.delete(idx)
  fellTile(w, idx)
  give(w, p, 'wood', 4, x, y)
  if (w.rng.chance(0.35)) give(w, p, 'herbs', 1, x, y)
  emit(w, { type: 'felled', idx })
  emit(w, { type: 'synth', name: 'break', x, y, vol: 1 })
  emit(w, { type: 'toast', text: 'Timber.', sub: 'Wood +5. The stump bleeds sap the colour of rust.' })
  noise(w, x, y, 260, p.id)
  stat(w, 'trees_felled')
}

/** Turn a tree tile into a stump (open ground). Safe to call twice. */
export function fellTile(w: World, idx: number) {
  if (w.grid.tiles[idx] === T.TREE) w.grid.tiles[idx] = T.GRASS
  if (!w.felled.includes(idx)) w.felled.push(idx)
}

function give(w: World, p: Player, item: string, n: number, x: number, y: number) {
  const left = addItem(p.inv, item, n)
  if (left > 0) w.pickups.push({ id: w.nextId++, x, y, stack: { item, count: left }, t: 0 })
}

// ——— Water ———

/** The water tile in front of a player, if any (for "fill a bottle"). */
export function waterAhead(w: World, p: Player): { idx: number; x: number; y: number } | null {
  for (const r of [10, 18, 26]) {
    const x = p.x + Math.cos(p.facing) * r
    const y = p.y + Math.sin(p.facing) * r
    const tx = Math.floor(x / TILE)
    const ty = Math.floor(y / TILE)
    if (w.grid.inside(tx, ty) && w.grid.get(tx, ty) === T.WATER) return { idx: w.grid.idx(tx, ty), x: tx * TILE + 8, y: ty * TILE + 8 }
  }
  return null
}

/** Fill one empty bottle. `clean` for rain collectors. */
export function fillBottle(w: World, p: Player, clean: boolean): string | null {
  if (countItem(p.inv, 'glass') === 0) return 'You need an empty Glass Bottle.'
  removeItem(p.inv, 'glass', 1)
  const item = clean ? 'water_clean' : 'water_dirty'
  give(w, p, item, 1, p.x, p.y)
  emit(w, { type: 'sound', name: 'water', x: p.x, y: p.y, vol: 0.6 })
  emit(w, { type: 'toast', text: ITEMS[item].name, sub: clean ? 'Rainwater. Drink it as it is.' : 'Boil it at a fire or run it through a purifier before you drink it.' })
  stat(w, 'water_filled')
  return null
}

/** Rain collectors slowly fill (stored in `ammo`, max 6). */
export function updateWater(w: World, dt: number) {
  const storm = w.event?.id === 'ashstorm' || w.event?.id === 'fog'
  for (const s of w.structures) {
    if (STRUCTURES[s.def]?.kind !== 'water') continue
    s.cooldown -= dt * (storm ? 3 : 1)
    if (s.cooldown <= 0) {
      s.cooldown = 50
      s.ammo = Math.min(6, s.ammo + 1)
    }
  }
}

/** Thirst: a full canteen lasts most of a day. Never instantly lethal. */
export function updateThirst(w: World, p: Player, dt: number) {
  if (p.state === 'dead' || p.state === 'hidden') return
  const diff = DIFFICULTY[w.difficulty]
  const rate = 0.19 * diff.hunger * (p.sprinting ? 1.8 : 1) * (p.warmth > 90 ? 1.2 : 1)
  const before = p.thirst
  p.thirst = Math.max(0, p.thirst - dt * rate)
  const floor = w.difficulty === 'story' ? 15 : 1
  if (p.thirst <= 0) {
    if (p.hp > floor) p.hp = Math.max(floor, p.hp - dt * 0.5)
    p.stamina = Math.max(0, p.stamina - dt * 4)
  }
  if (before >= 25 && p.thirst < 25) emit(w, { type: 'toast', text: 'Your mouth is dry.', sub: 'Fill a bottle at water or a well, then boil it.' })
}
