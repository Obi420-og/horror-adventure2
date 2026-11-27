// Save/load for the single-player campaign (browser localStorage).
// The world is regenerated from its seed, then the saved changes are applied on top,
// so saves stay small. Achievements are also stored on the profile so they survive
// starting a new campaign.

import { Animator } from '../engine/animation'
import { Rng } from '../engine/math'
import { PLAYER_ANIMS, ENEMY_SPRITES } from '../content/animations'
import { ENEMIES } from '../content/enemies'
import { STRUCTURES } from '../content/structures'
import type { Enemy, Player, Structure, World } from './types'
import { generateWorld } from './worldgen'
import { setStructureSolid } from './world'
import { withDefaults } from './player'
import { fellTile } from './harvest'

const SAVE_KEY = 'hollow.save.v3'
const PROFILE_KEY = 'hollow.profile.v1'
export const SAVE_VERSION = 3

type SavedPlayer = Omit<Player, 'anim'>
type SavedEnemy = Omit<Enemy, 'anim' | 'def' | 'path'> & { kind: string }

export interface SaveFile {
  version: number
  savedAt: number
  seed: number
  rng: number
  time: number
  nextId: number
  players: SavedPlayer[]
  enemies: SavedEnemy[]
  structures: Structure[]
  containers: World['containers']
  pickups: World['pickups']
  nodes: World['nodes']
  doors: { id: number; open: boolean }[]
  specials: World['specials']
  clock: World['clock']
  wave: World['wave']
  flags: World['flags']
  quest: World['quest']
  stats: World['stats']
  achievements: string[]
  lore: string[]
  research: string[]
  bossId: number | null
  difficulty: World['difficulty']
  horror: World['horror']
  npcs: Omit<World['npcs'][number], 'anim'>[]
  properties: World['properties']
  vendorStock: World['vendorStock']
  quests: World['quests']
  event: World['event']
  eventT: number
  hearthLevel: number
  base: World['base']
  finale: World['finale']
  ending: World['ending']
  markers: World['markers']
  decorExtra: World['decor']
  felled?: number[]
  bestiary?: string[]
  ghostT?: number
}

