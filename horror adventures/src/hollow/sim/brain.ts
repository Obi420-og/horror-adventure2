// Utility AI layered over the enemy state machine (ai.ts).
//
// ai.ts still owns perception, pathing and attacks. Four times a second each
// awake enemy scores a handful of tactics for its archetype and keeps the best;
// ai.ts asks `tacticSteer` where to go while hunting. Tactics:
//   press     — straight at the target (the old behaviour)
//   stalk     — hold at the edge of the light / the target's view, close in when they look away
//   flank     — circle to the target's side while a packmate presses
//   sabotage  — break the walls and lights between it and the target
//   retreat   — back off when badly wounded or burned, then come back
// Plus two side behaviours: investigating distractions (stones, rattles) and
// mimicking voices from the dark. Vocalisations are emitted here too.

import { TILE } from '../engine/grid'
import { angleDiff, dist } from '../engine/math'
import { STRUCTURES } from '../content/structures'
import type { Enemy, Player, World } from './types'
import { emit, setActor } from './world'
import { lightAt } from './light'

export type Tactic = 'press' | 'stalk' | 'flank' | 'sabotage' | 'retreat'

interface Mind {
  tactic: Tactic
  think: number
  lastAi: string
  lastHp: number
  vocal: number
  mimic: number
  side: 1 | -1
  retreated: boolean
  structure: number | null
}

const minds = new WeakMap<Enemy, Mind>()
function mind(w: World, e: Enemy): Mind {
  let m = minds.get(e)
  if (!m) {
    m = { tactic: 'press', think: w.rng.range(0, 0.25), lastAi: e.ai, lastHp: e.hp, vocal: w.rng.range(4, 12), mimic: w.rng.range(12, 30), side: e.id % 2 ? 1 : -1, retreated: false, structure: null }
    minds.set(e, m)
  }
  return m
}

export function tacticOf(e: Enemy): Tactic {
  return minds.get(e)?.tactic ?? 'press'
}

/** Archetype knobs by enemy id. Unlisted enemies just press. */
const ARCHETYPE: Record<string, { stalk?: number; flank?: number; sabotage?: number; retreat?: number; mimic?: boolean }> = {
  rat: { flank: 0.7, retreat: 0.3 },
  stray: { flank: 0.9, retreat: 0.5, stalk: 0.3 },
  hands: { stalk: 0.4 },
  child: { stalk: 1, mimic: true, retreat: 0.6 },
  nurse: { stalk: 0.2, retreat: 0.4 },
  stalker: { sabotage: 1, stalk: 0.5, retreat: 0.6 },
  listener: { mimic: true },
  saltwife: { mimic: true, stalk: 0.3 },
  harvestman: { flank: 0.4 },
}

const isBoss = (e: Enemy) => Boolean(e.def.special)
const awake = (e: Enemy) => e.ai !== 'dead' && e.ai !== 'dormant' && e.ai !== 'hidden'
const alive = (p: Player) => p.state !== 'dead' && p.state !== 'downed'

export function updateBrains(w: World, dt: number) {
  for (const e of w.enemies) {
    if (!awake(e)) {
      if (e.ai === 'dead' && minds.get(e)?.lastAi !== 'dead') {
        emit(w, { type: 'vocal', voice: e.def.id, mood: 'death', x: e.x, y: e.y })
        mind(w, e).lastAi = 'dead'
      }
      continue
    }
    const m = mind(w, e)
    // Vocal reactions to state changes happen immediately.
    if (e.ai !== m.lastAi) {
      if (e.ai === 'hunt' && (m.lastAi === 'patrol' || m.lastAi === 'idle' || m.lastAi === 'search' || m.lastAi === 'investigate')) emit(w, { type: 'vocal', voice: e.def.id, mood: 'alert', x: e.x, y: e.y })
      m.lastAi = e.ai
    }
    if (e.hp < m.lastHp - 1) {
      if (m.lastHp - e.hp > e.def.hp * 0.08 || w.rng.chance(0.3)) emit(w, { type: 'vocal', voice: e.def.id, mood: 'hurt', x: e.x, y: e.y })
      m.lastHp = e.hp
    }
    m.think -= dt
    if (m.think > 0) continue
    m.think = 0.25
    think(w, e, m)
  }
}

