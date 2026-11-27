// World systems: structures (turrets, traps, alarms), projectiles, hazard areas,
// the Sanity system with hallucinations, and the day/night cycle with night waves.

import { TILE, Zone } from '../engine/grid'
import { Animator } from '../engine/animation'
import { AIM_H, dist } from '../engine/math'
import { landThrowable, tickThrowable } from './throwables'
import { STRUCTURES } from '../content/structures'
import { HALLUCINATION_SPRITES } from '../content/enemies'
import { ENEMY_SPRITES } from '../content/animations'
import { WEAPONS } from '../content/weapons'
import type { Player, World } from './types'
import { damageEnemy, damagePlayer } from './combat'
import { emit, fire, hearthStructure, newId, noise, removeStructure, sanityLossMult, spawnEnemy, stat } from './world'
import { DAY_LENGTH, DUSK_START, NIGHT_START, lightAt, sanityAuraAt } from './light'
import { enterPossession } from './player'
import { DIFFICULTY } from '../content/presets'
import { collectRent, comfort, generateOffers, restockVendors } from './economy'

// ——— Hunger, warmth, bleeding, regeneration ———

export function updateSurvival(w: World, p: Player, dt: number) {
  if (p.state === 'dead') return
  const diff = DIFFICULTY[w.difficulty]
  p.calmT += dt
  // Hunger: a full belly lasts about a day and a night.
  p.hunger = Math.max(0, p.hunger - dt * 0.13 * diff.hunger)
  // Warmth: fires warm you; the dark and the night take it away.
  const zone = w.grid.zoneAt(p.x, p.y)
  let fire = false
  for (const s of w.structures) {
    const def = STRUCTURES[s.def]
    if (!s.lit || !def.light || !(def.kind === 'hearth' || def.id === 'brazier')) continue
    if (dist(s.tx * TILE + 8, s.ty * TILE + 8, p.x, p.y) < def.light * 0.75) fire = true
  }
  for (const a of w.areas) if (a.type === 'fire' && dist(a.x, a.y, p.x, p.y) < a.r * 2.5) fire = true
  let dw = 0
  if (fire) dw = 6
  else if (zone === Zone.INTERIOR || zone === Zone.CHAPEL) dw = w.clock.phase === 'night' ? -0.08 : 0.15
  else if (zone === Zone.FACILITY) dw = -0.12
  else if (w.clock.phase === 'night') dw = -0.32
  else if (w.event?.id === 'ashstorm') dw = -0.4
  else if (w.clock.phase === 'dusk') dw = -0.14
  else dw = 0.1
  if (dw < 0) dw *= diff.hunger * (w.event?.id === 'ashstorm' && zone !== Zone.INTERIOR ? 2.2 : 1)
  p.warmth = Math.max(0, Math.min(100, p.warmth + dw * dt))
  // Consequences, never instantly lethal.
  const floor = w.difficulty === 'story' ? 15 : 1
  if (p.hunger <= 0 && p.hp > floor) p.hp = Math.max(floor, p.hp - dt * 0.4)
  if (p.warmth <= 0 && p.hp > floor) p.hp = Math.max(floor, p.hp - dt * 0.5)
  if (p.bleeding > 0) {
    p.bleeding = Math.max(0, p.bleeding - dt)
    p.hp = Math.max(floor, p.hp - dt * 1.1)
    if (Math.floor(p.bleeding * 2) !== Math.floor((p.bleeding + dt) * 2)) emit(w, { type: 'blood', x: p.x + w.rng.range(-3, 3), y: p.y + 1, amount: 1 })
  }
  // Regeneration when calm and fed.
  const cap = p.maxHp * diff.regenTo
  if (p.calmT > 6 && p.hp < cap && p.hunger > 20 && p.bleeding <= 0 && p.state === 'normal') p.hp = Math.min(cap, p.hp + dt * 1.6)
}


// ——— Structures ———

