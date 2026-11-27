// The event director: every few minutes something happens in the Vale, and
// what can happen grows with story progress — traders, survivors to rescue,
// supply wrecks, blood moons, fog, ash storms, the Census, hordes, bounties.

import { Animator } from '../engine/animation'
import { TILE } from '../engine/grid'
import { dist } from '../engine/math'
import { WORLD_EVENTS, type EventDef } from '../content/economy'
import { ENEMY_SPRITES } from '../content/animations'
import type { World } from './types'
import { makeStack } from './inventory'
import { emit, newId, spawnEnemy } from './world'
import { restockVendors } from './economy'
import { spawnSurvivor } from './npc'
import { lightAt } from './light'

export function storyProgress(w: World): number {
  return [1, 2, 3, 4].filter((i) => w.flags[`ev_got_splinter_${i}`]).length + Math.floor((w.clock.day - 1) / 2)
}

/** A random open spot on the surface far enough from every player. */
function wildSpot(w: World, minD = 220, maxD = 700): { x: number; y: number } | null {
  for (let i = 0; i < 60; i++) {
    const tx = w.rng.int(30, 125)
    const ty = w.rng.int(6, 104)
    if (tx < 56 && ty > 46) continue // the facility rock
    const x = tx * TILE + 8
    const y = ty * TILE + 8
    if (w.grid.solid(tx, ty) || w.grid.solid(tx + 1, ty) || w.grid.solid(tx, ty + 1)) continue
    const dmin = Math.min(...w.players.map((p) => dist(p.x, p.y, x, y)))
    if (dmin > minD && dmin < maxD) return { x, y }
  }
  return null
}

function start(w: World, def: EventDef) {
  w.event = { id: def.id, name: def.name, t: 0, dur: def.duration }
  emit(w, { type: 'event', name: def.name, text: def.text })
  emit(w, { type: 'sound', name: def.id === 'horde' || def.id === 'census' ? 'bell-toll' : 'stinger', x: w.players[0]?.x ?? 0, y: (w.players[0]?.y ?? 0) - 300, vol: 0.7 })
  switch (def.id) {
    case 'trader':
      restockVendors(w)
      break
    case 'survivor': {
      const s = wildSpot(w)
      if (!s) break
      const n = spawnSurvivor(w, s.x, s.y)
      w.event.data = n.id
      w.event.x = s.x
      w.event.y = s.y
      w.markers.event = s
      for (let i = 0; i < 2; i++) spawnEnemy(w, w.rng.pick(['rat', 'stray', 'hands']), s.x + w.rng.range(-50, 50), s.y + w.rng.range(-50, 50))
      break
    }
    case 'supply': {
      const s = wildSpot(w)
      if (!s) break
      const loot = [makeStack('ammo_pistol', w.rng.int(16, 30)), makeStack('medkit', 1), makeStack('gunpowder', w.rng.int(3, 6)), makeStack('scrip', w.rng.int(40, 80)), makeStack(w.rng.pick(['w_shotgun', 'w_revolver', 'w_machete', 'adrenaline']))]
      w.containers.push({ id: newId(w), kind: 'crate', x: s.x, y: s.y, items: loot, searched: false })
      w.decor.push({ x: s.x - 22, y: s.y - 4, kind: 'truck', flip: w.rng.chance(0.5) })
      w.markers.event = s
      w.event.x = s.x
      w.event.y = s.y
      for (let i = 0; i < 2; i++) spawnEnemy(w, 'stalker', s.x + w.rng.range(-60, 60), s.y + w.rng.range(-60, 60))
      break
    }
    case 'horde': {
      for (let i = 0; i < 6; i++) {
        const spot = w.rng.pick(w.waveSpawns)
        const e = spawnEnemy(w, w.rng.pick(['stalker', 'stalker', 'rat', 'stray']), spot.x + w.rng.range(-12, 12), spot.y + w.rng.range(-12, 12), { fromWave: true })
        e.ai = 'hunt'
        e.targetStructure = w.hearth.id
      }
      break
    }
    case 'bounty': {
      const s = wildSpot(w, 300, 900)
      if (!s) break
      const e = spawnEnemy(w, w.rng.pick(['stalker', 'stray']), s.x, s.y, { elite: true, bounty: 90 + storyProgress(w) * 30 })
      e.hp *= 3.2
      w.event.data = e.id
      w.markers.event = s
      break
    }
    case 'echo': {
      const p = w.players[0]
      if (!p) break
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2
        const x = p.x + Math.cos(a) * w.rng.range(90, 170)
        const y = p.y + Math.sin(a) * w.rng.range(90, 170)
        if (w.grid.solidAt(x, y)) continue
        const sprite = w.rng.pick(['child', 'nurse', 'stalker'])
        w.phantoms.push({ id: newId(w), sprite, x, y, facing: 0, life: def.duration, anim: new Animator(ENEMY_SPRITES[sprite].anims, 'move'), speed: 0, still: true })
      }
      break
    }
  }
}

function end(w: World) {
  const ev = w.event
  if (!ev) return
  if (ev.id === 'trader') {
    w.event = null
    restockVendors(w)
  }
  if (ev.id === 'survivor' && ev.data !== undefined) {
    const n = w.npcs.find((o) => o.id === ev.data)
    if (n && n.state === 'waiting') {
      w.npcs = w.npcs.filter((o) => o !== n)
      emit(w, { type: 'toast', text: 'The voice has stopped calling.' })
    }
  }
  delete w.markers.event
  w.event = null
}

export function updateEvents(w: World, dt: number) {
  if (!w.flags.ev_hearth_lit || w.finale?.active) return
  const ev = w.event
  if (ev) {
    ev.t += dt
    // Ongoing effects.
    if (ev.id === 'census') {
      for (const p of w.players) {
        if (p.state === 'hidden' || p.state === 'dead') continue
        if (lightAt(w, p.x, p.y) > 0.55) continue
        p.sanity = Math.max(0, p.sanity - dt * 2.4 * (1 - 0.3 * (p.skills.occult_census ?? 0)))
      }
    }
    if (ev.id === 'bounty' && ev.data !== undefined) {
      const e = w.enemies.find((o) => o.id === ev.data)
      if (!e || e.ai === 'dead') ev.t = ev.dur
      else w.markers.event = { x: e.x, y: e.y }
    }
    if (ev.id === 'survivor' && ev.data !== undefined) {
      const n = w.npcs.find((o) => o.id === ev.data)
      if (n && n.state !== 'waiting') {
        // Once you have them, the event becomes the walk home.
        w.markers.event = { x: w.hearth.x, y: w.hearth.y }
        if (n.recruited) ev.t = ev.dur
      }
    }
    if (ev.t >= ev.dur) end(w)
    return
  }
  w.eventT -= dt
  if (w.eventT > 0) return
  const progress = storyProgress(w)
  const night = w.clock.phase === 'night'
  const pool = WORLD_EVENTS.filter((d) => d.minProgress <= progress && (d.when === 'any' || (d.when === 'night') === night))
  const total = pool.reduce((n, d) => n + d.weight, 0)
  let r = w.rng.next() * total
  for (const d of pool) {
    r -= d.weight
    if (r <= 0) {
      start(w, d)
      break
    }
  }
  w.eventT = w.rng.range(150, 260) / (1 + progress * 0.12)
}
