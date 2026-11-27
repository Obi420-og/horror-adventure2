// Light as gameplay: how lit a point is decides sanity drain and how easily you are seen.

import { TILE, Zone } from '../engine/grid'
import { HEARTH_LEVELS, STRUCTURES } from '../content/structures'
import type { World } from './types'
import { flareLightAt } from './throwables'

/** Ambient light by zone and time of day, 0 (black) to 1 (grey daylight). */
export function ambientAt(w: World, x: number, y: number): number {
  const zone = w.grid.zoneAt(x, y)
  if (zone === Zone.FACILITY) return w.horror?.lightsOutT > 0 ? 0.03 : w.flags.power ? 0.24 : 0.09
  if (zone === Zone.CHAPEL) return 0.08
  if (zone === Zone.INTERIOR) return dayLight(w) * 0.35
  return dayLight(w)
}

export function dayLight(w: World): number {
  const fog = w.event?.id === 'fog' ? 0.5 : w.event?.id === 'ashstorm' ? 0.75 : 1
  return dayLightRaw(w) * fog
}

function dayLightRaw(w: World): number {
  const { phase, t } = w.clock
  if (!w.clock.running) return 0.62
  if (phase === 'day') return 0.62
  if (phase === 'dusk') return 0.62 - ((t - DUSK_START) / (NIGHT_START - DUSK_START)) * 0.5
  // Night: darkest in the middle.
  const k = (t - NIGHT_START) / (DAY_LENGTH - NIGHT_START)
  return 0.12 - Math.sin(k * Math.PI) * 0.08
}

export const DAY_LENGTH = 420
export const DUSK_START = 240
export const NIGHT_START = 285

/** Total light at a point from ambient plus lit structures (not the player's torch). */
export function lightAt(w: World, x: number, y: number): number {
  let l = ambientAt(w, x, y) + flareLightAt(w, x, y)
  for (const s of w.structures) {
    const def = STRUCTURES[s.def]
    if (!def.light || !s.lit) continue
    const radius = def.kind === 'hearth' ? HEARTH_LEVELS[w.hearthLevel]?.light ?? def.light : def.light
    const sx = s.tx * TILE + 8
    const sy = s.ty * TILE + 8
    const d = Math.hypot(sx - x, sy - y)
    if (d < radius) l += (1 - d / radius) * 0.9
  }
  return Math.min(1, l)
}

/** Sanity regeneration per second from nearby light structures. */
export function sanityAuraAt(w: World, x: number, y: number): number {
  let a = 0
  for (const s of w.structures) {
    const def = STRUCTURES[s.def]
    if (!def.sanityAura || !s.lit || !def.light) continue
    const d = Math.hypot(s.tx * TILE + 8 - x, s.ty * TILE + 8 - y)
    if (d < def.light * 0.8) a = Math.max(a, def.sanityAura)
  }
  return a
}
