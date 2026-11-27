// Throwables framework. Every thrown item is a WeaponDef with an `area`; this
// module gives the non-damaging ones their behaviour:
//   noise  — a stone clatters where it lands; monsters go to look (not at you).
//   decoy  — a clockwork rattle that keeps chiming; monsters investigate it.
//   flare  — burns red light; most monsters will not walk into it, spectres burn.
// Fire and salt keep their existing handling in systems.ts.

import { dist } from '../engine/math'
import type { WeaponDef } from '../content/weapons'
import type { Area, World } from './types'
import { damageEnemy } from './combat'
import { emit, noise, stat } from './world'

/** Called once when a throwable lands. */
export function landThrowable(w: World, weapon: WeaponDef, x: number, y: number, owner: string) {
  const type = weapon.area?.type
  if (type === 'noise') {
    emit(w, { type: 'synth', name: 'stone', x, y, vol: 0.9 })
    emit(w, { type: 'chips', x, y: y - 2, color: '#8a877d', n: 4 })
    // A distraction is a noise from nobody: monsters go to the spot, not to the thrower.
    noise(w, x, y, 300, null)
    for (const e of w.enemies) {
      if (e.ai === 'dead' || e.ai === 'dormant') continue
      if (dist(x, y, e.x, e.y) < e.def.radius + 8) damageEnemy(w, e, weapon.damage, 'blunt', x - 4, y, weapon.knockback, 'player', owner)
    }
    stat(w, 'thrown_rocks')
  } else if (type === 'decoy') {
    emit(w, { type: 'synth', name: 'chime', x, y, vol: 1 })
    noise(w, x, y, 340, null)
    stat(w, 'decoys')
  } else if (type === 'flare') {
    emit(w, { type: 'synth', name: 'flare', x, y, vol: 1 })
    emit(w, { type: 'flash', color: '220,60,40', amount: 0.12 })
    noise(w, x, y, 120, null)
    stat(w, 'flares')
  }
}

/** Per-tick behaviour for lingering throwables. `before` is the previous quarter-second. */
export function tickThrowable(w: World, a: Area, before: number) {
  const q = Math.floor(a.t * 4)
  if (q === before) return
  if (a.type === 'decoy') {
    // Chime twice a second until it winds down.
    if (q % 2 === 0) {
      emit(w, { type: 'synth', name: 'chime', x: a.x, y: a.y, vol: 0.7 })
      noise(w, a.x, a.y, 320 * (1 - a.t / a.dur) + 80, null)
    }
  } else if (a.type === 'flare') {
    if (q % 4 === 0) emit(w, { type: 'synth', name: 'flare', x: a.x, y: a.y, vol: 0.35 })
    const fade = 1 - a.t / a.dur
    for (const e of w.enemies) {
      if (e.ai === 'dead' || e.ai === 'dormant' || e.ai === 'hidden' || e.def.special || e.def.tier === 'cosmic') continue
      const d = dist(a.x, a.y, e.x, e.y)
      if (d > a.r * (0.6 + 0.4 * fade)) continue
      // Light-shy things back off; spectral things burn in it.
      if (e.def.spectral) damageEnemy(w, e, 3, 'fire', a.x, a.y, 30, 'light', null)
      if ((e.ai as string) !== 'dead' && (e.def.lightAverse || e.def.spectral || w.rng.chance(0.5))) {
        e.ai = 'retreat'
        e.aiT = Math.max(e.aiT, 1.2)
      }
    }
  }
}

/** Extra light from burning flares (used by lightAt). */
export function flareLightAt(w: World, x: number, y: number): number {
  let l = 0
  for (const a of w.areas) {
    if (a.type !== 'flare') continue
    const d = Math.hypot(a.x - x, a.y - y)
    const r = a.r * 1.4 * (1 - (a.t / a.dur) * 0.4)
    if (d < r) l += (1 - d / r) * 0.8
  }
  return l
}