export function updateStructures(w: World, dt: number) {
  const engineer = Math.max(0, ...w.players.map((p) => p.skills.eng_turret ?? 0))
  const warden = Math.max(0, ...w.players.map((p) => p.skills.warden_traps ?? 0))
  for (const s of [...w.structures]) {
    const def = STRUCTURES[s.def]
    s.cooldown = Math.max(0, s.cooldown - dt)
    s.alarmT = Math.max(0, s.alarmT - dt)
    const sx = s.tx * TILE + 8
    const sy = s.ty * TILE + 8

    if (def.kind === 'hearth' && s.lit && w.clock.phase === 'night') {
      s.hp = Math.max(1, s.hp - dt * 0.5) // The fire burns down through the night; feed it.
    }

    if (def.turret && s.ammo > 0 && s.cooldown <= 0) {
      let target = null as null | (typeof w.enemies)[number]
      let best = def.turret.range
      for (const e of w.enemies) {
        if (e.ai === 'dead' || e.ai === 'hidden' || e.ai === 'dormant') continue
        if (def.turret.spectralOnly && !e.def.spectral) continue
        const d = dist(sx, sy, e.x, e.y)
        if (d < best && w.grid.los(sx, sy, e.x, e.y)) {
          best = d
          target = e
        }
      }
      if (target) {
        s.aim = Math.atan2(target.y - sy, target.x - sx)
        s.cooldown = def.turret.cooldown
        s.ammo--
        const speed = 700
        w.projectiles.push({
          x: sx + Math.cos(s.aim) * 8,
          y: sy - 4 + Math.sin(s.aim) * 8,
          vx: Math.cos(s.aim) * speed,
          vy: Math.sin(s.aim) * speed,
          damage: def.turret.damage * (1 + 0.15 * engineer),
          type: def.turret.spectralOnly ? 'spectral' : 'ballistic',
          owner: 'turret',
          ownerId: String(s.id),
          life: def.turret.range / speed + 0.05,
          knockback: 30,
          spectralOnly: def.turret.spectralOnly,
          turretId: s.id,
        })
        emit(w, { type: 'muzzle', x: sx + Math.cos(s.aim) * 9, y: sy - 4 + Math.sin(s.aim) * 9, angle: s.aim })
        emit(w, { type: 'synth', name: def.turret.spectralOnly ? 'lantern' : 'turret', x: sx, y: sy, vol: 0.6 })
        noise(w, sx, sy, 200)
        if (s.ammo === 0) emit(w, { type: 'toast', text: `${def.name} is out of ${def.turret.ammo ? 'ammunition' : 'soul fragments'}.`, sub: 'Press E beside it to reload.' })
      }
    }

    if (def.trap && s.uses > 0 && s.cooldown <= 0) {
      for (const e of w.enemies) {
        if (e.ai === 'dead' || e.ai === 'hidden' || e.ai === 'dormant') continue
        const d = dist(sx, sy, e.x, e.y)
        if (d < (def.trap.area ? 22 : 10) + e.def.radius * 0.5) {
          damageEnemy(w, e, def.trap.damage * (1 + 0.25 * warden), def.trap.area ? 'fire' : 'edge', sx, sy, 0, 'trap', null)
          if (def.trap.immobilize && e.def.tier !== 'major') e.immobileT = def.trap.immobilize
          if (def.trap.area) w.areas.push({ x: sx, y: sy, r: 22, type: 'fire', t: 0, dur: 1.5, owner: 'trap' })
          s.uses--
          s.cooldown = def.trap.rearm
          emit(w, { type: 'synth', name: 'trap', x: sx, y: sy })
          if (!def.trap.area) break
        }
      }
      if (s.uses <= 0) {
        emit(w, { type: 'toast', text: `${def.name} is spent.`, sub: 'Build another.' })
        removeStructure(w, s)
        continue
      }
    }

    if (def.kind === 'alarm' && s.alarmT <= 0) {
      const threat = w.enemies.some((e) => e.ai !== 'dead' && e.ai !== 'hidden' && e.ai !== 'dormant' && dist(sx, sy, e.x, e.y) < 120)
      if (threat) {
        s.alarmT = 12
        emit(w, { type: 'sound', name: 'bell-hand', x: w.players[0]?.x ?? sx, y: w.players[0]?.y ?? sy, vol: 0.7 })
        emit(w, { type: 'toast', text: 'The alarm bell is ringing.', sub: 'Something is at the walls.' })
      }
    }
  }

  // Workbench + three defences completes "Fortify".
  if (!w.flags.ev_fortified && w.flags.ev_hearth_lit) {
    const hasBench = w.structures.some((s) => s.def === 'workbench')
    const defences = w.structures.filter((s) => ['wall', 'door', 'trap', 'turret', 'light', 'ward'].includes(STRUCTURES[s.def].kind)).length
    if (hasBench && defences >= 3) {
      fire(w, 'fortified')
      emit(w, { type: 'toast', text: 'Something like a home.', sub: 'Dusk is coming. Keep building — they will come for the fire.' })
    }
  }
}

