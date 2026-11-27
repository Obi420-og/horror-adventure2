// People: vendors at their stalls, survivors waiting to be led home, and
// helpers who gather for the settlement or guard the Hearth.

import { Animator } from '../engine/animation'
import { TILE } from '../engine/grid'
import { dist } from '../engine/math'
import { PLAYER_ANIMS } from '../content/animations'
import { STRUCTURES } from '../content/structures'
import { NPC_NAMES, VENDORS } from '../content/economy'
import type { Appearance } from '../content/appearance'
import type { Npc, Player, World } from './types'
import { addStack } from './inventory'
import { emit, fire, newId, stat } from './world'
import { vendorOpen, hearthRadius } from './economy'

const JOB_NODES: Record<string, string[]> = { wood: ['deadtree', 'fence'], scrap: ['scrap'], stone: ['stone'], herbs: ['herb', 'bones'] }
const JOB_YIELD: Record<string, [string, number][]> = {
  deadtree: [['wood', 2]], fence: [['wood', 2]], scrap: [['scrap', 2], ['parts', 0.25]], stone: [['stone', 2]], herb: [['herbs', 2]], bones: [['bone', 1], ['herbs', 0.5]],
}

export function randomAppearance(w: World, name: string): Appearance {
  const r = w.rng
  return {
    name, preset: 'npc', skin: r.int(0, 4), hairStyle: r.int(0, 6), hairColor: r.int(0, 6), beard: r.chance(0.4) ? r.int(1, 3) : 0,
    glasses: r.chance(0.15) ? r.int(1, 2) : 0, jacketStyle: r.pick([0, 1, 2, 5]), jacketColor: r.int(0, 7), trouserColor: r.int(0, 7),
    scarf: r.chance(0.3), mask: 0, hat: r.chance(0.35) ? r.int(1, 3) : 0, backpack: r.chance(0.5), scar: r.chance(0.2) ? r.int(1, 3) : 0, marking: r.int(0, 3),
  }
}

export function makeNpc(w: World, name: string, appearance: Appearance, x: number, y: number, opts: Partial<Npc> = {}): Npc {
  const n: Npc = {
    id: newId(w), name, appearance, x, y, facing: Math.PI / 2, anim: new Animator(PLAYER_ANIMS, 'idle'),
    job: 'idle', state: 'idle', target: null, nodeId: null, carry: [], timer: 0, hp: 100, path: [], pathT: 0,
    recruited: false, followId: null, cooldown: 0, ...opts,
  }
  w.npcs.push(n)
  return n
}

/** Where each vendor sets up, relative to the Hearth (tiles). */
export const STALLS: Record<string, [number, number]> = { peddler: [-6, 6], gunsmith: [6, 6], apothecary: [0, 9] }

function ensureVendors(w: World) {
  if (!w.flags.ev_hearth_lit && !w.flags.ev_surface) return
  for (const v of Object.values(VENDORS)) {
    if (!vendorOpen(w, v.id) || w.npcs.some((n) => n.vendor === v.id)) continue
    const [dx, dy] = STALLS[v.id]
    const x = w.hearth.x + dx * TILE
    const y = w.hearth.y + dy * TILE
    const a: Appearance = { name: v.name, preset: 'npc', skin: v.look.skin, hairStyle: v.look.hair, hairColor: v.look.hairColor, beard: v.look.beard, glasses: 0, jacketStyle: v.look.style, jacketColor: v.look.coat, trouserColor: 6, scarf: v.id === 'peddler', mask: 0, hat: v.look.hat, backpack: false, scar: 0, marking: 0 }
    makeNpc(w, v.name, a, x, y, { job: 'vendor', vendor: v.id, state: 'idle', recruited: true })
    emit(w, { type: 'toast', text: `${v.name} has set up shop by the Hearth.`, sub: v.title })
  }
}

export function spawnSurvivor(w: World, x: number, y: number): Npc {
  const used = new Set(w.npcs.map((n) => n.name))
  const name = NPC_NAMES.find((n) => !used.has(n)) ?? `Survivor ${w.npcs.length + 1}`
  return makeNpc(w, name, randomAppearance(w, name), x, y, { state: 'waiting' })
}

