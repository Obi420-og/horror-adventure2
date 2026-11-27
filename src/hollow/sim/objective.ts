// The goal of the game: the four Splinters of the Bell, the thirteenth toll,
// the siege that answers it, and the choice at the end.

import { TILE } from '../engine/grid'
import { dist } from '../engine/math'
import type { Player, World } from './types'
import { countItem, removeItem } from './inventory'
import { emit, fire, spawnEnemy, stat, unlock } from './world'

export const SPLINTERS = ['splinter_1', 'splinter_2', 'splinter_3', 'splinter_4']

export function splintersHeld(w: World): number {
  return SPLINTERS.filter((s) => w.players.some((p) => countItem(p.inv, s) > 0)).length
}

export function ringBell(w: World, p: Player): string | null {
  if (w.finale) return 'The bell is already ringing.'
  const missing = SPLINTERS.filter((s) => !w.players.some((o) => countItem(o.inv, s) > 0))
  if (missing.length) return `The bell is cracked in ${missing.length} place${missing.length > 1 ? 's' : ''}. Bring all four splinters.`
  for (const s of SPLINTERS) {
    const holder = w.players.find((o) => countItem(o.inv, s) > 0)
    if (holder) removeItem(holder.inv, s, 1)
  }
  w.finale = { active: true, t: 0, dur: 180 }
  w.flags.finale = true
  fire(w, 'toll_rung')
  emit(w, { type: 'event', name: 'The Thirteenth Toll', text: 'The bell is whole. It rings thirteen. Everything under Ashen Vale is coming up to listen. Hold the chapel.' })
  emit(w, { type: 'sound', name: 'bell-toll', x: p.x, y: p.y, vol: 1 })
  emit(w, { type: 'shake', amount: 12 })
  emit(w, { type: 'flash', color: '220,200,160', amount: 0.6 })
  stat(w, 'tolls')
  return null
}

export function updateFinale(w: World, dt: number) {
  const f = w.finale
  if (!f || !f.active) return
  const before = f.t
  f.t += dt
  const bell = w.markers.bell
  // A toll every 13 seconds; things climb out of the dark around the chapel.
  if (Math.floor(before / 13) !== Math.floor(f.t / 13)) {
    emit(w, { type: 'sound', name: 'bell-toll', x: bell.x, y: bell.y, vol: 1 })
    emit(w, { type: 'shake', amount: 6 })
  }
  if (Math.floor(before / 3.5) !== Math.floor(f.t / 3.5)) {
    const alive = w.enemies.filter((e) => e.fromWave && e.ai !== 'dead').length
    if (alive < 10 + w.players.length * 2) {
      for (let i = 0; i < 2; i++) {
        const a = w.rng.range(0, Math.PI * 2)
        const r = w.rng.range(140, 220)
        const x = bell.x + Math.cos(a) * r
        const y = bell.y + 120 + Math.sin(a) * r * 0.6
        if (w.grid.solidAt(x, y)) continue
        const kinds = f.t > 120 ? ['stalker', 'child', 'stray', 'nurse'] : f.t > 60 ? ['stalker', 'stray', 'hands'] : ['rat', 'stalker', 'stray']
        const e = spawnEnemy(w, w.rng.pick(kinds), x, y, { fromWave: true })
        e.ai = 'hunt'
        const target = w.players.reduce((best, p) => (dist(p.x, p.y, x, y) < dist(best.x, best.y, x, y) ? p : best), w.players[0])
        if (target) {
          e.targetPlayer = target.id
          e.lastKnown = { x: target.x, y: target.y }
        }
      }
    }
  }
  if (f.t >= f.dur) {
    f.active = false
    for (const e of w.enemies) if (e.fromWave && e.ai !== 'dead') {
      e.ai = 'dead'
      e.deadT = 0
      e.anim.play('death', { force: true })
    }
    fire(w, 'toll_survived')
    unlock(w, 'toll_survived')
    emit(w, { type: 'ending', id: 'choice' })
  }
}

export function chooseEnding(w: World, choice: 'seal' | 'remember'): string | null {
  if (!w.flags.ev_toll_survived) return 'Not yet.'
  w.ending = choice
  w.flags[`ending_${choice}`] = true
  unlock(w, choice === 'seal' ? 'ending_seal' : 'ending_remember')
  emit(w, { type: 'ending', id: choice })
  return null
}

/** True if the bell special is the focus target near the player. */
export function nearBell(w: World, p: Player) {
  const b = w.markers.bell
  return b && dist(p.x, p.y, b.x, b.y) < 30 && Math.floor(p.y / TILE) <= Math.floor(b.y / TILE) + 2
}