// ——— Projectiles and areas ———

export function updateProjectiles(w: World, dt: number) {
  for (const pr of w.projectiles) {
    const steps = Math.max(1, Math.ceil((Math.hypot(pr.vx, pr.vy) * dt) / 6))
    for (let i = 0; i < steps && pr.life > 0; i++) {
      const sdt = dt / steps
      pr.x += pr.vx * sdt
      pr.y += pr.vy * sdt
      pr.life -= sdt
      const tx = Math.floor(pr.x / TILE)
      const ty = Math.floor((pr.y + AIM_H) / TILE)
      if (w.grid.solidTile(tx, ty) || w.grid.opaque(tx, ty)) {
        if (!pr.thrown) emit(w, { type: 'spark', x: pr.x, y: pr.y })
        pr.life = pr.thrown ? 0 : -1
        break
      }
      // Thrown stones can hit things on the way; other throwables fly over.
      if (pr.thrown && pr.thrown.weapon !== 'rock') continue
      if (pr.owner === 'player' || pr.owner === 'turret') {
        for (const e of w.enemies) {
          if (e.ai === 'dead' || e.ai === 'dormant' || (e.ai === 'hidden' && pr.owner === 'turret')) continue
          if (pr.spectralOnly && !e.def.spectral) continue
          if (dist(pr.x, pr.y + AIM_H, e.x, e.y) < e.def.radius + 4) {
            damageEnemy(w, e, pr.damage, pr.type, pr.x - pr.vx * 0.02, pr.y - pr.vy * 0.02, pr.knockback, pr.owner === 'turret' ? 'turret' : 'player', pr.owner === 'player' ? pr.ownerId : null)
            pr.life = -1
            break
          }
        }
        for (const ph of w.phantoms) {
          if (pr.owner === 'player' && dist(pr.x, pr.y + 6, ph.x, ph.y) < 8) {
            ph.life = 0
            fire(w, 'hit_hallucination')
          }
        }
      }
    }
    if (pr.life <= 0 && pr.life > -1 && pr.thrown) explode(w, pr.thrown.weapon, pr.x, pr.y + AIM_H, pr.ownerId)
  }
  w.projectiles = w.projectiles.filter((p) => p.life > 0)
}

function explode(w: World, weaponId: string, x: number, y: number, owner: string) {
  const weapon = WEAPONS[weaponId]
  if (!weapon?.area) return
  w.areas.push({ x, y, r: weapon.area.radius, type: weapon.area.type, t: 0, dur: weapon.area.duration, owner })
  if (weapon.area.type === 'noise' || weapon.area.type === 'decoy' || weapon.area.type === 'flare') {
    landThrowable(w, weapon, x, y, owner)
    return
  }
  if (weapon.area.type === 'fire') {
    emit(w, { type: 'synth', name: 'fire', x, y, vol: 0.9 })
    noise(w, x, y, 220, owner)
  } else {
    emit(w, { type: 'synth', name: 'salt', x, y, vol: 0.8 })
    for (const e of w.enemies) {
      if (e.ai === 'dead' || e.ai === 'dormant') continue
      if (dist(x, y, e.x, e.y) < weapon.area.radius + e.def.radius) {
        damageEnemy(w, e, weapon.damage, 'salt', x, y, weapon.knockback, 'area', owner)
        if (e.def.spectral && (e.ai as string) !== 'dead') {
          e.ai = 'retreat'
          e.aiT = 4
        }
      }
    }
    w.phantoms = w.phantoms.filter((ph) => dist(ph.x, ph.y, x, y) > weapon.area!.radius * 2)
  }
}

