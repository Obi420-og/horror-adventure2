// World assembly: authored story spaces (the facility, the chapel, the settlement)
// combined with seeded procedural variation (town houses, interiors, loot, wildlife).

import { Grid, T, TILE, Zone } from '../engine/grid'
import { Rng } from '../engine/math'
import type { Container, ContainerKind, NodeKind, Stack, World } from './types'
import { makeStack } from './inventory'
import { newId, placeStructure, spawnEnemy } from './world'
import { decorate } from './decorate'
import { PROPERTY_TEMPLATES } from '../content/economy'
import { generateOffers, restockVendors } from './economy'
import { STALLS } from './npc'

export const MAP_W = 140
export const MAP_H = 110

const LOOT: Record<ContainerKind, [string, number, number, number][]> = {
  // item, min, max, weight
  locker: [['cloth', 1, 3, 3], ['battery', 1, 1, 2], ['bandage', 1, 1, 3], ['alcohol', 1, 1, 2], ['ammo_pistol', 4, 8, 2], ['jerky', 1, 2, 2]],
  crate: [['wood', 2, 5, 4], ['scrap', 2, 4, 4], ['parts', 1, 2, 2], ['cloth', 1, 2, 2], ['glass', 1, 2, 2], ['fuel', 1, 1, 1], ['ration', 1, 1, 2], ['beans', 1, 2, 2], ['ammo_pistol', 4, 8, 1]],
  cabinet: [['electronics', 1, 2, 3], ['parts', 1, 2, 2], ['alcohol', 1, 2, 2], ['tonic', 1, 1, 1], ['ammo_revolver', 2, 6, 2], ['battery', 1, 1, 2], ['salt', 1, 3, 2], ['coffee', 1, 1, 1], ['beans', 1, 1, 2], ['medkit', 1, 1, 1]],
  desk: [['cloth', 1, 2, 2], ['battery', 1, 1, 2], ['glass', 1, 1, 2], ['salt', 1, 2, 1], ['ammo_revolver', 1, 4, 1], ['electronics', 1, 1, 1], ['jerky', 1, 2, 2], ['ammo_pistol', 4, 8, 2]],
  corpse: [['bandage', 1, 2, 2], ['ammo_revolver', 2, 5, 2], ['ammo_shell', 1, 3, 1], ['battery', 1, 1, 2], ['ration', 1, 1, 2], ['bone', 1, 2, 2], ['medkit', 1, 1, 1], ['ammo_pistol', 6, 10, 2]],
  bed: [['cloth', 1, 3, 3], ['tonic', 1, 1, 1], ['alcohol', 1, 1, 1]],
  cart: [['bandage', 1, 3, 3], ['medkit', 1, 1, 2], ['alcohol', 1, 2, 2], ['tonic', 1, 1, 1]],
}

export function rollContainer(rng: Rng, kind: ContainerKind, extra = 0): Stack[] {
  const table = LOOT[kind]
  const total = table.reduce((n, t) => n + t[3], 0)
  const rolls = rng.int(1, 3) + extra
  const out: Stack[] = []
  for (let i = 0; i < rolls; i++) {
    let r = rng.next() * total
    for (const [item, min, max, wgt] of table) {
      r -= wgt
      if (r <= 0) {
        out.push(makeStack(item, rng.int(min, max)))
        break
      }
    }
  }
  return out
}