export function setNpcJob(w: World, p: Player, id: number, job: Npc['job']): string | null {
  const n = w.npcs.find((o) => o.id === id)
  if (!n || !n.recruited || n.vendor) return 'They will not take orders.'
  if (dist(n.x, n.y, p.x, p.y) > 90) return 'Too far away to talk.'
  n.job = job
  n.state = job === 'guard' ? 'guard' : 'idle'
  n.carry = []
  n.nodeId = null
  emit(w, { type: 'toast', text: `${n.name}: “${job === 'guard' ? 'I will watch the fire.' : job === 'idle' ? 'I will rest.' : 'I will see what I can find.'}”` })
  return null
}

export function leadNpc(w: World, p: Player, id: number) {
  const n = w.npcs.find((o) => o.id === id)
  if (!n || n.recruited) return
  n.state = 'follow'
  n.followId = p.id
  emit(w, { type: 'toast', text: `${n.name}: “Please. Get me to the fire.”` })
}

function walk(w: World, n: Npc, tx: number, ty: number, speed: number, dt: number): boolean {
  const d = dist(n.x, n.y, tx, ty)
  if (d < 6) return false
  let gx = tx
  let gy = ty
  if (!w.grid.los(n.x, n.y, tx, ty) || d > 180) {
    n.pathT -= dt
    if (n.pathT <= 0 || n.path.length === 0) {
      n.path = w.grid.path(n.x, n.y, tx, ty, { dynCost: 40, maxNodes: 2500 }) ?? []
      n.pathT = 1.2
    }
    while (n.path.length && dist(n.x, n.y, n.path[0].x, n.path[0].y) < 6) n.path.shift()
    if (n.path.length) {
      gx = n.path[0].x
      gy = n.path[0].y
    }
  }
  const a = Math.atan2(gy - n.y, gx - n.x)
  n.facing = a
  const res = w.grid.move(n.x, n.y, 5, Math.cos(a) * speed * dt, Math.sin(a) * speed * dt)
  const moved = Math.hypot(res.x - n.x, res.y - n.y) > 0.01
  n.x = res.x
  n.y = res.y
  return moved
}

function depot(w: World, n: Npc): { x: number; y: number; store: World['structures'][number] | null } {
  let best: World['structures'][number] | null = null
  let bd = Infinity
  for (const s of w.structures) {
    const def = STRUCTURES[s.def]
    if (def.kind !== 'storage') continue
    const d = dist(s.tx * TILE + 8, s.ty * TILE + 8, n.x, n.y)
    if (d < bd) {
      bd = d
      best = s
    }
  }
  return best ? { x: best.tx * TILE + 8, y: best.ty * TILE + 24, store: best } : { x: w.hearth.x, y: w.hearth.y + 24, store: null }
}