export function updateAreas(w: World, dt: number) {
  for (const a of w.areas) {
    const before = Math.floor(a.t * 4)
    a.t += dt
    if (a.type === 'decoy' || a.type === 'flare') tickThrowable(w, a, before)
    if (a.type === 'fire' && Math.floor(a.t * 4) !== before) {
      for (const e of w.enemies) {
        if (e.ai === 'dead' || e.ai === 'dormant') continue
        if (dist(a.x, a.y, e.x, e.y) < a.r + e.def.radius * 0.5) {
          damageEnemy(w, e, 5, 'fire', a.x, a.y, 0, a.owner === 'trap' ? 'trap' : 'area', a.owner === 'trap' ? null : a.owner)
          e.burnT = 1
        }
      }
      for (const p of w.players) if (dist(a.x, a.y, p.x, p.y) < a.r * 0.8) damagePlayer(w, p, 3, a.x, a.y, { sanity: 0, unblockable: true })
    }
  }
  w.areas = w.areas.filter((a) => a.t < a.dur)
}

// ——— Sanity and hallucinations ———

const hallucinationTimer = new Map<string, number>()

export function sanityTier(s: number): 'stable' | 'uneasy' | 'disturbed' | 'delirium' | 'possessed' {
  if (s <= 0) return 'possessed'
  if (s < 20) return 'delirium'
  if (s < 40) return 'disturbed'
  if (s < 70) return 'uneasy'
  return 'stable'
}

export function updateSanity(w: World, p: Player, dt: number) {
  if (p.state === 'dead' || p.state === 'possessed') return
  if (w.finale?.active) p.sanity = Math.max(0, p.sanity - dt * 0.15)
  const zone = w.grid.zoneAt(p.x, p.y)
  const light = Math.max(lightAt(w, p.x, p.y), p.flashlight.on ? 0.45 : 0)
  let drain = 0
  if (light < 0.28) drain += (zone === Zone.FACILITY || zone === Zone.CHAPEL ? 0.75 : 0.5) * (1 - light / 0.28)
  if (w.clock.phase === 'night' && zone !== Zone.FACILITY && light < 0.4) drain += 0.2
  const hearth = hearthStructure(w)
  if (hearth && !hearth.lit && w.flags.ev_hearth_lit && zone === Zone.SETTLEMENT) drain += 0.35

  for (const e of w.enemies) {
    if (e.ai === 'dead' || e.ai === 'hidden' || e.ai === 'dormant') continue
    const d = dist(e.x, e.y, p.x, p.y)
    if (e.def.sanityAura > 0 && d < e.def.auraRadius) drain += e.def.sanityAura * (1 - d / e.def.auraRadius)
    if (e.targetPlayer === p.id && (e.ai === 'hunt' || e.ai === 'windup' || e.ai === 'attack')) drain += 0.12
    // First sight of each kind of entity.
    if (!p.seen.includes(e.def.id) && d < 170 && w.grid.los(p.x, p.y, e.x, e.y) && (lightAt(w, e.x, e.y) > 0.2 || (p.flashlight.on && d < 120))) {
      p.seen.push(e.def.id)
      w.flags[`seen_${e.def.id}`] = true
      p.sanity = Math.max(0, p.sanity - e.def.sanityOnSight * sanityLossMult(p))
      if (e.def.tier !== 'minor') emit(w, { type: 'sound', name: 'stinger', x: e.x, y: e.y, vol: 0.7 })
      if (!w.bestiary.includes(e.def.id)) {
        w.bestiary.push(e.def.id)
        emit(w, { type: 'bestiary', id: e.def.id })
        emit(w, { type: 'vocal', voice: e.def.id, mood: 'alert', x: e.x, y: e.y })
      } else emit(w, { type: 'toast', text: e.def.name, sub: e.def.counter })
    }
  }
  drain *= sanityLossMult(p) * DIFFICULTY[w.difficulty].sanity
  const inBase = dist(p.x, p.y, w.hearth.x, w.hearth.y) < 200
  const aura = (sanityAuraAt(w, p.x, p.y) + (inBase ? comfort(w) / 60 : 0)) * (1 + 0.25 * (p.skills.medic_calm ?? 0))
  const net = drain - aura - (zone === Zone.SETTLEMENT && w.clock.phase === 'day' ? 0.25 : 0)
  p.sanity = Math.max(0, Math.min(100, p.sanity - net * dt))

  if (w.clock.phase === 'night' && p.sanity < 10) w.flags.night_low_sanity = true

  if (p.sanity <= 0) {
    enterPossession(w, p)
    return
  }

  // Hallucinations grow with the tier. Resonance and the Choir's passive hold them back.
  const tier = sanityTier(p.sanity)
  if (tier === 'stable' || p.resonanceT > 0) return
  let t = hallucinationTimer.get(p.id) ?? 8
  t -= dt * (p.souls.includes('choir') ? 0.5 : 1)
  if (t <= 0) {
    const a = w.rng.range(0, Math.PI * 2)
    const r = w.rng.range(80, 150)
    const hx = p.x + Math.cos(a) * r
    const hy = p.y + Math.sin(a) * r
    if (tier === 'uneasy') {
      // Whispers and footsteps that are not there.
      if (w.rng.chance(0.5)) emit(w, { type: 'sound', name: 'whisper', x: hx, y: hy, vol: 0.35, hallucination: true })
      else for (let i = 0; i < 3; i++) emit(w, { type: 'synth', name: 'step', x: p.x - Math.cos(p.facing) * 40, y: p.y - Math.sin(p.facing) * 40, vol: 0.25, material: 'wood' })
      t = w.rng.range(12, 24)
    } else {
      if (!w.grid.solidAt(hx, hy)) {
        const sprite = w.rng.pick(HALLUCINATION_SPRITES)
        const ph = { id: newId(w), sprite, x: hx, y: hy, facing: 0, life: tier === 'delirium' ? 5 : 7, anim: new Animator(ENEMY_SPRITES[sprite].anims, 'move'), speed: tier === 'delirium' && w.rng.chance(0.4) ? 150 : 45 }
        w.phantoms.push(ph)
        if (ph.speed > 100) emit(w, { type: 'sound', name: 'stinger', x: hx, y: hy, vol: 0.5, hallucination: true })
      }
      if (w.rng.chance(0.5)) emit(w, { type: 'sound', name: 'static', x: hx, y: hy, vol: 0.3, hallucination: true })
      t = tier === 'delirium' ? w.rng.range(5, 11) : w.rng.range(10, 20)
    }
  }
  hallucinationTimer.set(p.id, t)
}