function think(w: World, e: Enemy, m: Mind) {
  const arch = ARCHETYPE[e.def.id] ?? {}
  const near = w.players.filter(alive).reduce((best, p) => Math.min(best, dist(p.x, p.y, e.x, e.y)), 999)

  // Ambient vocalisations, only when someone is around to hear.
  m.vocal -= 0.25
  if (m.vocal <= 0 && near < 260) {
    m.vocal = w.rng.range(7, 15)
    const mood = e.ai === 'hunt' ? (m.tactic === 'stalk' ? 'stalk' : 'alert') : 'idle'
    if (mood !== 'alert' || w.rng.chance(0.5)) emit(w, { type: 'vocal', voice: e.def.id, mood, x: e.x, y: e.y })
  }

  // Distractions: a rattle or stone pulls hunters that have lost sight of you.
  if ((e.ai === 'hunt' || e.ai === 'search') && !e.fromWave && !isBoss(e)) {
    const tp = w.players.find((p) => p.id === e.targetPlayer)
    const seesTarget = tp && dist(tp.x, tp.y, e.x, e.y) < e.def.sight * 0.6 && w.grid.los(e.x, e.y - 4, tp.x, tp.y - 4) && e.def.fov > 0
    if (!seesTarget) {
      for (const a of w.areas) {
        if ((a.type === 'decoy' || (a.type === 'noise' && a.t < 0.3)) && dist(a.x, a.y, e.x, e.y) < e.def.hearing * 1.2) {
          e.ai = 'investigate'
          e.lastKnown = { x: a.x, y: a.y }
          e.path = []
          break
        }
      }
    }
  }

  // Mimicry: a voice from the dark, away from the monster itself.
  if (arch.mimic && e.ai !== 'patrol' && e.ai !== 'idle') {
    m.mimic -= 0.25
    const tp = w.players.find((p) => p.id === e.targetPlayer) ?? w.players.find((p) => alive(p) && dist(p.x, p.y, e.x, e.y) < 320)
    if (m.mimic <= 0 && tp) {
      m.mimic = w.rng.range(18, 34)
      const a = tp.facing + Math.PI + w.rng.range(-0.8, 0.8)
      const x = tp.x + Math.cos(a) * 90
      const y = tp.y + Math.sin(a) * 90
      const friend = w.players.find((o) => o.id !== tp.id)
      emit(w, { type: 'vocal', voice: e.def.id, mood: 'mimic', x, y })
      setActor(tp.id)
      emit(w, { type: 'caption', text: friend ? `“${tp.name}? Over here — quick.” It sounds exactly like ${friend.name}.` : `“Hello? Is someone there? Please…” It sounds like your own voice.`, who: 'witness', dur: 3.5 })
      setActor(null)
    }
  }

  if (e.ai !== 'hunt') return
  const tp = w.players.find((p) => p.id === e.targetPlayer)
  if (!tp || !alive(tp) || tp.state === 'hidden') {
    m.tactic = 'press'
    return
  }
  const d = dist(e.x, e.y, tp.x, tp.y)
  const hpFrac = e.hp / e.def.hp
  const watched = Math.abs(angleDiff(tp.facing, Math.atan2(e.y - tp.y, e.x - tp.x))) < 0.9 && (tp.flashlight.on || lightAt(w, e.x, e.y) > 0.4)
  const packmates = w.enemies.filter((o) => o !== e && awake(o) && o.targetPlayer === tp.id && dist(o.x, o.y, tp.x, tp.y) < d + 40).length

  const scores: Record<Tactic, number> = { press: 0.5, stalk: 0, flank: 0, sabotage: 0, retreat: 0 }
  if (arch.retreat && !m.retreated && !isBoss(e) && !e.def.unkillable && hpFrac < 0.3) scores.retreat = arch.retreat * 2 * (1 - hpFrac / 0.3) + 0.7
  if (arch.stalk && d > 50) scores.stalk = arch.stalk * (watched ? 1 : 0.15) * (lightAt(w, tp.x, tp.y) > 0.5 && e.def.lightAverse ? 1.6 : 1) + (w.clock.phase === 'day' ? 0.2 : 0)
  if (arch.flank && packmates > 0 && d > 36 && d < 220) scores.flank = arch.flank * Math.min(1, packmates * 0.6) + 0.1
  if (arch.sabotage) {
    const s = structureInTheWay(w, e, tp)
    m.structure = s
    if (s !== null) scores.sabotage = arch.sabotage + 0.2
  }
  if (d < e.def.attackRange + 20) scores.press += 0.6 // close enough: just attack

  let best: Tactic = 'press'
  for (const k of Object.keys(scores) as Tactic[]) if (scores[k] > scores[best]) best = k
  // A little hysteresis so they do not dither.
  if (best !== m.tactic && scores[best] < scores[m.tactic] + 0.1) best = m.tactic
  m.tactic = best

  if (best === 'retreat') {
    m.retreated = true
    e.ai = 'retreat'
    e.aiT = w.rng.range(3, 5)
    emit(w, { type: 'vocal', voice: e.def.id, mood: 'hurt', x: e.x, y: e.y })
  }
}

