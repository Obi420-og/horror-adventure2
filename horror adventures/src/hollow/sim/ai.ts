// Modular enemy AI: perception (sight, hearing, light) feeding a state machine
// (patrol → investigate → hunt → windup → attack → search), with behaviour
// flags from the enemy definition (ambush, siege, light-averse, unkillable, boss).

import { TILE, Zone } from '../engine/grid'
import { angleDiff, dist } from '../engine/math'
import { STRUCTURES } from '../content/structures'
import type { Enemy, Player, World } from './types'
import { damagePlayer } from './combat'
import { damageStructure, emit, enemyById, hearthStructure, playerById, spawnEnemy, structureAt } from './world'
import { lightAt } from './light'
import { tacticSteer } from './brain'

function alive(p: Player) {
  return p.state !== 'dead'
}

/** Can this enemy see this player right now? */
function sees(w: World, e: Enemy, p: Player): boolean {
  if (!alive(p) || e.def.fov <= 0 || e.def.sight <= 0 || p.state === 'hidden') return false
  const d = dist(e.x, e.y, p.x, p.y)
  let range = e.def.sight
  if (p.crouching) range *= 0.6
  if (w.event?.id === 'fog') range *= 0.55
  const lit = p.flashlight.on ? 1 : lightAt(w, p.x, p.y)
  range *= 0.45 + Math.min(1, lit) * 0.75
  if (d > range) return false
  if (d > 28 && Math.abs(angleDiff(e.facing, Math.atan2(p.y - e.y, p.x - e.x))) > e.def.fov / 2) return false
  return w.grid.los(e.x, e.y - 4, p.x, p.y - 4)
}

function hear(w: World, e: Enemy): { x: number; y: number; player: string | null } | null {
  let best: { x: number; y: number; player: string | null } | null = null
  let bestR = 0
  for (const n of w.noises) {
    const d = dist(e.x, e.y, n.x, n.y)
    const reach = n.radius * (e.def.hearing / 220)
    if (d < reach && n.radius > bestR) {
      bestR = n.radius
      best = { x: n.x, y: n.y, player: n.fromPlayer }
    }
  }
  return best
}

function setAnim(e: Enemy, moving: boolean) {
  const busy = ['attack', 'hurt', 'death', 'toll', 'windup', 'retreat'].includes(e.anim.anim) && !e.anim.finished
  if (busy && e.ai !== 'retreat') return
  if (e.ai === 'retreat' && e.anim.has('retreat')) {
    e.anim.play('retreat')
    return
  }
  e.anim.play(moving ? 'move' : 'idle')
}

/** Steer toward a point, pathfinding around walls. Returns true if it moved. */
function moveTo(w: World, e: Enemy, tx: number, ty: number, speed: number, dt: number): boolean {
  if (e.immobileT > 0 || e.stunT > 0) return false
  const d = dist(e.x, e.y, tx, ty)
  if (d < 3) return false
  let gx = tx
  let gy = ty
  const direct = d < 220 && w.grid.los(e.x, e.y, tx, ty) && clearLine(w, e, tx, ty)
  if (!direct) {
    e.pathT -= dt
    if (e.pathT <= 0 || e.path.length === 0) {
      e.path = w.grid.path(e.x, e.y, tx, ty, { dynCost: e.def.siege ? 5 : 14, maxNodes: 2500 }) ?? []
      e.pathT = 0.7 + w.rng.next() * 0.4
    }
    while (e.path.length && dist(e.x, e.y, e.path[0].x, e.path[0].y) < 6) e.path.shift()
    if (e.path.length) {
      gx = e.path[0].x
      gy = e.path[0].y
      // A player structure is in the way: break through it.
      const ntx = Math.floor(gx / TILE)
      const nty = Math.floor(gy / TILE)
      if (w.grid.dyn[w.grid.idx(ntx, nty)] > 0) {
        const s = structureAt(w, ntx, nty)
        if (s && dist(e.x, e.y, gx, gy) < e.def.radius + 14) {
          e.targetStructure = s.id
          beginWindup(e)
          return false
        }
        if (!s) {
          // A closed door: open it (most things here know how doors work).
          const door = w.doors.find((o) => o.tx === ntx && o.ty === nty && !o.lock)
          if (door && dist(e.x, e.y, gx, gy) < e.def.radius + 14) {
            door.open = true
            const i = w.grid.idx(ntx, nty)
            if (w.grid.dyn[i] > 0) w.grid.dyn[i]--
            if (w.grid.dynOpaque[i] > 0) w.grid.dynOpaque[i]--
            emit(w, { type: 'sound', name: 'door', x: gx, y: gy, vol: 0.5, rate: 0.7 })
          }
        }
      }
    } else if (d > 40) {
      return false
    }
  }
  const a = Math.atan2(gy - e.y, gx - e.x)
  e.facing = a
  let vx = Math.cos(a) * speed * dt
  let vy = Math.sin(a) * speed * dt
  // Separation so packs spread out.
  for (const o of w.enemies) {
    if (o === e || o.ai === 'dead' || o.ai === 'hidden') continue
    const od = dist(e.x, e.y, o.x, o.y)
    const min = e.def.radius + o.def.radius
    if (od > 0 && od < min) {
      vx += ((e.x - o.x) / od) * (min - od) * 0.5
      vy += ((e.y - o.y) / od) * (min - od) * 0.5
    }
  }
  const res = w.grid.move(e.x, e.y, e.def.radius, vx, vy)
  e.x = res.x
  e.y = res.y
  return true
}

