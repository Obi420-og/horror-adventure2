// Horror direction: scripted scares, inner monologue, the Witness's voice,
// radio transmissions, and ambient events (slamming doors, lights dying,
// figures that are there until you look).

import { Animator } from '../engine/animation'
import { TILE, Zone } from '../engine/grid'
import { dist } from '../engine/math'
import { ENEMY_SPRITES } from '../content/animations'
import { MONOLOGUE, RADIOS, SCARES, WITNESS } from '../content/story'
import { PRESETS } from '../content/presets'
import type { Player, Special, World } from './types'
import { emit, newId, spawnEnemy, stat } from './world'
import { lightAt } from './light'
import { sanityTier } from './systems'

const cooldowns = new Map<string, number>()

/** Say a line in the survivor's head. `once` lines are said once per campaign. */
export function monologue(w: World, p: Player, key: string, opts: { once?: boolean; cooldown?: number } = {}) {
  const flag = `mono_${key}`
  if (opts.once !== false && w.flags[flag] && !opts.cooldown) return
  const until = cooldowns.get(key) ?? 0
  if (opts.cooldown && w.time < until) return
  const lines = MONOLOGUE[key]
  if (!lines) return
  let text = lines[Math.floor(w.rng.next() * lines.length)]
  if (text === '{wake}') text = PRESETS.find((pr) => pr.id === p.appearance.preset)?.wake ?? 'Where am I?'
  w.flags[flag] = true
  if (opts.cooldown) cooldowns.set(key, w.time + opts.cooldown)
  emit(w, { type: 'caption', text, who: 'self', dur: 4.5 })
}

export function playRadio(w: World, s: Special) {
  const r = RADIOS[s.data]
  emit(w, { type: 'sound', name: 'static', x: s.x, y: s.y, vol: 0.8 })
  if (!r || s.done) {
    emit(w, { type: 'caption', text: '…only static now.', who: 'radio', dur: 2.5 })
    return
  }
  s.done = true
  for (const line of r.lines) emit(w, { type: 'caption', text: line, who: 'radio', dur: 4.2 })
}

