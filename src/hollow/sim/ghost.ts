// The Ghost Girl: a recurring, harmless spectre who turns up now and then,
// roasts whoever is making the most mistakes, and dissolves into static.
// She never hurts anyone. She tracks blunders in `player.mistakes`.

import { TILE } from '../engine/grid'
import { dist } from '../engine/math'
import { STRUCTURES } from '../content/structures'
import { GHOST_LINES } from '../content/guide'
import type { Player, World } from './types'
import { carriedWeight } from './inventory'
import { carryLimit } from './loadout'
import { emit, setActor, stat } from './world'

const prevState = new WeakMap<Player, string>()

/** Track blunders every tick (cheap checks only). */
function track(w: World, p: Player, dt: number) {
  const m = p.mistakes
  const before = prevState.get(p)
  if ((p.state === 'downed' || p.state === 'dead') && before !== 'downed' && before !== 'dead') m.deaths = (m.deaths ?? 0) + 1
  prevState.set(p, p.state)
  if (p.sprinting && p.hp < 30 && w.enemies.some((e) => e.targetPlayer === p.id && e.ai === 'hunt')) m.panic = (m.panic ?? 0) + dt * 0.5
  if (w.clock.phase === 'night' && p.flashlight.has && !p.flashlight.on && p.flashlight.battery > 20) m.dark = (m.dark ?? 0) + dt * 0.05
}

/** Base "ugliness": lone walls and clutter with no comfort around them. */
function ugliness(w: World): number {
  let lone = 0
  const solid = new Set(w.structures.filter((s) => STRUCTURES[s.def]?.kind === 'wall').map((s) => `${s.tx},${s.ty}`))
  for (const k of solid) {
    const [x, y] = k.split(',').map(Number)
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => solid.has(`${x + dx},${y + dy}`))) lone++
  }
  const deco = w.structures.filter((s) => (STRUCTURES[s.def]?.comfort ?? 0) > 0).length
  return lone >= 3 && deco < lone ? lone : 0
}

function worstMistake(w: World, p: Player): string {
  const scores: Record<string, number> = {
    miss: (p.mistakes.miss ?? 0) / 4,
    deaths: (p.mistakes.deaths ?? 0) * 1.2,
    panic: (p.mistakes.panic ?? 0) / 3,
    dark: p.mistakes.dark ?? 0,
    dirtywater: (p.mistakes.dirtywater ?? 0) * 1.5,
    hoard: carriedWeight(p.inv) > carryLimit(p) * 0.95 || p.inv.filter(Boolean).length >= p.inv.length - 1 ? 2 : 0,
    ugly: ugliness(w) / 2,
  }
  let best = 'idle'
  let bestS = 0.9
  for (const [k, v] of Object.entries(scores)) if (v > bestS) {
    best = k
    bestS = v
  }
  return best
}

function spot(w: World, p: Player): { x: number; y: number } | null {
  for (let i = 0; i < 12; i++) {
    const a = p.facing + w.rng.range(-1.2, 1.2)
    const r = w.rng.range(34, 56)
    const x = p.x + Math.cos(a) * r
    const y = p.y + Math.sin(a) * r
    if (!w.grid.solidAt(x, y) && w.grid.los(p.x, p.y - 4, x, y - 4)) return { x, y }
  }
  return null
}

export function updateGhost(w: World, dt: number) {
  for (const p of w.players) track(w, p, dt)
  const g = w.ghost
  if (g) {
    g.t += dt
    const tp = w.players.find((o) => o.id === g.target)
    if (tp) {
      // She turns to face you and drifts a little; walking into her ends it.
      if (!g.fading && dist(tp.x, tp.y, g.x, g.y) < 10) {
        g.fading = true
        g.t = Math.max(g.t, g.dur - 0.9)
        setActor(tp.id)
        emit(w, { type: 'caption', text: '“Personal space.”', who: 'witness', dur: 2 })
        setActor(null)
      }
    }
    if (!g.fading && g.t > g.dur - 0.9) {
      g.fading = true
      emit(w, { type: 'sound', name: 'static', x: g.x, y: g.y, vol: 0.6, rate: 1.3 })
    }
    if (g.t >= g.dur) w.ghost = null
    return
  }
  if (w.finale?.active) return
  w.ghostT -= dt
  if (w.flags.egg_doll && !w.flags.ghost_doll) {
    w.flags.ghost_doll = true
    w.ghostT = Math.min(w.ghostT, 12)
  }
  if (w.ghostT > 0) return
  // Not mid-fight, and someone alive to haunt.
  const candidates = w.players.filter((p) => p.state === 'normal' && !w.enemies.some((e) => e.targetPlayer === p.id && (e.ai === 'hunt' || e.ai === 'attack' || e.ai === 'windup')))
  if (!candidates.length) {
    w.ghostT = 20
    return
  }
  // Haunt whoever deserves it most.
  let target = candidates[0]
  let worst = worstMistake(w, target)
  for (const c of candidates) {
    const k = worstMistake(w, c)
    if (k !== 'idle' && (worst === 'idle' || (c.mistakes[k] ?? 0) > (target.mistakes[worst] ?? 0))) {
      target = c
      worst = k
    }
  }
  const at = spot(w, target)
  if (!at) {
    w.ghostT = 15
    return
  }
  const pool = GHOST_LINES[worst] ?? GHOST_LINES.idle
  const line = w.rng.pick(pool)
  // Pay off the mistake she just mocked so she picks something new next time.
  if (worst !== 'idle' && worst !== 'hoard' && worst !== 'ugly') target.mistakes[worst] = 0
  const progress = Object.keys(w.flags).filter((k) => k.startsWith('ev_got_splinter')).length
  w.ghostT = w.rng.range(300, 560) - progress * 50
  w.ghost = { x: at.x, y: at.y, target: target.id, t: 0, dur: 7.5, line: line.text, fading: false }
  emit(w, { type: 'sound', name: 'static', x: at.x, y: at.y, vol: 0.5, rate: 0.8 })
  setActor(target.id)
  emit(w, { type: 'ghost', line: line.text, x: at.x, y: at.y, clip: `ghost-${line.id}` })
  setActor(null)
  stat(w, 'ghost_visits')
  void TILE
}