function clearLine(w: World, e: Enemy, tx: number, ty: number): boolean {
  const steps = Math.ceil(dist(e.x, e.y, tx, ty) / 8)
  for (let i = 1; i < steps; i++) {
    const x = e.x + ((tx - e.x) * i) / steps
    const y = e.y + ((ty - e.y) * i) / steps
    if (w.grid.solidAt(x, y)) return false
  }
  return true
}

function beginWindup(e: Enemy) {
  if (e.cooldown > 0 || e.ai === 'windup' || e.ai === 'attack') return
  e.ai = 'windup'
  e.aiT = e.def.windup
  e.anim.play('windup', { force: true })
}

function hearthTarget(w: World): number | null {
  const h = hearthStructure(w)
  return h && h.lit ? h.id : null
}

export function updateEnemy(w: World, e: Enemy, dt: number) {
  const events = e.anim.update(dt)
  e.cooldown = Math.max(0, e.cooldown - dt)
  e.hitFlash = Math.max(0, e.hitFlash - dt)
  e.revealedT = Math.max(0, e.revealedT - dt)
  e.stunT = Math.max(0, e.stunT - dt)
  e.immobileT = Math.max(0, e.immobileT - dt)
  if (e.ai === 'dead') {
    e.deadT += dt
    return
  }
  if (e.ai === 'dormant') {
    const lair = e.def.lair ?? Zone.CHAPEL
    const intruder = w.players.find((p) => alive(p) && w.grid.zoneAt(p.x, p.y) === lair)
    if (intruder) {
      e.ai = 'hunt'
      e.targetPlayer = intruder.id
      e.specialT = 3
      emit(w, { type: 'music', track: 'finale' })
      emit(w, { type: 'sound', name: 'bell-toll', x: e.x, y: e.y, vol: 1 })
      emit(w, { type: 'event', name: e.def.name.toUpperCase(), text: e.def.counter })
      emit(w, { type: 'shake', amount: 6 })
    }
    return
  }
  if (e.ai === 'hidden') {
    for (const p of w.players) {
      if (!alive(p)) continue
      const d = dist(e.x, e.y, p.x, p.y)
      if (d < 30) {
        e.ai = 'hunt'
        e.targetPlayer = p.id
        e.anim.play('idle', { force: true })
        emit(w, { type: 'sound', name: 'stinger', x: e.x, y: e.y, vol: 0.5, rate: 1.3 })
      }
    }
    return
  }

  // Area burns.
  if (e.burnT > 0) e.burnT -= dt

  // Perception.
  let seen: Player | null = null
  let seenD = Infinity
  for (const p of w.players) {
    if (sees(w, e, p)) {
      const d = dist(e.x, e.y, p.x, p.y)
      if (d < seenD) {
        seenD = d
        seen = p
      }
    }
  }
  const heard = hear(w, e)

  // Spectral things will not cross a Ritual Ward.
  if (e.def.spectral) {
    for (const s of w.structures) {
      const def = STRUCTURES[s.def]
      if (!def.ward) continue
      const sx = s.tx * TILE + 8
      const sy = s.ty * TILE + 8
      const d = dist(e.x, e.y, sx, sy)
      if (d < def.ward.radius) {
        const a = Math.atan2(e.y - sy, e.x - sx)
        const res = w.grid.move(e.x, e.y, e.def.radius, Math.cos(a) * 60 * dt, Math.sin(a) * 60 * dt)
        e.x = res.x
        e.y = res.y
        if (e.def.siege || e.fromWave) e.targetStructure = s.id
      }
    }
  }

  const hunt = (p: Player) => {
    if (e.ai !== 'hunt' && e.ai !== 'windup' && e.ai !== 'attack') {
      emit(w, { type: 'synth', name: 'alert', x: e.x, y: e.y })
      if (e.def.alerts) {
        for (const o of w.enemies) {
          if (o !== e && o.def.id === e.def.id && (o.ai === 'patrol' || o.ai === 'idle') && dist(o.x, o.y, e.x, e.y) < 160) {
            o.ai = 'hunt'
            o.targetPlayer = p.id
            o.lastKnown = { x: p.x, y: p.y }
          }
        }
      }
    }
    e.ai = e.ai === 'windup' || e.ai === 'attack' ? e.ai : 'hunt'
    e.targetPlayer = p.id
    e.lastKnown = { x: p.x, y: p.y }
    e.lostT = 0
  }

  let moving = false
  switch (e.ai) {
    case 'idle':
    case 'patrol': {
      if (seen) {
        hunt(seen)
        break
      }
      if (heard) {
        e.ai = 'investigate'
        e.lastKnown = { x: heard.x, y: heard.y }
        e.path = []
        break
      }
      if (e.fromWave) {
        e.ai = 'hunt'
        e.targetStructure = hearthTarget(w)
        break
      }
      e.aiT -= dt
      if (!e.wander || e.aiT <= 0) {
        const a = w.rng.range(0, Math.PI * 2)
        const r = w.rng.range(10, 80)
        e.wander = { x: e.home.x + Math.cos(a) * r, y: e.home.y + Math.sin(a) * r }
        e.aiT = w.rng.range(2.5, 6)
      }
      if (!w.grid.solidAt(e.wander.x, e.wander.y)) moving = moveTo(w, e, e.wander.x, e.wander.y, e.def.speed, dt)
      break
    }
    case 'investigate': {
      if (seen) {
        hunt(seen)
        break
      }
      if (heard) e.lastKnown = { x: heard.x, y: heard.y }
      const lk = e.lastKnown
      if (!lk || dist(e.x, e.y, lk.x, lk.y) < 14) {
        e.ai = 'search'
        e.aiT = 4
        break
      }
      moving = moveTo(w, e, lk.x, lk.y, (e.def.speed + e.def.huntSpeed) / 2, dt)
      if (!moving && e.path.length === 0) {
        e.ai = 'search'
        e.aiT = 3
      }
      break
    }
    case 'hunt': {
      if (seen) hunt(seen)
      else if (heard && heard.player) {
        e.lastKnown = { x: heard.x, y: heard.y }
        e.lostT = Math.max(0, e.lostT - dt * 2)
      } else if (e.targetPlayer) e.lostT += dt
      const tp = playerById(w, e.targetPlayer)

      // Wave enemies prefer the Hearth unless a player is close and seen.
      if (e.fromWave && (!seen || seenD > 140)) {
        if (e.targetStructure === null || !w.structures.some((s) => s.id === e.targetStructure)) e.targetStructure = hearthTarget(w)
        if (e.targetStructure !== null) {
          const s = w.structures.find((o) => o.id === e.targetStructure)
          if (s) {
            const sx = s.tx * TILE + 8
            const sy = s.ty * TILE + 8
            if (dist(e.x, e.y, sx, sy) < e.def.attackRange + 12) {
              e.facing = Math.atan2(sy - e.y, sx - e.x)
              beginWindup(e)
            } else moving = moveTo(w, e, sx, sy, e.def.huntSpeed * 0.85, dt)
            break
          }
        }
      }

      if (!tp || !alive(tp)) {
        e.targetPlayer = null
        e.ai = e.fromWave ? 'hunt' : 'search'
        e.aiT = 4
        if (e.fromWave) e.targetStructure = hearthTarget(w)
        break
      }
      if (e.lostT > 4.5) {
        e.ai = 'search'
        e.aiT = 5
        break
      }
      // Bosses: their signature attack, on a timer that quickens when hurt.
      if (e.def.special) {
        e.specialT -= dt
        if (e.specialT <= 0 && dist(e.x, e.y, tp.x, tp.y) < e.def.special.radius + 80) {
          e.ai = 'attack'
          e.anim.play('toll', { force: true, restart: true })
          e.specialT = e.hp < e.def.hp * 0.5 ? e.def.special.fast : e.def.special.interval
          emit(w, { type: 'sound', name: 'bell-hand', x: e.x, y: e.y, vol: 0.6, rate: e.def.id === 'bellman' ? 1 : 0.7 })
          break
        }
      }
      // A hidden target: lose them, unless they were watched climbing in.
      if (tp.state === 'hidden') {
        if (tp.hide?.watched && dist(e.x, e.y, tp.x, tp.y) < 26) {
          if (w.rng.chance(dt * 0.5 * (1 - 0.35 * (tp.skills.warden_hide ?? 0)))) {
            tp.state = 'normal'
            if (tp.hide) {
              tp.x = tp.hide.fromX
              tp.y = tp.hide.fromY
            }
            tp.hide = null
            emit(w, { type: 'toast', text: 'It found you.' })
            emit(w, { type: 'sound', name: 'scare', x: tp.x, y: tp.y, vol: 0.8 })
            beginWindup(e)
            break
          }
        } else {
          e.lostT += dt * 2
        }
        if (dist(e.x, e.y, tp.x, tp.y) > 30) moveTo(w, e, tp.x, tp.y + 20, e.def.speed, dt)
        if (e.lostT > 4.5) {
          e.ai = 'search'
          e.aiT = 5
        }
        break
      }
      // Utility-AI tactic (stalk / flank / sabotage) steers instead of a straight chase.
      const steer = tacticSteer(w, e, tp, Boolean(seen))
      if (steer) {
        if (steer.structure !== undefined) {
          const s = w.structures.find((o) => o.id === steer.structure)
          if (s && dist(e.x, e.y, s.tx * TILE + 8, s.ty * TILE + 8) < e.def.attackRange + 14) {
            e.targetStructure = s.id
            e.facing = Math.atan2(s.ty * TILE + 8 - e.y, s.tx * TILE + 8 - e.x)
            beginWindup(e)
            break
          }
        }
        const close = dist(e.x, e.y, tp.x, tp.y) < e.def.attackRange + tp.r
        if (!(close && seen && !steer.hold)) {
          if (steer.speed > 0) moving = moveTo(w, e, steer.x, steer.y, steer.speed, dt)
          else e.facing = Math.atan2(tp.y - e.y, tp.x - e.x)
          break
        }
      }
      const goal = seen ? { x: tp.x, y: tp.y } : e.lastKnown ?? { x: tp.x, y: tp.y }
      const d = dist(e.x, e.y, tp.x, tp.y)
      if (seen && d < e.def.attackRange + tp.r) {
        e.facing = Math.atan2(tp.y - e.y, tp.x - e.x)
        beginWindup(e)
      } else {
        moving = moveTo(w, e, goal.x, goal.y, e.def.huntSpeed, dt)
        if (!seen && dist(e.x, e.y, goal.x, goal.y) < 10) {
          e.ai = 'search'
          e.aiT = 4
        }
      }
      break
    }
    case 'windup': {
      e.aiT -= dt
      const tp = playerById(w, e.targetPlayer)
      if (tp && !e.fromWave) e.facing = Math.atan2(tp.y - e.y, tp.x - e.x)
      if (e.aiT <= 0) {
        e.ai = 'attack'
        e.anim.play('attack', { force: true, restart: true })
        // Strays lunge.
        if (e.def.id === 'stray' || e.def.id === 'stalker') {
          const res = w.grid.move(e.x, e.y, e.def.radius, Math.cos(e.facing) * 14, Math.sin(e.facing) * 14)
          e.x = res.x
          e.y = res.y
        }
      }
      break
    }
    case 'attack': {
      for (const ev of events) {
        if (ev === 'hit') resolveAttack(w, e)
        if (ev === 'toll') bossSpecial(w, e)
      }
      if (e.anim.finished || (e.anim.anim !== 'attack' && e.anim.anim !== 'toll')) {
        e.cooldown = e.def.attackCooldown
        e.ai = 'hunt'
        e.targetStructure = e.fromWave ? e.targetStructure : null
      }
      break
    }
    case 'search': {
      if (seen) {
        hunt(seen)
        break
      }
      if (heard) {
        e.ai = 'investigate'
        e.lastKnown = { x: heard.x, y: heard.y }
        break
      }
      e.aiT -= dt
      const c = e.lastKnown ?? e.home
      if (!e.wander || dist(e.x, e.y, e.wander.x, e.wander.y) < 6) {
        const a = w.rng.range(0, Math.PI * 2)
        e.wander = { x: c.x + Math.cos(a) * 40, y: c.y + Math.sin(a) * 40 }
      }
      if (!w.grid.solidAt(e.wander.x, e.wander.y)) moving = moveTo(w, e, e.wander.x, e.wander.y, e.def.speed * 1.3, dt)
      if (e.aiT <= 0) {
        e.ai = e.fromWave ? 'hunt' : 'patrol'
        e.targetPlayer = null
        e.wander = null
        if (e.fromWave) e.targetStructure = hearthTarget(w)
      }
      break
    }
    case 'retreat': {
      e.aiT -= dt
      let nearest: Player | null = null
      let nd = Infinity
      for (const p of w.players) {
        const d = dist(e.x, e.y, p.x, p.y)
        if (alive(p) && d < nd) {
          nd = d
          nearest = p
        }
      }
      if (nearest && nd < 260) {
        const a = Math.atan2(e.y - nearest.y, e.x - nearest.x)
        moving = moveTo(w, e, e.x + Math.cos(a) * 40, e.y + Math.sin(a) * 40, e.def.huntSpeed, dt)
      } else if (e.def.unkillable) {
        moving = moveTo(w, e, e.home.x, e.home.y, e.def.speed, dt)
      }
      if (e.aiT <= 0) {
        if (e.def.unkillable) e.hp = Math.round(e.def.hp * 0.6)
        e.ai = 'patrol'
        e.targetPlayer = null
      }
      break
    }
    case 'stagger': {
      e.aiT -= dt
      if (e.aiT <= 0) e.ai = 'hunt'
      break
    }
  }
  setAnim(e, moving)
}

