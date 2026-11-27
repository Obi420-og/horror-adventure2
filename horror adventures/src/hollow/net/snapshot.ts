// World snapshots for online co-op. The host runs the simulation and sends the
// dynamic state ~20 times a second; clients regenerate the static map from the
// seed once, then apply snapshots onto it.

import { Animator } from '../engine/animation'
import { ENEMIES } from '../content/enemies'
import { ENEMY_SPRITES, PLAYER_ANIMS } from '../content/animations'
import { STRUCTURES } from '../content/structures'
import type { Enemy, Npc, Phantom, Player, SimEvent, World } from '../sim/types'
import { fellTile } from '../sim/harvest'

type AnimRef = { anim: string; frame: number }
const animRef = (a: Animator): AnimRef => ({ anim: a.anim, frame: a.frame })

export interface Snapshot {
  time: number
  clock: World['clock']
  wave: World['wave']
  flags: World['flags']
  quest: World['quest']
  stats: World['stats']
  achievements: string[]
  lore: string[]
  research: string[]
  players: (Omit<Player, 'anim'> & { a: AnimRef })[]
  enemies: (Omit<Enemy, 'anim' | 'def' | 'path'> & { kind: string; a: AnimRef })[]
  phantoms: (Omit<Phantom, 'anim'> & { a: AnimRef })[]
  npcs: (Omit<Npc, 'anim' | 'path'> & { a: AnimRef })[]
  structures: World['structures']
  containers: World['containers']
  pickups: World['pickups']
  nodes: [number, number][]
  doorsOpen: number[]
  specials: World['specials']
  projectiles: World['projectiles']
  areas: World['areas']
  markers: World['markers']
  properties: World['properties']
  vendorStock: World['vendorStock']
  quests: World['quests']
  event: World['event']
  finale: World['finale']
  ending: World['ending']
  hearthLevel: number
  base: World['base']
  horror: World['horror']
  difficulty: World['difficulty']
  decorExtra: World['decor']
  felled: number[]
  bestiary: string[]
  ghost: World['ghost']
  events: SimEvent[]
}

export function makeSnapshot(w: World, baseDecor: number, events: SimEvent[]): Snapshot {
  return {
    time: w.time,
    clock: w.clock,
    wave: w.wave,
    flags: w.flags,
    quest: w.quest,
    stats: w.stats,
    achievements: w.achievements,
    lore: w.lore,
    research: w.research,
    players: w.players.map(({ anim, ...p }) => ({ ...p, a: animRef(anim) })),
    enemies: w.enemies.map(({ anim, def, path: _p, ...e }) => ({ ...e, kind: def.id, a: animRef(anim) })),
    phantoms: w.phantoms.map(({ anim, ...ph }) => ({ ...ph, a: animRef(anim) })),
    npcs: w.npcs.map(({ anim, path: _p, ...n }) => ({ ...n, a: animRef(anim) })),
    structures: w.structures,
    containers: w.containers,
    pickups: w.pickups,
    nodes: w.nodes.map((n) => [n.id, n.left]),
    doorsOpen: w.doors.filter((d) => d.open).map((d) => d.id),
    specials: w.specials,
    projectiles: w.projectiles,
    areas: w.areas,
    markers: w.markers,
    properties: w.properties,
    vendorStock: w.vendorStock,
    quests: w.quests,
    event: w.event,
    finale: w.finale,
    ending: w.ending,
    hearthLevel: w.hearthLevel,
    base: w.base,
    horror: w.horror,
    difficulty: w.difficulty,
    decorExtra: w.decor.slice(baseDecor),
    felled: w.felled,
    bestiary: w.bestiary,
    ghost: w.ghost,
    events,
  }
}

function reuse(map: Map<string | number, Animator>, key: string | number, set: import('../engine/animation').AnimationSet, ref: AnimRef): Animator {
  let a = map.get(key)
  if (!a) a = new Animator(set, ref.anim)
  if (a.has(ref.anim)) {
    a.anim = ref.anim
    a.frame = ref.frame
  }
  return a
}

export function applySnapshot(w: World, s: Snapshot, baseDecor: number) {
  w.time = s.time
  w.clock = s.clock
  w.wave = s.wave
  w.flags = s.flags
  w.quest = s.quest
  w.stats = s.stats
  w.achievements = s.achievements
  w.lore = s.lore
  w.research = s.research
  const pa = new Map<string | number, Animator>(w.players.map((p) => [p.id, p.anim]))
  w.players = s.players.map(({ a, ...p }) => ({ ...p, anim: reuse(pa, p.id, PLAYER_ANIMS, a) }))
  const ea = new Map<string | number, Animator>(w.enemies.map((e) => [e.id, e.anim]))
  w.enemies = s.enemies
    .filter((e) => ENEMIES[e.kind])
    .map(({ a, kind, ...e }) => {
      const def = ENEMIES[kind]
      return { ...e, def, path: [], anim: reuse(ea, e.id, ENEMY_SPRITES[def.sprite].anims, a) }
    })
  const pha = new Map<string | number, Animator>(w.phantoms.map((p) => [p.id, p.anim]))
  w.phantoms = s.phantoms.map(({ a, ...ph }) => ({ ...ph, anim: reuse(pha, ph.id, ENEMY_SPRITES[ph.sprite].anims, a) }))
  const na = new Map<string | number, Animator>(w.npcs.map((n) => [n.id, n.anim]))
  w.npcs = s.npcs.map(({ a, ...n }) => ({ ...n, path: [], anim: reuse(na, n.id, PLAYER_ANIMS, a) }))
  w.structures = s.structures
  w.containers = s.containers
  w.pickups = s.pickups
  const left = new Map(s.nodes)
  for (const n of w.nodes) n.left = left.get(n.id) ?? n.left
  const open = new Set(s.doorsOpen)
  for (const d of w.doors) d.open = open.has(d.id)
  w.specials = s.specials
  w.projectiles = s.projectiles
  w.areas = s.areas
  w.markers = s.markers
  w.properties = s.properties
  w.vendorStock = s.vendorStock
  w.quests = s.quests
  w.event = s.event
  w.finale = s.finale
  w.ending = s.ending
  w.hearthLevel = s.hearthLevel
  w.base = s.base
  w.horror = s.horror
  w.difficulty = s.difficulty
  w.decor.length = baseDecor
  w.decor.push(...s.decorExtra)
  for (const idx of s.felled ?? []) if (!w.felled.includes(idx)) fellTile(w, idx)
  w.bestiary = s.bestiary ?? w.bestiary
  w.ghost = s.ghost ?? null
  // Rebuild the dynamic collision layer from doors and structures.
  w.grid.dyn.fill(0)
  w.grid.dynOpaque.fill(0)
  for (const d of w.doors) {
    if (d.open) continue
    const i = w.grid.idx(d.tx, d.ty)
    w.grid.dyn[i]++
    w.grid.dynOpaque[i]++
  }
  for (const st of w.structures) {
    const def = STRUCTURES[st.def]
    if (!def) continue
    const solid = def.kind === 'door' ? !st.open : def.solid
    if (solid) w.grid.dyn[w.grid.idx(st.tx, st.ty)]++
  }
  for (const e of s.events) w.events.push(e)
}