export interface Profile {
  achievements: string[]
  lore: string[]
  seen: string[]
  bestNight: number
  /** Highest inventory upgrade ever strapped on (kept across runs). */
  bagTier?: number
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

/** Decor generated with the world; anything after this (event wrecks) is saved explicitly. */
const baseDecorCount = new Map<number, number>()
export function rememberBaseDecor(w: World) {
  baseDecorCount.set(w.seed, w.decor.length)
}
export function baseDecorOf(w: World): number {
  return baseDecorCount.get(w.seed) ?? w.decor.length
}

/** The persistent part of a world (what a save, or the online room store, keeps). */
export function serializeWorld(w: World): SaveFile {
  return {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    seed: w.seed,
    rng: w.rng.state,
    time: w.time,
    nextId: w.nextId,
    players: w.players.map(({ anim: _anim, ...rest }) => rest),
    enemies: w.enemies.filter((e) => e.ai !== 'dead').map(({ anim: _a, def, path: _p, ...rest }) => ({ ...rest, kind: def.id })),
    structures: w.structures,
    containers: w.containers,
    pickups: w.pickups,
    nodes: w.nodes,
    doors: w.doors.map((d) => ({ id: d.id, open: d.open })),
    specials: w.specials,
    clock: w.clock,
    wave: w.wave,
    flags: w.flags,
    quest: w.quest,
    stats: w.stats,
    achievements: w.achievements,
    lore: w.lore,
    research: w.research,
    bossId: w.bossId,
    difficulty: w.difficulty,
    horror: w.horror,
    npcs: w.npcs.map(({ anim: _a, ...rest }) => rest),
    properties: w.properties,
    vendorStock: w.vendorStock,
    quests: w.quests,
    event: w.event,
    eventT: w.eventT,
    hearthLevel: w.hearthLevel,
    base: w.base,
    finale: w.finale,
    ending: w.ending,
    markers: w.markers,
    decorExtra: w.decor.slice(baseDecorCount.get(w.seed) ?? w.decor.length),
    felled: w.felled,
    bestiary: w.bestiary,
    ghostT: w.ghostT,
  }
}

export function saveWorld(w: World): boolean {
  const data = serializeWorld(w)
  const ok = safeSet(SAVE_KEY, JSON.stringify(data))
  updateProfile(w)
  return ok
}

export function hasSave(): { savedAt: number; day: number; step: number } | null {
  const raw = safeGet(SAVE_KEY)
  if (!raw) return null
  try {
    const d = JSON.parse(raw) as SaveFile
    if (d.version !== SAVE_VERSION) return null
    return { savedAt: d.savedAt, day: d.clock.day, step: d.quest.step }
  } catch {
    return null
  }
}

export function deleteSave() {
  try {
    localStorage.removeItem(SAVE_KEY)
  } catch {
    /* ignore */
  }
}

export function loadWorld(): World | null {
  const raw = safeGet(SAVE_KEY)
  if (!raw) return null
  let d: SaveFile
  try {
    d = JSON.parse(raw) as SaveFile
  } catch {
    return null
  }
  if (d.version !== SAVE_VERSION) return null
  return worldFromSave(d)
}

/** Rebuild a live world from persistent state (local save or online room). */
export function worldFromSave(d: SaveFile): World {
  const w = generateWorld(d.seed)
  rememberBaseDecor(w)
  w.rng = new Rng(d.rng)
  w.time = d.time
  w.nextId = d.nextId

  // Structures: clear generated ones (the Hearth) and rebuild from the save.
  for (const s of w.structures) {
    const def = STRUCTURES[s.def]
    if (def.solid) setStructureSolid(w, s, false)
  }
  w.structures = []
  for (const s of d.structures) {
    const def = STRUCTURES[s.def]
    if (!def) continue
    w.structures.push(s)
    const solid = def.kind === 'door' ? !s.open : def.solid
    if (solid) setStructureSolid(w, s, true)
  }
  // Doors.
  for (const sd of d.doors) {
    const door = w.doors.find((o) => o.id === sd.id)
    if (!door || !sd.open || door.open) continue
    door.open = true
    const i = w.grid.idx(door.tx, door.ty)
    if (w.grid.dyn[i] > 0) w.grid.dyn[i]--
    if (w.grid.dynOpaque[i] > 0) w.grid.dynOpaque[i]--
  }
  w.containers = d.containers
  w.pickups = d.pickups
  w.nodes = d.nodes
  w.specials = d.specials
  w.clock = d.clock
  w.wave = d.wave
  w.flags = d.flags
  w.quest = d.quest
  w.stats = d.stats
  w.achievements = d.achievements
  w.lore = d.lore
  w.research = d.research
  w.bossId = d.bossId
  w.difficulty = d.difficulty ?? 'survivor'
  w.horror = d.horror ?? w.horror
  w.npcs = (d.npcs ?? []).map((n) => ({ ...n, anim: new Animator(PLAYER_ANIMS, 'idle') }))
  w.properties = d.properties ?? w.properties
  w.vendorStock = d.vendorStock ?? w.vendorStock
  w.quests = d.quests ?? w.quests
  w.event = d.event ?? null
  w.eventT = d.eventT ?? 200
  w.hearthLevel = d.hearthLevel ?? 0
  w.base = d.base ?? w.base
  w.finale = d.finale ?? null
  w.ending = d.ending ?? null
  w.markers = { ...w.markers, ...(d.markers ?? {}) }
  w.decor.push(...(d.decorExtra ?? []))
  for (const idx of d.felled ?? []) fellTile(w, idx)
  w.bestiary = d.bestiary ?? []
  w.ghostT = d.ghostT ?? 240
  w.players = d.players.map((p) => ({ ...withDefaults(p), anim: new Animator(PLAYER_ANIMS, 'idle'), state: p.state === 'possessed' ? 'possessed' : p.state === 'dead' || p.state === 'downed' ? p.state : 'normal' }))
  w.enemies = d.enemies
    .filter((e) => ENEMIES[e.kind])
    .map(({ kind, ...e }) => {
      const def = ENEMIES[kind]
      const anim = new Animator(ENEMY_SPRITES[def.sprite].anims, e.ai === 'hidden' ? 'hidden' : 'idle')
      const ai = e.ai === 'windup' || e.ai === 'attack' || e.ai === 'stagger' ? 'hunt' : e.ai
      return { ...e, def, anim, path: [], ai }
    })
  return w
}

/** Merge a cloud profile into the local one (never loses progress either way). */
export function mergeProfile(remote: Partial<Profile> | null | undefined) {
  if (!remote) return
  const prof = loadProfile()
  const merge = (a: string[], b: string[] = []) => Array.from(new Set([...a, ...b]))
  prof.achievements = merge(prof.achievements, remote.achievements)
  prof.lore = merge(prof.lore, remote.lore)
  prof.seen = merge(prof.seen, remote.seen)
  prof.bestNight = Math.max(prof.bestNight, remote.bestNight ?? 0)
  prof.bagTier = Math.max(prof.bagTier ?? 0, remote.bagTier ?? 0)
  safeSet(PROFILE_KEY, JSON.stringify(prof))
}

export function loadProfile(): Profile {
  const raw = safeGet(PROFILE_KEY)
  const base: Profile = { achievements: [], lore: [], seen: [], bestNight: 0 }
  if (!raw) return base
  try {
    return { ...base, ...(JSON.parse(raw) as Partial<Profile>) }
  } catch {
    return base
  }
}

export function updateProfile(w: World) {
  const prof = loadProfile()
  const merge = (a: string[], b: string[]) => Array.from(new Set([...a, ...b]))
  prof.achievements = merge(prof.achievements, w.achievements)
  prof.lore = merge(prof.lore, w.lore)
  prof.seen = merge(prof.seen, w.players.flatMap((p) => p.seen))
  prof.bestNight = Math.max(prof.bestNight, w.stats.nights ?? 0)
  prof.bagTier = Math.max(prof.bagTier ?? 0, w.players[0]?.bagTier ?? 0)
  safeSet(PROFILE_KEY, JSON.stringify(prof))
}

const APPEARANCE_KEY = 'hollow.appearance.v1'
export function loadAppearance<T>(fallback: T): T {
  const raw = safeGet(APPEARANCE_KEY)
  if (!raw) return fallback
  try {
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) }
  } catch {
    return fallback
  }
}
export function saveAppearance<T>(a: T) {
  safeSet(APPEARANCE_KEY, JSON.stringify(a))
}