function resolveAttack(w: World, e: Enemy) {
  const reach = e.def.attackRange * 1.35
  const tp = playerById(w, e.targetPlayer)
  emit(w, { type: 'synth', name: e.def.tier === 'minor' ? 'bite' : 'claw', x: e.x, y: e.y })
  if (tp && alive(tp) && dist(e.x, e.y, tp.x, tp.y) < reach + tp.r && Math.abs(angleDiff(e.facing, Math.atan2(tp.y - e.y, tp.x - e.x))) < 1.4) {
    damagePlayer(w, tp, e.def.damage, e.x, e.y, { sanity: e.def.tier === 'minor' ? 1 : 3 })
    return
  }
  // Otherwise hit whatever structure it was after, or anything in front.
  let s = w.structures.find((o) => o.id === e.targetStructure)
  if (!s) {
    const fx = e.x + Math.cos(e.facing) * (e.def.radius + 8)
    const fy = e.y + Math.sin(e.facing) * (e.def.radius + 8)
    s = structureAt(w, Math.floor(fx / TILE), Math.floor(fy / TILE))
  }
  if (s && dist(e.x, e.y, s.tx * TILE + 8, s.ty * TILE + 8) < reach + 14) {
    // The Hearth is stone and fire: it takes longer to put out than a wall takes to fall.
    const hearthMult = s.id === w.hearth.id ? 0.55 : 1
    damageStructure(w, s, e.def.damage * (e.def.siege ? 1.6 : 1) * hearthMult)
    if (!w.structures.includes(s)) e.targetStructure = null
  }
}