export function updateNpcs(w: World, dt: number) {
  if (Math.floor(w.time) !== Math.floor(w.time - dt)) ensureVendors(w)
  const foreman = Math.max(0, ...w.players.map((p) => p.skills.eng_npc ?? 0))
  const night = w.clock.phase === 'night'
  for (const n of w.npcs) {
    n.anim.update(dt)
    n.cooldown = Math.max(0, n.cooldown - dt)
    let moving = false
    if (n.job === 'vendor') {
      n.facing = Math.PI / 2
      n.anim.play('idle')
      continue
    }
    // Danger first.
    const threat = w.enemies.find((e) => e.ai !== 'dead' && e.ai !== 'hidden' && e.ai !== 'dormant' && dist(e.x, e.y, n.x, n.y) < (n.job === 'guard' ? 150 : 70))
    if (n.state === 'waiting') {
      n.anim.play('crouch')
      n.anim.speed = 0
      continue
    }
    if (n.state === 'follow') {
      const p = w.players.find((o) => o.id === n.followId)
      if (p && dist(p.x, p.y, n.x, n.y) > 22) moving = walk(w, n, p.x, p.y, 72, dt)
      if (dist(n.x, n.y, w.hearth.x, w.hearth.y) < hearthRadius(w) * 0.6) {
        n.recruited = true
        n.state = 'idle'
        n.followId = null
        n.job = 'wood'
        stat(w, 'rescued')
        fire(w, 'rescued')
        emit(w, { type: 'toast', text: `${n.name} joins the settlement.`, sub: 'Talk to them (E) to give them a job.' })
      }
    } else if (n.job === 'guard') {
      const post = { x: w.hearth.x + Math.cos(n.id) * 34, y: w.hearth.y + Math.sin(n.id) * 26 }
      if (threat) {
        n.facing = Math.atan2(threat.y - n.y, threat.x - n.x)
        if (n.cooldown <= 0 && w.grid.los(n.x, n.y, threat.x, threat.y)) {
          n.cooldown = 1.1
          const a = n.facing + (w.rng.next() - 0.5) * 0.1
          w.projectiles.push({ x: n.x, y: n.y - 10, vx: Math.cos(a) * 800, vy: Math.sin(a) * 800, damage: 11, type: 'ballistic', owner: 'turret', ownerId: `npc${n.id}`, life: 0.3, knockback: 40 })
          emit(w, { type: 'muzzle', x: n.x + Math.cos(a) * 8, y: n.y - 10 + Math.sin(a) * 8, angle: a })
          emit(w, { type: 'synth', name: 'gunshot', x: n.x, y: n.y, vol: 0.5 })
          n.anim.play('shoot', { restart: true, force: true })
        }
      } else moving = walk(w, n, post.x, post.y, 50, dt)
    } else if (threat || night) {
      // Run for the fire.
      moving = walk(w, n, w.hearth.x + Math.cos(n.id * 2) * 30, w.hearth.y + 18 + Math.sin(n.id * 2) * 14, threat ? 90 : 50, dt)
      n.state = 'flee'
    } else if (n.job === 'idle') {
      if (!n.target || dist(n.x, n.y, n.target.x, n.target.y) < 8) {
        n.timer -= dt
        if (n.timer <= 0) {
          n.target = { x: w.hearth.x + w.rng.range(-60, 60), y: w.hearth.y + w.rng.range(-40, 50) }
          n.timer = w.rng.range(3, 7)
        }
      } else moving = walk(w, n, n.target.x, n.target.y, 30, dt)
    } else {
      // Gather → carry → deposit.
      if (n.carry.length >= 3 || n.state === 'toStock') {
        n.state = 'toStock'
        const d = depot(w, n)
        moving = walk(w, n, d.x, d.y, 55, dt)
        if (dist(n.x, n.y, d.x, d.y) < 18) {
          for (const st of n.carry) {
            const left = d.store ? addStack(d.store.store, st) : st.count
            if (left > 0) w.pickups.push({ id: newId(w), x: d.x + w.rng.range(-6, 6), y: d.y, stack: { ...st, count: left }, t: 1 })
          }
          if (n.carry.length) stat(w, 'npc_deliveries')
          n.carry = []
          n.state = 'idle'
        }
      } else {
        let node = w.nodes.find((o) => o.id === n.nodeId && o.left > 0)
        if (!node) {
          const kinds = JOB_NODES[n.job] ?? []
          let bd = Infinity
          for (const o of w.nodes) {
            if (o.left <= 0 || !kinds.includes(o.kind)) continue
            const d = dist(o.x, o.y, w.hearth.x, w.hearth.y)
            if (d < bd && d < 700) {
              bd = d
              node = o
            }
          }
          n.nodeId = node?.id ?? null
        }
        if (!node) {
          n.state = 'idle'
          moving = walk(w, n, w.hearth.x + 20, w.hearth.y + 30, 30, dt)
        } else if (dist(n.x, n.y, node.x, node.y) > 16) {
          n.state = 'toGather'
          moving = walk(w, n, node.x, node.y + 6, 55, dt)
        } else {
          n.state = 'gathering'
          n.timer += dt * (1 + 0.25 * foreman)
          n.anim.play('interact')
          if (n.timer >= 3) {
            n.timer = 0
            node.left--
            for (const [item, amt] of JOB_YIELD[node.kind] ?? []) {
              const k = amt >= 1 ? amt : w.rng.chance(amt) ? 1 : 0
              if (k) n.carry.push({ item, count: k })
            }
            emit(w, { type: 'synth', name: node.kind === 'stone' ? 'stone' : node.kind === 'scrap' ? 'metal' : 'wood', x: node.x, y: node.y, vol: 0.4 })
          }
          continue
        }
      }
    }
    if (n.anim.anim !== 'shoot' || n.anim.finished) n.anim.play(moving ? 'walk' : 'idle')
  }
}