export function generateWorld(seed: number): World {
  const rng = new Rng(seed)
  const g = new Grid(MAP_W, MAP_H)
  const w: World = {
    seed,
    time: 0,
    grid: g,
    rng,
    players: [],
    enemies: [],
    phantoms: [],
    structures: [],
    containers: [],
    pickups: [],
    nodes: [],
    doors: [],
    specials: [],
    projectiles: [],
    areas: [],
    noises: [],
    events: [],
    clock: { day: 1, t: 30, phase: 'day', running: false },
    wave: { active: false, toSpawn: 0, spawnT: 0, size: 0 },
    flags: {},
    quest: { chapter: 'ch1', step: 0 },
    stats: {},
    achievements: [],
    lore: [],
    research: [],
    markers: {},
    nextId: 1,
    hearth: { x: 0, y: 0, id: 0 },
    waveSpawns: [],
    wildSpawns: [],
    bossId: null,
    difficulty: 'survivor',
    decor: [],
    decals: [],
    horror: { t: 45, lightsOutT: 0 },
    npcs: [],
    properties: [],
    vendorStock: {},
    quests: { offers: [], active: [] },
    event: null,
    eventT: 200,
    hearthLevel: 0,
    base: { name: 'The Hearth', banner: '#8a2a24' },
    finale: null,
    ending: null,
    felled: [],
    bestiary: [],
    ghost: null,
    ghostT: 240,
  }

  const fill = (x0: number, y0: number, x1: number, y1: number, t: number, zone?: number) => {
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        g.set(x, y, t)
        if (zone !== undefined && g.inside(x, y)) g.zones[g.idx(x, y)] = zone
      }
  }
  const container = (kind: ContainerKind, tx: number, ty: number, items?: Stack[]): Container => {
    const c: Container = { id: newId(w), kind, x: tx * TILE + 8, y: ty * TILE + 8, items: items ?? rollContainer(rng, kind), searched: false }
    w.containers.push(c)
    return c
  }
  const door = (tx: number, ty: number, lock: string | null = null, vertical = false) => {
    w.doors.push({ id: newId(w), tx, ty, open: false, lock, vertical })
    g.dyn[g.idx(tx, ty)]++
    g.dynOpaque[g.idx(tx, ty)]++
  }
  const special = (kind: World['specials'][number]['kind'], tx: number, ty: number, data = '') => {
    w.specials.push({ id: newId(w), kind, x: tx * TILE + 8, y: ty * TILE + 8, data, done: false })
  }
  const node = (kind: NodeKind, tx: number, ty: number) => {
    const max = kind === 'deadtree' ? 4 : kind === 'stone' ? 5 : 3
    w.nodes.push({ id: newId(w), kind, x: tx * TILE + 8 + rng.range(-3, 3), y: ty * TILE + 8 + rng.range(-3, 3), left: max, max })
  }
  const at = (tx: number, ty: number) => ({ x: tx * TILE + 8, y: ty * TILE + 8 })

  // ——— Surface base terrain ———
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const n = Math.sin(x * 0.31 + seed) * Math.cos(y * 0.27 - seed * 0.5) + rng.range(-0.4, 0.4)
      g.set(x, y, n > 0.35 ? T.DIRT : T.GRASS)
      g.zones[g.idx(x, y)] = Zone.SURFACE
    }
  }
  // Scattered dead woodland, denser near the edges.
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const edge = Math.min(x, y, MAP_W - 1 - x, MAP_H - 1 - y)
      if (edge < 3 || (edge < 6 && rng.chance(0.45)) || rng.chance(0.035)) g.set(x, y, T.TREE)
    }
  }

  // ——— The Rotwood (east): dense, with one winding path to a hidden shrine ———
  for (let y = 46; y < MAP_H - 3; y++) for (let x = 112; x < MAP_W - 3; x++) if (rng.chance(0.58)) g.set(x, y, T.TREE)
  {
    let px = 96
    let py = 72
    while (px < 128) {
      fill(px, py, px, py, T.DIRT)
      if (rng.chance(0.3)) fill(px, py - 1, px, py - 1, T.DIRT)
      px++
      if (rng.chance(0.35)) py = Math.max(66, Math.min(84, py + (rng.chance(0.5) ? 1 : -1)))
    }
    while (py !== 82) {
      fill(px, py, px, py, T.DIRT)
      py += py < 82 ? 1 : -1
    }
    for (let y = 78; y <= 86; y++) for (let x = 124; x <= 132; x++) if ((x - 128) ** 2 + (y - 82) ** 2 <= 14) { g.set(x, y, T.GRASS); g.zones[g.idx(x, y)] = Zone.SHRINE }
    special('shrine', 128, 82, 'choir')
    w.markers.shrine = at(128, 82)
  }

  // ——— Quarry edge (south-east) ———
  for (let y = 92; y <= 105; y++) for (let x = 92; x <= 112; x++) g.set(x, y, rng.chance(0.15) ? T.RUBBLE : T.STONE)
  for (let i = 0; i < 12; i++) node('stone', rng.int(94, 110), rng.int(94, 104))

  // ——— Pond ———
  for (let y = 86; y <= 98; y++) for (let x = 58; x <= 74; x++) if (((x - 66) / 7) ** 2 + ((y - 92) / 5) ** 2 <= 1) g.set(x, y, T.WATER)

  // ——— Roads ———
  fill(31, 43, 120, 44, T.ROAD)
  fill(44, 24, 118, 25, T.ROAD)
  fill(59, 6, 60, 44, T.ROAD)
  fill(80, 17, 81, 60, T.ROAD)
  fill(99, 6, 100, 44, T.ROAD)

  // ——— Settlement clearing ———
  const hx = 80
  const hy = 72
  for (let y = hy - 14; y <= hy + 14; y++)
    for (let x = hx - 14; x <= hx + 14; x++) {
      const d = Math.hypot(x - hx, y - hy)
      if (d <= 13) {
        g.set(x, y, d < 4 ? T.STONE : rng.chance(0.7) ? T.DIRT : T.GRASS)
        g.zones[g.idx(x, y)] = Zone.SETTLEMENT
      }
    }
  const hearth = placeStructure(w, 'hearth', hx, hy)
  w.hearth = { ...at(hx, hy), id: hearth.id }
  w.markers.hearth = at(hx, hy)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rng.range(-0.2, 0.2)
    const r = rng.range(9, 13)
    node(i % 3 === 0 ? 'scrap' : i % 3 === 1 ? 'fence' : 'deadtree', Math.round(hx + Math.cos(a) * r), Math.round(hy + Math.sin(a) * r))
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    const r = 24
    let tx = Math.round(hx + Math.cos(a) * r)
    let ty = Math.round(hy + Math.sin(a) * r)
    tx = Math.max(4, Math.min(MAP_W - 5, tx))
    ty = Math.max(4, Math.min(MAP_H - 5, ty))
    if (g.inside(tx, ty) && g.get(tx, ty) === T.TREE) g.set(tx, ty, T.DIRT)
    w.waveSpawns.push(at(tx, ty))
  }
  container('crate', hx + 3, hy + 2, [makeStack('wood', 3), makeStack('cloth', 2)])
  special('note', hx - 3, hy + 3, 'hearth')

  // Extra gatherables across the surface.
  for (let i = 0; i < 40; i++) {
    const tx = rng.int(32, 110)
    const ty = rng.int(46, 100)
    if (g.get(tx, ty) === T.GRASS || g.get(tx, ty) === T.DIRT) node(rng.pick(['deadtree', 'deadtree', 'scrap', 'fence', 'bones'] as NodeKind[]), tx, ty)
  }

  // ——— Pumphouse (top of the facility stair) ———
  fill(22, 40, 30, 46, T.BRICK)
  fill(23, 41, 29, 45, T.STONE, Zone.INTERIOR)
  fill(30, 43, 30, 43, T.STONE, Zone.INTERIOR)
  fill(26, 46, 26, 46, T.STAIRS, Zone.INTERIOR)
  container('crate', 24, 42)
  special('stairs', 26, 46, 'surface')
  w.markers.stairs = at(26, 47)

  // ——— The facility beneath (authored) ———
  fill(0, 47, 55, MAP_H - 1, T.ROCK, Zone.FACILITY)
  const carve = (x0: number, y0: number, x1: number, y1: number) => fill(x0, y0, x1, y1, T.FFLOOR, Zone.FACILITY)
  carve(26, 47, 26, 51) // stair shaft
  fill(26, 47, 26, 48, T.STAIRS, Zone.FACILITY)
  carve(25, 52, 26, 84) // ward hall
  carve(9, 85, 47, 86) // south hall
  carve(9, 89, 15, 95) // Cold Room 3
  carve(12, 87, 12, 88)
  carve(19, 89, 28, 96) // intake
  carve(23, 87, 24, 88)
  carve(38, 89, 47, 97) // records
  carve(42, 87, 42, 88)
  carve(13, 66, 22, 76) // Ward A
  carve(23, 71, 24, 71)
  carve(30, 63, 42, 78) // Ward B
  carve(27, 70, 29, 70)
  carve(9, 53, 19, 61) // generator room
  carve(20, 57, 24, 58)
  // Walls wherever rock touches floor.
  for (let y = 47; y < MAP_H; y++)
    for (let x = 0; x <= 55; x++) {
      if (g.get(x, y) !== T.ROCK) continue
      let touches = false
      for (let oy = -1; oy <= 1 && !touches; oy++) for (let ox = -1; ox <= 1; ox++) {
        const t = g.get(x + ox, y + oy)
        if (t === T.FFLOOR || t === T.STAIRS) touches = true
      }
      if (touches) g.set(x, y, T.FWALL)
    }
  door(26, 50, 'flag:power')
  door(42, 88)
  door(28, 70)
  door(12, 88)

  const spawn = at(12, 93)
  w.markers.spawn = spawn
  special('note', 13, 91, 'wake')
  w.markers.flashlight = at(10, 90)
  container('locker', 10, 90, [makeStack('flashlight'), makeStack('battery', 1)])
  container('locker', 14, 90)
  w.pickups.push({ id: newId(w), ...at(20, 85), stack: makeStack('w_pipe'), t: 0 })
  container('crate', 20, 95)
  container('crate', 27, 90)
  container('cart', 21, 90, [makeStack('bandage', 2), makeStack('cloth', 2), makeStack('alcohol', 1)])
  special('note', 26, 93, 'markings')
  spawnEnemy(w, 'rat', ...xy(at(24, 93)))
  spawnEnemy(w, 'rat', ...xy(at(22, 95)))

  w.markers.fuse = at(46, 90)
  container('cabinet', 46, 90, [makeStack('fuse'), makeStack('electronics', 1)])
  container('desk', 40, 95)
  container('cabinet', 44, 96)
  special('note', 39, 90, 'generator')
  spawnEnemy(w, 'hands', ...xy(at(45, 91)))
  spawnEnemy(w, 'child', ...xy(at(41, 94)))

  for (let i = 0; i < 4; i++) container('bed', 14 + i * 2, 67)
  container('locker', 21, 75, [makeStack('tonic', 1), makeStack('battery', 1)])
  special('note', 18, 73, 'nurse')
  container('cabinet', 41, 64, [makeStack('w_revolver'), makeStack('ammo_revolver', 8)])
  container('cart', 32, 76, [makeStack('medkit', 1), makeStack('bandage', 1)])
  for (let i = 0; i < 3; i++) container('bed', 33 + i * 3, 64)
  spawnEnemy(w, 'nurse', ...xy(at(36, 71)))

  w.markers.generator = at(14, 57)
  special('generator', 14, 57, 'generator')
  container('crate', 10, 54, [makeStack('scrap', 3), makeStack('parts', 2)])
  container('crate', 18, 60)
  spawnEnemy(w, 'rat', ...xy(at(16, 59)))
  spawnEnemy(w, 'hands', ...xy(at(10, 60)))

  // ——— Ashen Vale: procedurally assembled houses on authored lots ———
  const lots = [
    [44, 27, 57, 41], [62, 27, 78, 41], [83, 27, 97, 41], [102, 27, 118, 41],
    [44, 7, 57, 22], [62, 7, 78, 22], [102, 7, 118, 22],
  ]
  const notePool = ['census', 'bell', 'rotwood', 'containment', 'witness1', 'expedition2', 'letter']
  const keyHouse = rng.int(0, lots.length - 1)
  const addProperty = (i: number, box: [number, number, number, number], deedTx: number, deedTy: number, locked?: string) => {
    const t = PROPERTY_TEMPLATES[i]
    const id = newId(w)
    w.properties.push({ id, name: t.name, group: t.group, price: t.price, rent: t.rent, level: 0, owner: null, box, deed: at(deedTx, deedTy), locked })
    special('deed', deedTx, deedTy, String(id))
  }
  lots.forEach(([lx0, ly0, lx1, ly1], i) => {
    const hw = rng.int(8, Math.min(13, lx1 - lx0 - 1))
    const hh = rng.int(7, Math.min(11, ly1 - ly0 - 1))
    const x0 = rng.int(lx0, lx1 - hw)
    const y0 = ly1 - hh // houses front onto the street below
    const x1 = x0 + hw
    const y1 = y0 + hh
    fill(x0, y0, x1, y1, T.BRICK)
    fill(x0 + 1, y0 + 1, x1 - 1, y1 - 1, rng.chance(0.3) ? T.CARPET : T.WOOD, Zone.INTERIOR)
    // Interior partition with a gap.
    if (hw >= 10) {
      const px = x0 + Math.floor(hw / 2)
      fill(px, y0 + 1, px, y1 - 1, T.BRICK)
      const gap = rng.int(y0 + 2, y1 - 2)
      fill(px, gap, px, gap, T.WOOD, Zone.INTERIOR)
    }
    const dx = rng.int(x0 + 2, x1 - 2)
    fill(dx, y1, dx, y1, T.WOOD, Zone.INTERIOR)
    door(dx, y1)
    // Every house has a deed by the door and somewhere to hide.
    addProperty(i, [x0 + 1, y0 + 1, x1 - 1, y1 - 1], dx === x0 + 2 ? dx + 1 : dx - 1, y1 - 1)
    {
      const wx = x0 + 1 + ((i * 3) % Math.max(1, hw - 3))
      if (g.get(wx, y0 + 1) !== T.BRICK) w.decor.push({ x: wx * TILE + 8, y: (y0 + 1) * TILE + 10, kind: 'wardrobe', flip: false })
    }
    // Path to the street.
    for (let y = y1 + 1; y <= ly1 + 2; y++) if (g.get(dx, y) === T.TREE || g.get(dx, y) === T.GRASS) g.set(dx, y, T.DIRT)
    const spots: [number, number][] = []
    for (let y = y0 + 1; y < y1; y++) for (let x = x0 + 1; x < x1; x++) if (g.get(x, y) !== T.BRICK && !(x === dx && y === y1 - 1)) spots.push([x, y])
    const take = () => spots.splice(rng.int(0, spots.length - 1), 1)[0]
    const nContainers = rng.int(2, 4)
    for (let k = 0; k < nContainers && spots.length; k++) {
      const [cx, cy] = take()
      container(rng.pick(['crate', 'cabinet', 'desk', 'corpse', 'bed'] as ContainerKind[]), cx, cy)
    }
    if (i === keyHouse && spots.length) {
      const [cx, cy] = take()
      container('desk', cx, cy, [makeStack('chapel_key'), makeStack('salt', 2)])
      const [nx, ny] = spots.length ? take() : [cx, cy]
      special('note', nx, ny, 'chapel')
    } else if (notePool.length && spots.length) {
      const [nx, ny] = take()
      special('note', nx, ny, notePool.splice(rng.int(0, notePool.length - 1), 1)[0])
    }
    if (i === 1 && spots.length) {
      const [cx, cy] = take()
      container('cabinet', cx, cy, [makeStack('w_shotgun'), makeStack('ammo_shell', 6)])
    }
    if (i === 4 && spots.length) {
      const [cx, cy] = take()
      container('corpse', cx, cy, [makeStack('w_axe'), makeStack('bandage', 1)])
    }
    if (i === 5 && spots.length) {
      const [cx, cy] = take()
      container('desk', cx, cy, [makeStack('w_cleaver'), makeStack('glass', 2), makeStack('fuel', 1)])
    }
    if (spots.length && rng.chance(0.45)) {
      const [ex, ey] = take()
      spawnEnemy(w, rng.chance(0.5) ? 'hands' : 'rat', ...xy(at(ex, ey)))
    }
    if (spots.length && rng.chance(0.15)) {
      const [ex, ey] = take()
      spawnEnemy(w, 'rat', ...xy(at(ex, ey)))
    }
  })

  // ——— The chapel (authored) ———
  fill(85, 5, 96, 16, T.BRICK)
  fill(86, 6, 95, 15, T.STONE, Zone.CHAPEL)
  fill(90, 16, 90, 16, T.STONE, Zone.CHAPEL)
  door(90, 16, 'chapel_key')
  for (let y = 17; y <= 22; y++) for (let x = 83; x <= 97; x++) if (g.get(x, y) !== T.ROAD) g.set(x, y, (x + y) % 3 === 0 && x !== 90 && rng.chance(0.6) ? T.GRAVE : T.GRASS)
  fill(90, 17, 90, 23, T.DIRT)
  w.markers.chapel = at(90, 17)
  special('note', 88, 13, 'hollow_king')
  container('corpse', 94, 7, [makeStack('ammo_revolver', 6), makeStack('medkit', 1)])
  const boss = spawnEnemy(w, 'bellman', ...xy(at(90, 9)), { ai: 'dormant' })
  w.bossId = boss.id

  // Wanderers on the surface.
  w.wildSpawns = [
    { ...at(105, 46), kind: 'stray' }, { ...at(90, 30), kind: 'stray' },
    { ...at(88, 20), kind: 'child' }, { ...at(94, 21), kind: 'child' },
    { ...at(64, 60), kind: 'rat' }, { ...at(100, 60), kind: 'rat' }, { ...at(36, 36), kind: 'stray' },
    { ...at(120, 70), kind: 'stalker' }, { ...at(110, 95), kind: 'hands' },
  ]
  for (const s of w.wildSpawns) spawnEnemy(w, s.kind, s.x, s.y)

  // ——— Relay 9, in the snow (north-west) ———
  for (let y = 3; y <= 33; y++)
    for (let x = 3; x <= 42; x++) {
      if (g.get(x, y) === T.ROAD) continue
      g.set(x, y, rng.chance(0.09) && (x < 12 || y < 8 || x > 30) ? T.TREE : rng.chance(0.15) ? T.STONE : T.SNOW)
      g.zones[g.idx(x, y)] = Zone.SURFACE
    }
  fill(20, 24, 44, 25, T.ROAD)
  fill(13, 9, 25, 19, T.BRICK)
  fill(14, 10, 24, 18, T.STONE, Zone.RELAY)
  fill(19, 19, 19, 19, T.STONE, Zone.RELAY)
  for (let y = 20; y <= 23; y++) g.set(19, y, T.DIRT)
  door(19, 19)
  w.decor.push({ x: 30 * TILE, y: 13 * TILE, kind: 'tower', flip: false })
  for (const [cx, cy] of [[15, 11], [23, 11], [15, 17]] as [number, number][]) container('cabinet', cx, cy)
  container('desk', 22, 16, [makeStack('electronics', 2), makeStack('battery', 2), makeStack('ammo_rifle', 5)])
  w.decor.push({ x: 18 * TILE, y: 11 * TILE + 10, kind: 'closet', flip: false })
  special('radio', 20, 11, 'radio_relay')
  w.markers.relay = at(19, 21)
  spawnEnemy(w, 'listener', ...xy(at(19, 14)), { ai: 'dormant' })
  addProperty(8, [14, 10, 24, 18], 17, 17, 'ev_got_splinter_2')

  // ——— The orchard (north-east) ———
  for (let y = 4; y <= 42; y++)
    for (let x = 120; x <= 136; x++) {
      const orchard = y <= 30
      g.set(x, y, orchard && x % 3 === 0 && y % 3 === 1 && y > 5 ? T.TREE : rng.chance(0.6) ? T.GRASS : T.DIRT)
      g.zones[g.idx(x, y)] = orchard ? Zone.ORCHARD : Zone.SURFACE
    }
  fill(118, 43, 133, 44, T.ROAD)
  fill(124, 33, 132, 41, T.BRICK)
  fill(125, 34, 131, 40, T.WOOD, Zone.INTERIOR)
  fill(128, 41, 128, 41, T.WOOD, Zone.INTERIOR)
  door(128, 41)
  container('crate', 126, 35, [makeStack('fuel', 3), makeStack('w_molotov', 3), makeStack('cloth', 2)])
  container('corpse', 130, 39)
  w.decor.push({ x: 126 * TILE + 8, y: 34 * TILE + 10, kind: 'wardrobe', flip: false })
  for (let i = 0; i < 8; i++) w.decor.push({ x: rng.int(121, 135) * TILE + 8, y: rng.int(6, 30) * TILE + 8, kind: rng.chance(0.5) ? 'effigy' : 'hanged', flip: rng.chance(0.5) })
  w.markers.orchard = at(128, 31)
  spawnEnemy(w, 'harvestman', ...xy(at(128, 18)), { ai: 'dormant' })
  addProperty(9, [125, 34, 131, 40], 130, 36, 'ev_got_splinter_3')

  // ——— Bellwether marsh (south) ———
  for (let y = 87; y <= 107; y++)
    for (let x = 52; x <= 90; x++) {
      const n = Math.sin(x * 0.4 + seed) + Math.cos(y * 0.35) + rng.range(-0.5, 0.5)
      g.set(x, y, n > 0.6 ? T.WATER : n > -0.2 ? T.MUD : rng.chance(0.08) ? T.TREE : T.GRASS)
      g.zones[g.idx(x, y)] = Zone.MARSH
    }
  fill(76, 98, 83, 105, T.BRICK)
  fill(77, 99, 82, 104, T.STONE, Zone.INTERIOR)
  fill(79, 98, 79, 98, T.STONE, Zone.INTERIOR)
  door(79, 98)
  w.decor.push({ x: 82 * TILE, y: 99 * TILE, kind: 'lighthouse', flip: false })
  container('locker', 77, 99, [makeStack('salt', 5), makeStack('w_saltbomb', 2)])
  container('corpse', 81, 103, [makeStack('smelling_salts', 1), makeStack('scrip', 40)])
  for (let y = 86; y <= 97; y++) g.set(80, y, T.DIRT)
  w.markers.marsh = at(70, 92)
  spawnEnemy(w, 'saltwife', ...xy(at(68, 96)), { ai: 'dormant' })
  addProperty(10, [77, 99, 82, 104], 81, 100, 'ev_got_splinter_4')

  // The pumphouse is property too.
  addProperty(7, [23, 41, 29, 45], 24, 44)

  // The bell, waiting in the chapel.
  special('bell', 90, 7, 'bell')
  w.markers.bell = at(90, 9)

  // Grave herbs.
  for (let i = 0; i < 30; i++) {
    const tx = rng.int(56, 134)
    const ty = rng.int(14, 104)
    const t = g.get(tx, ty)
    if ((t === T.GRASS || t === T.DIRT || t === T.MUD) && g.zone(tx, ty) !== Zone.INTERIOR) node('herb', tx, ty)
  }
  // The notice board and the vendors’ stalls by the Hearth.
  placeStructure(w, 'questboard', hx + 3, hy - 4)
  for (const [dx, dy] of Object.values(STALLS)) w.decor.push({ x: (hx + dx) * TILE + 8, y: (hy + dy) * TILE - 2, kind: 'stall', flip: false })

  // Story radios and documents.
  special('radio', 19, 90, 'radio_facility')
  special('radio', 28, 42, 'radio_pump')
  special('radio', 98, 66, 'radio_camp')
  special('radio', 94, 13, 'radio_chapel')
  special('note', 96, 67, 'expedition1')
  special('note', 126, 82, 'expedition3')
  special('note', 15, 75, 'patient')
  container('crate', 95, 65, [makeStack('ammo_pistol', 12), makeStack('battery', 1), makeStack('coffee', 1)])

  // Survival guide by the first note, wells, and hidden secrets.
  const open = (tx: number, ty: number): [number, number] => {
    for (let r = 0; r < 6; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const x = tx + dx
          const y = ty + dy
          if (!g.inside(x, y)) continue
          const t = g.get(x, y)
          if (!g.solidTile(x, y) && t !== T.WATER && t !== T.STAIRS && !w.specials.some((s) => Math.floor(s.x / TILE) === x && Math.floor(s.y / TILE) === y)) return [x, y]
        }
    return [tx, ty]
  }
  special('guide', ...open(15, 91), 'guide')
  w.markers.guide = at(...open(15, 91))
  special('well', ...open(hx + 6, hy + 3), 'well')
  special('well', ...open(88, 22), 'well')
  special('well', ...open(66, 84), 'well')
  special('egg', ...open(24, 88), 'floorboard')
  special('egg', ...open(101, 67), 'tape')
  special('egg', ...open(86, 15), 'doll')
  special('egg', ...open(125, 30), 'carving')
  special('egg', ...open(22, 14), 'phone')
  special('egg', ...open(75, 95), 'mirror')

  decorate(w, rng)
  restockVendors(w)
  generateOffers(w)

  // Make sure every spawn and marker sits on open ground.
  for (const e of w.enemies) clearAround(g, e.x, e.y)
  for (const c of w.containers) clearAround(g, c.x, c.y, false)
  for (const n of w.nodes) clearAround(g, n.x, n.y, false)
  return w
}

function xy(p: { x: number; y: number }): [number, number] {
  return [p.x, p.y]
}

/** If a point landed in a tree, turn that tree into dirt. */
function clearAround(g: Grid, x: number, y: number, neighbours = true) {
  const tx = Math.floor(x / TILE)
  const ty = Math.floor(y / TILE)
  const fix = (cx: number, cy: number) => {
    if (g.get(cx, cy) === T.TREE) g.set(cx, cy, T.DIRT)
  }
  fix(tx, ty)
  if (neighbours) {
    fix(tx + 1, ty)
    fix(tx - 1, ty)
    fix(tx, ty + 1)
    fix(tx, ty - 1)
  }
}