function bossSpecial(w: World, e: Enemy) {
  const sp = e.def.special
  if (!sp) return
  emit(w, { type: 'sound', name: sp.sound, x: e.x, y: e.y, vol: 1 })
  emit(w, { type: 'shake', amount: 9 })
  emit(w, { type: 'flash', color: e.def.id === 'saltwife' ? '150,200,220' : e.def.id === 'harvestman' ? '200,120,40' : '200,190,160', amount: 0.3 })
  for (const p of w.players) {
    if (!alive(p) || p.state === 'hidden') continue
    const d = dist(e.x, e.y, p.x, p.y)
    if (d < sp.radius) {
      damagePlayer(w, p, sp.damage, e.x, e.y, { sanity: sp.sanity, unblockable: true })
      if (sp.slow) p.slowT = sp.slow
      if (sp.stun > 0 && p.state === 'normal') {
        p.state = 'stunned'
        p.stunT = sp.stun
      }
    } else if (d < sp.radius * 2.6) p.sanity = Math.max(0, p.sanity - sp.sanity * 0.4)
  }
  const kind = sp.spawn?.kind ?? 'rat'
  const near = w.enemies.filter((o) => o.def.id === kind && o.ai !== 'dead' && dist(o.x, o.y, e.x, e.y) < 220).length
  if (sp.spawn && near < sp.spawn.cap) {
    for (let i = 0; i < sp.spawn.n; i++) {
      const a = w.rng.range(0, Math.PI * 2)
      const x = e.x + Math.cos(a) * 30
      const y = e.y + Math.sin(a) * 30
      if (!w.grid.solidAt(x, y)) {
        const r = spawnEnemy(w, kind, x, y)
        r.ai = 'hunt'
        r.targetPlayer = e.targetPlayer
      }
    }
  }
}

export { enemyById }