export function updateHorror(w: World, p: Player, dt: number) {
  if (p.state === 'dead') return
  const tx = p.x / TILE
  const ty = p.y / TILE

  // ——— Jumpscare pacing: a global and a per-player cooldown, so scares stay rare. ———
  if (p === w.players[0]) w.horror.scareCd = Math.max(0, (w.horror.scareCd ?? 60) - dt)
  const canScare = (w.horror.scareCd ?? 0) <= 0 && (p.scareCd ?? 0) <= 0
  tensionScare(w, p, dt, canScare)

  // ——— Scripted scares (deferred, not skipped, while on cooldown) ———
  for (const sc of SCARES) {
    const flag = `scare_${sc.id}`
    if (w.flags[flag]) continue
    if (sc.after && !w.flags[sc.after]) continue
    if (Math.hypot(tx - sc.tx, ty - sc.ty) > sc.r) continue
    if (!((w.horror.scareCd ?? 0) <= 0 && (p.scareCd ?? 0) <= 0)) continue
    w.flags[flag] = true
    w.horror.scareCd = 75
    p.scareCd = 150
    emit(w, { type: 'jumpscare', image: sc.image, sound: sc.sound })
    emit(w, { type: 'scream', intensity: 1 })
    emit(w, { type: 'shake', amount: 8 })
    p.sanity = Math.max(0, p.sanity - 4)
    if (sc.caption) emit(w, { type: 'caption', text: sc.caption, who: 'witness', dur: 3 })
    if (sc.spawn) {
      const x = (sc.tx + sc.spawn.dx) * TILE + 8
      const y = (sc.ty + sc.spawn.dy) * TILE + 8
      if (!w.grid.solidAt(x, y)) {
        const e = spawnEnemy(w, sc.spawn.kind, x, y)
        e.ai = 'hunt'
        e.targetPlayer = p.id
        e.lastKnown = { x: p.x, y: p.y }
      }
    }
  }

  // ——— Monologue triggers ———
  const zone = w.grid.zoneAt(p.x, p.y)
  if (w.time > 1.5) monologue(w, p, 'wake')
  if (zone === Zone.FACILITY && !p.flashlight.has && w.time > 25) monologue(w, p, 'dark')
  if (p.flashlight.has) monologue(w, p, 'torch')
  if (w.flags.power) monologue(w, p, 'power')
  if (w.flags.ev_surface) monologue(w, p, 'surface')
  if (w.flags.ev_hearth_lit) monologue(w, p, 'hearth')
  if (zone === Zone.CHAPEL) monologue(w, p, 'chapel')
  if (w.flags.boss_dead) monologue(w, p, 'boss_dead')
  if (Math.hypot(tx - 30, ty - 70) < 4) monologue(w, p, 'ward_b')
  for (const c of w.containers) {
    if (c.kind === 'corpse' && dist(c.x, c.y, p.x, p.y) < 40) {
      monologue(w, p, 'first_body')
      break
    }
  }
  if (p.hunger < 5) monologue(w, p, 'starving', { cooldown: 60 })
  else if (p.hunger < 25) monologue(w, p, 'hungry', { cooldown: 120 })
  if (p.warmth < 8) monologue(w, p, 'freezing', { cooldown: 60 })
  else if (p.warmth < 30) monologue(w, p, 'cold', { cooldown: 120 })
  if (p.bleeding > 0) monologue(w, p, 'bleeding', { cooldown: 40 })
  const tier = sanityTier(p.sanity)
  if (tier === 'uneasy' || tier === 'disturbed' || tier === 'delirium') monologue(w, p, tier, { cooldown: 90 })
  const phaseKey = `${w.clock.day}_${w.clock.phase}`
  if (w.clock.running && !w.flags[`phase_${phaseKey}`]) {
    w.flags[`phase_${phaseKey}`] = true
    const key = w.clock.phase === 'dusk' ? 'dusk' : w.clock.phase === 'night' ? 'night' : w.clock.day > 1 ? 'dawn' : ''
    if (key) monologue(w, p, key, { cooldown: 1 })
  }

  // ——— The Witness ———
  if (p.sanity < 45 && w.rng.chance(dt / 50)) {
    emit(w, { type: 'caption', text: WITNESS[Math.floor(w.rng.next() * WITNESS.length)], who: 'witness', dur: 3.5 })
    emit(w, { type: 'sound', name: 'whisper', x: p.x + w.rng.range(-60, 60), y: p.y + w.rng.range(-60, 60), vol: 0.5, hallucination: true })
  }

  // ——— Lights dying ———
  if (w.horror.lightsOutT > 0) {
    w.horror.lightsOutT -= dt
    if (w.horror.lightsOutT <= 0) emit(w, { type: 'lights', on: true })
  }

  // ——— Ambient events ———
  w.horror.t -= dt * (p.sanity < 40 ? 1.6 : 1)
  if (w.horror.t > 0) return
  w.horror.t = w.rng.range(35, 80)
  const roll = w.rng.next()
  if (roll < 0.22) {
    // A door slams somewhere close.
    const door = w.doors.filter((d) => d.open && !d.lock && dist(d.tx * TILE + 8, d.ty * TILE + 8, p.x, p.y) < 220 && dist(d.tx * TILE + 8, d.ty * TILE + 8, p.x, p.y) > 40)[0]
    if (door) {
      const occupied = [...w.players, ...w.enemies.filter((e) => e.ai !== 'dead')].some((o) => Math.floor(o.x / TILE) === door.tx && Math.floor(o.y / TILE) === door.ty)
      if (!occupied) {
        door.open = false
        const i = w.grid.idx(door.tx, door.ty)
        w.grid.dyn[i]++
        w.grid.dynOpaque[i]++
        emit(w, { type: 'sound', name: 'door', x: door.tx * TILE, y: door.ty * TILE, vol: 1, rate: 0.7 })
        emit(w, { type: 'shake', amount: 3 })
        return
      }
    }
    emit(w, { type: 'synth', name: 'step', x: p.x - Math.cos(p.facing) * 30, y: p.y - Math.sin(p.facing) * 30, vol: 0.5, material: 'wood' })
  } else if (roll < 0.42 && zone === Zone.FACILITY && w.flags.power) {
    w.horror.lightsOutT = w.rng.range(3, 6)
    emit(w, { type: 'lights', on: false })
    emit(w, { type: 'sound', name: 'static', x: p.x, y: p.y, vol: 0.6, rate: 0.6 })
  } else if (roll < 0.7) {
    // A figure, standing very still, at the edge of what you can see.
    const a = p.facing + w.rng.range(-0.6, 0.6)
    const r = w.rng.range(120, 170)
    const x = p.x + Math.cos(a) * r
    const y = p.y + Math.sin(a) * r
    if (!w.grid.solidAt(x, y) && w.grid.los(p.x, p.y, x, y)) {
      const sprite = w.rng.pick(['nurse', 'stalker', 'child'])
      w.phantoms.push({ id: newId(w), sprite, x, y, facing: Math.atan2(p.y - y, p.x - x), life: 14, anim: new Animator(ENEMY_SPRITES[sprite].anims, 'idle'), speed: 0, still: true })
    }
  } else if (roll < 0.85) {
    emit(w, { type: 'sound', name: 'scare', x: p.x + w.rng.range(-300, 300), y: p.y + w.rng.range(-300, 300), vol: 0.35, rate: 0.55 })
  } else {
    // Fresh blood where there was none.
    const a = w.rng.range(0, Math.PI * 2)
    emit(w, { type: 'blood', x: p.x + Math.cos(a) * 70, y: p.y + Math.sin(a) * 70, amount: 14 })
    emit(w, { type: 'synth', name: 'breath', x: p.x, y: p.y, vol: 0.5 })
  }
}