export function updatePhantoms(w: World, dt: number) {
  for (const ph of w.phantoms) {
    ph.anim.update(dt)
    ph.life -= dt
    const p = w.players.reduce((best, o) => (dist(o.x, o.y, ph.x, ph.y) < dist(best.x, best.y, ph.x, ph.y) ? o : best), w.players[0])
    if (!p) continue
    const a = Math.atan2(p.y - ph.y, p.x - ph.x)
    ph.facing = a
    if (ph.still) {
      const d = dist(ph.x, ph.y, p.x, p.y)
      const lit = p.flashlight.on && Math.abs(Math.atan2(Math.sin(a + Math.PI - p.facing), Math.cos(a + Math.PI - p.facing))) < 0.35 && d < 180
      if (d < 70 || lit) ph.life = Math.min(ph.life, lit ? 0.25 : 0.05)
      continue
    }
    ph.x += Math.cos(a) * ph.speed * dt
    ph.y += Math.sin(a) * ph.speed * dt
    if (dist(ph.x, ph.y, p.x, p.y) < 20) {
      ph.life = 0
      emit(w, { type: 'sound', name: 'scare', x: p.x, y: p.y, vol: 0.35, rate: 1.3, hallucination: true })
      emit(w, { type: 'flash', color: '30,0,10', amount: 0.3 })
    }
    // Holding the torch on a phantom dissolves it.
    if (p.flashlight.on && dist(ph.x, ph.y, p.x, p.y) < 110) {
      const diff = Math.abs(Math.atan2(Math.sin(a + Math.PI - p.facing), Math.cos(a + Math.PI - p.facing)))
      if (diff < 0.3) ph.life -= dt * 3
    }
  }
  w.phantoms = w.phantoms.filter((ph) => ph.life > 0)
}