/** A wall, gate, light or trap of the survivors' near the line to the target. */
function structureInTheWay(w: World, e: Enemy, tp: Player): number | null {
  let best: number | null = null
  let bestD = 120
  for (const s of w.structures) {
    const def = STRUCTURES[s.def]
    if (!def || def.kind === 'floor' || def.kind === 'hearth') continue
    if (!(def.kind === 'wall' || def.kind === 'door' || def.kind === 'light' || def.kind === 'turret' || def.kind === 'trap')) continue
    const sx = s.tx * TILE + 8
    const sy = s.ty * TILE + 8
    const de = dist(e.x, e.y, sx, sy)
    if (de > bestD) continue
    // Roughly between the monster and the player, or right next to the player.
    if (dist(sx, sy, tp.x, tp.y) < dist(e.x, e.y, tp.x, tp.y) + 20) {
      best = s.id
      bestD = de
    }
  }
  return best
}

export interface Steer {
  x: number
  y: number
  speed: number
  /** Structure to break when in reach. */
  structure?: number
  /** Do not attack this tick even if close. */
  hold?: boolean
}

/** Where a hunting enemy should move this tick, or null for "press the target". */
export function tacticSteer(w: World, e: Enemy, tp: Player, seen: boolean): Steer | null {
  const m = minds.get(e)
  if (!m || e.fromWave) return null
  const d = dist(e.x, e.y, tp.x, tp.y)
  switch (m.tactic) {
    case 'stalk': {
      const looking = Math.abs(angleDiff(tp.facing, Math.atan2(e.y - tp.y, e.x - tp.x))) < 0.9
      if (!looking) return { x: tp.x, y: tp.y, speed: e.def.huntSpeed * 1.15 } // lunge in while you look away
      // Hold just outside the light, drifting sideways.
      const want = 90
      const a = Math.atan2(e.y - tp.y, e.x - tp.x) + m.side * 0.35
      if (e.def.id === 'child' && d < 140) return { x: e.x, y: e.y, speed: 0, hold: true } // it freezes while watched
      return { x: tp.x + Math.cos(a) * want, y: tp.y + Math.sin(a) * want, speed: e.def.speed * 1.2, hold: d > 40 }
    }
    case 'flank': {
      if (d < 40) return null
      const a = Math.atan2(e.y - tp.y, e.x - tp.x)
      const side = a + m.side * 1.3
      return { x: tp.x + Math.cos(side) * Math.max(30, d * 0.6), y: tp.y + Math.sin(side) * Math.max(30, d * 0.6), speed: e.def.huntSpeed * 1.05, hold: !seen }
    }
    case 'sabotage': {
      const s = w.structures.find((o) => o.id === m.structure)
      if (!s || d < 34) return null
      return { x: s.tx * TILE + 8, y: s.ty * TILE + 8, speed: e.def.huntSpeed * 0.9, structure: s.id }
    }
    default:
      return null
  }
}