// ——— Tension-driven jumpscares ———
// Tension builds in the dark, at low sanity, alone, and with something unseen
// nearby; it bleeds off in light and company. A scare can only fire when both
// cooldowns are clear, and then only with a probability that grows with tension,
// so they arrive when you have earned them rather than on a timer.
const SCARE_POOL: Record<string, string> = {
  child: 'assets/hollow/scare-child.jpg',
  nurse: 'assets/hollow/scare-nurse.jpg',
  stray: 'assets/hollow/scare-stray.jpg',
  stalker: 'assets/hollow/scare-stalker.jpg',
  bellman: 'assets/hollow/scare-bellman.jpg',
}

function tensionScare(w: World, p: Player, dt: number, canScare: boolean) {
  if (p.state !== 'normal' && p.state !== 'hidden') return
  const dark = lightAt(w, p.x, p.y) < 0.25 && !p.flashlight.on ? 1 : lightAt(w, p.x, p.y) < 0.25 ? 0.5 : 0
  const lonely = w.players.every((o) => o === p || dist(o.x, o.y, p.x, p.y) > 160) ? 1 : 0
  const lurking = w.enemies.some((e) => e.ai !== 'dead' && e.ai !== 'dormant' && dist(e.x, e.y, p.x, p.y) < 200 && !w.grid.los(p.x, p.y - 4, e.x, e.y - 4)) ? 1 : 0
  const fighting = w.enemies.some((e) => (e.ai === 'hunt' || e.ai === 'windup' || e.ai === 'attack') && e.targetPlayer === p.id && dist(e.x, e.y, p.x, p.y) < 120)
  const gain = (dark * 0.6 + lonely * 0.3 + lurking * 0.8 + (p.sanity < 40 ? 0.5 : 0) + (w.clock.phase === 'night' ? 0.3 : 0)) * dt
  const bleed = (dark ? 0 : 0.5) * dt + (fighting ? 1.5 * dt : 0)
  const key = `tension_${p.id}`
  const t = Math.max(0, Math.min(100, (w.stats[key] ?? 0) + gain - bleed))
  w.stats[key] = t
  if (p === w.players[0]) w.horror.tension = t
  if (!canScare || fighting || t < 40) return
  // ~1 chance in 3 per minute at full tension, nothing at 40.
  const perSec = ((t - 40) / 60) * 0.006
  if (!w.rng.chance(perSec * dt * 60)) return
  const met = p.seen.filter((id) => SCARE_POOL[id])
  const pick = met.length ? w.rng.pick(met) : 'child'
  w.horror.scareCd = 120
  p.scareCd = 240
  w.stats[key] = 10
  emit(w, { type: 'jumpscare', image: SCARE_POOL[pick], sound: 'scare' })
  emit(w, { type: 'scream', intensity: 0.8 + (t / 100) * 0.4 })
  emit(w, { type: 'shake', amount: 9 })
  p.sanity = Math.max(0, p.sanity - 3)
  stat(w, 'jumpscares')
}