// ——— Day, dusk, night ———

export function updateClock(w: World, dt: number) {
  if (!w.clock.running) return
  const c = w.clock
  const before = c.phase
  c.t += dt
  if (c.t >= DAY_LENGTH) {
    dawn(w)
    return
  }
  c.phase = c.t >= NIGHT_START ? 'night' : c.t >= DUSK_START ? 'dusk' : 'day'
  if (before !== c.phase) {
    if (c.phase === 'dusk') {
      emit(w, { type: 'toast', text: 'Dusk', sub: 'The ash begins to fall. They will come for the fire.' })
      emit(w, { type: 'sound', name: 'bell-hand', x: w.hearth.x, y: w.hearth.y, vol: 0.5 })
    }
    if (c.phase === 'night') {
      const size = Math.max(3, Math.round((3 + c.day * 2) * DIFFICULTY[w.difficulty].wave))
      w.wave = { active: true, toSpawn: size, spawnT: 2, size }
      w.flags.night_low_sanity = false
      emit(w, { type: 'toast', text: `Night ${c.day}`, sub: 'Hold the Hearth until the grey hours.' })
      emit(w, { type: 'sound', name: 'bell-toll', x: w.hearth.x, y: w.hearth.y - 400, vol: 0.9 })
    }
  }
  if (w.wave.active && w.wave.toSpawn > 0) {
    w.wave.spawnT -= dt
    if (w.wave.spawnT <= 0) {
      w.wave.spawnT = Math.max(0.8, 3.2 - c.day * 0.3)
      const spots = w.waveSpawns.filter((s) => w.players.every((p) => dist(p.x, p.y, s.x, s.y) > 150))
      const spot = spots.length ? w.rng.pick(spots) : w.rng.pick(w.waveSpawns)
      const pool = ['rat', 'rat', 'stalker', ...(c.day >= 2 ? ['stray', 'stalker'] : []), ...(c.day >= 3 ? ['child', 'hands', 'stalker'] : [])]
      const kind = w.rng.pick(pool)
      const n = kind === 'rat' ? 3 : 1
      for (let i = 0; i < n; i++) {
        const e = spawnEnemy(w, kind, spot.x + w.rng.range(-10, 10), spot.y + w.rng.range(-10, 10), { fromWave: true })
        if (w.event?.id === 'bloodmoon') e.hp *= 1.5
        e.ai = 'hunt'
        e.targetStructure = hearthStructure(w)?.lit ? w.hearth.id : null
      }
      w.wave.toSpawn--
    }
  }
}

function dawn(w: World) {
  const c = w.clock
  c.t = 0
  c.day++
  c.phase = 'day'
  w.wave.active = false
  // The ash things dissolve in the grey light.
  for (const e of w.enemies) {
    if (e.fromWave && e.ai !== 'dead') {
      e.ai = 'dead'
      e.deadT = 0
      e.anim.play('death', { force: true })
      emit(w, { type: 'spark', x: e.x, y: e.y })
    }
  }
  stat(w, 'nights')
  if (w.flags.night_low_sanity) fire(w, 'night_low_sanity')
  fire(w, 'night_survived')
  emit(w, { type: 'toast', text: `Day ${c.day} — the grey hours`, sub: 'They are gone, for now. Rebuild. Explore. Prepare.' })
  // Wanderers return; resources regrow a little.
  for (const s of w.wildSpawns) {
    const near = w.enemies.some((e) => e.ai !== 'dead' && e.def.id === s.kind && dist(e.x, e.y, s.x, s.y) < 120)
    if (!near && w.players.every((p) => dist(p.x, p.y, s.x, s.y) > 220)) spawnEnemy(w, s.kind, s.x, s.y)
  }
  for (const n of w.nodes) n.left = Math.min(n.max, n.left + 2)
  collectRent(w)
  restockVendors(w)
  generateOffers(w)
  emit(w, { type: 'toast', text: 'New requests on the notice board.' })
}
