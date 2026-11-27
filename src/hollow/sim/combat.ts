// Damage resolution. All damage — player, trap, turret, enemy — passes through here,
// which is where a server would validate it.

import { angleDiff } from '../engine/math'
import { WEAPONS, type DamageType, type WeaponDef } from '../content/weapons'
import type { Enemy, Player, World } from './types'
import { DIFFICULTY } from '../content/presets'
import { onEnemyKilled } from './economy'
import { makeStack } from './inventory'
import { dropStack, unlock } from './world'
import { emit, fire, giveXp, newId, noise, rollDrops, sanityLossMult, stat } from './world'

export type DamageSource = 'player' | 'trap' | 'turret' | 'area' | 'light'

export function damageEnemy(
  w: World,
  e: Enemy,
  amount: number,
  type: DamageType,
  fromX: number,
  fromY: number,
  knockback: number,
  source: DamageSource,
  playerId: string | null,
) {
  if (e.ai === 'dead' || e.ai === 'dormant') return
  const mult = e.def.resist[type] ?? 1
  const dmg = amount * mult
  if (dmg <= 0) {
    emit(w, { type: 'spark', x: e.x, y: e.y })
    return
  }
  e.hp -= dmg
  e.hitFlash = 0.12
  emit(w, { type: 'hit', x: e.x, y: e.y - 6, color: mult < 0.5 ? '#8b897d' : mult > 1.2 ? '#e7c46a' : '#e9e2d3', amount: Math.round(dmg), by: playerId ?? undefined })
  emit(w, { type: 'blood', x: e.x + Math.cos(Math.atan2(e.y - fromY, e.x - fromX)) * 4, y: e.y + Math.sin(Math.atan2(e.y - fromY, e.x - fromX)) * 4, amount: e.def.spectral ? 0 : Math.min(14, 4 + dmg / 4) })
  if (e.ai === 'hidden') {
    e.ai = 'hunt'
    e.anim.play('idle', { force: true })
  }
  // Getting hit tells an enemy where you are.
  if (playerId && e.ai !== 'retreat') {
    e.targetPlayer = playerId
    e.lastKnown = { x: fromX, y: fromY }
    if (e.ai === 'patrol' || e.ai === 'idle' || e.ai === 'investigate' || e.ai === 'search') e.ai = 'hunt'
  }
  if (knockback > 0 && e.def.tier !== 'major') {
    const a = Math.atan2(e.y - fromY, e.x - fromX)
    const k = knockback / (e.def.tier === 'intermediate' ? 3 : 1)
    const res = w.grid.move(e.x, e.y, e.def.radius, Math.cos(a) * k * 0.12, Math.sin(a) * k * 0.12)
    e.x = res.x
    e.y = res.y
    if (knockback >= 90 && e.ai !== 'windup') {
      e.ai = 'stagger'
      e.aiT = 0.3
      e.anim.play('hurt', { force: true, restart: true })
    }
  }
  if (e.hp <= 0) killEnemy(w, e, source, playerId)
}

export function killEnemy(w: World, e: Enemy, source: DamageSource, playerId: string | null) {
  if (e.def.unkillable) {
    // Cannot die: it retreats, heals, and comes back.
    e.hp = 1
    e.ai = 'retreat'
    e.aiT = 22
    e.anim.play('retreat', { force: true })
    emit(w, { type: 'sound', name: 'scare', x: e.x, y: e.y, vol: 0.5, rate: 0.7 })
    emit(w, { type: 'toast', text: `${e.def.name} withdraws.`, sub: 'It is not dead. It is never dead.' })
    if (e.def.id === 'nurse') fire(w, 'nurse_repelled')
    emit(w, { type: 'milestone', kind: 'encounter' })
    return
  }
  e.ai = 'dead'
  e.deadT = 0
  if (e.def.tier !== 'minor') emit(w, { type: 'milestone', kind: `kill:${e.def.id}` })
  e.anim.play('death', { force: true })
  emit(w, { type: 'blood', x: e.x, y: e.y, amount: e.def.spectral ? 0 : 22 })
  rollDrops(w, e.def.drops, e.x, e.y)
  if (w.event?.id === 'bloodmoon' || e.elite) rollDrops(w, e.def.drops, e.x, e.y)
  if (e.def.splinter) dropStack(w, e.x, e.y + 8, makeStack(e.def.splinter))
  onEnemyKilled(w, e, playerId)
  stat(w, 'kills')
  if (e.def.tier === 'minor') stat(w, 'kills_minor')
  if (source === 'trap') stat(w, 'trap_kills')
  if (source === 'turret') stat(w, 'turret_kills')
  const killer = w.players.find((p) => p.id === playerId) ?? w.players[0]
  if (killer) giveXp(w, killer, e.def.xp)
  if (e.def.tier === 'major') {
    emit(w, { type: 'sound', name: 'bell-crack', x: e.x, y: e.y, vol: 1 })
    emit(w, { type: 'shake', amount: 10 })
    emit(w, { type: 'music', track: 'ward-dusk' })
    if (e.def.id === 'bellman') {
      w.specials.push({ id: newId(w), kind: 'remains', x: e.x, y: e.y, data: 'hollow', done: false })
      w.flags.boss_dead = true
      fire(w, 'boss_killed')
    } else {
      w.flags[`boss_${e.def.id}`] = true
      unlock(w, 'executioner')
    }
  }
}

export function damagePlayer(w: World, p: Player, amount: number, fromX: number, fromY: number, opts: { sanity?: number; unblockable?: boolean } = {}) {
  if (p.state === 'dead' || p.state === 'downed' || p.iframes > 0) return
  let dmg = amount * DIFFICULTY[w.difficulty].enemyDamage
  p.calmT = 0
  if (p.sanity < 20) dmg *= 1.2 // Delirium: supernatural vulnerability.
  if (p.blocking && !opts.unblockable) {
    const toAttacker = Math.atan2(fromY - p.y, fromX - p.x)
    if (Math.abs(angleDiff(p.facing, toAttacker)) < 1.1 && p.stamina > 5) {
      dmg *= 0.35
      p.stamina = Math.max(0, p.stamina - amount * 0.8)
      emit(w, { type: 'spark', x: p.x + Math.cos(toAttacker) * 8, y: p.y + Math.sin(toAttacker) * 8 })
      emit(w, { type: 'synth', name: 'block', x: p.x, y: p.y })
    }
  }
  p.hp -= dmg
  p.hurtT = 0.35
  // Deep wounds bleed until dressed.
  if (dmg >= 9 && !opts.unblockable && w.rng.chance(0.3)) {
    if (p.bleeding <= 0) emit(w, { type: 'toast', text: 'You are bleeding.', sub: 'Use a bandage or medkit.' })
    p.bleeding = Math.max(p.bleeding, w.difficulty === 'story' ? 15 : 30)
  }
  emit(w, { type: 'blood', x: p.x + (p.x - fromX) * 0.1, y: p.y, amount: Math.min(10, 3 + dmg / 3) })
  p.sanity = Math.max(0, p.sanity - (opts.sanity ?? 1) * sanityLossMult(p))
  emit(w, { type: 'shake', amount: Math.min(8, 2 + dmg / 6) })
  emit(w, { type: 'flash', color: '120,10,10', amount: 0.25 })
  emit(w, { type: 'synth', name: 'hurt', x: p.x, y: p.y })
  if (p.state === 'normal' || p.state === 'reload' || p.state === 'use' || p.state === 'interact') {
    p.anim.play('hurt', { force: true, restart: true })
    if (p.state !== 'normal') p.state = 'normal'
  }
  if (p.hp <= 0) {
    p.hp = 0
    p.state = 'downed'
    p.downedT = DIFFICULTY[w.difficulty].downed
    p.interactT = 0
    p.anim.play('downed', { force: true })
    emit(w, { type: 'toast', text: 'You are down.', sub: 'Crawl to safety. Hold E with a bandage or medkit to get up.' })
    emit(w, { type: 'sound', name: 'heartbeat', x: p.x, y: p.y, vol: 0.9 })
    stat(w, 'downs')
  }
}

export function weaponFor(id: string): WeaponDef {
  return WEAPONS[id] ?? WEAPONS.fists
}

/** Melee sweep in an arc in front of the player. Returns true if anything was hit. */
export function meleeSweep(w: World, p: Player, weapon: WeaponDef, heavy: boolean): boolean {
  let hit = false
  const reach = weapon.range + (heavy ? 4 : 0)
  const arc = (weapon.arc ?? 1.2) / 2
  const dmgMult = 1 + 0.12 * (p.skills.hunter_melee ?? 0)
  const dmg = (heavy ? weapon.heavyDamage ?? weapon.damage * 1.8 : weapon.damage) * dmgMult
  for (const e of w.enemies) {
    if (e.ai === 'dead' || e.ai === 'dormant') continue
    const dx = e.x - p.x
    const dy = e.y - p.y
    const d = Math.hypot(dx, dy)
    if (d > reach + e.def.radius) continue
    if (Math.abs(angleDiff(p.facing, Math.atan2(dy, dx))) > arc && d > e.def.radius + 4) continue
    damageEnemy(w, e, dmg, weapon.damageType, p.x, p.y, weapon.knockback * (heavy ? 1.6 : 1), 'player', p.id)
    hit = true
  }
  for (const ph of w.phantoms) {
    const d = Math.hypot(ph.x - p.x, ph.y - p.y)
    if (d < reach + 8) {
      ph.life = 0
      fire(w, 'hit_hallucination')
      emit(w, { type: 'sound', name: 'whisper', x: ph.x, y: ph.y, vol: 0.6, rate: 1.4 })
    }
  }
  noise(w, p.x, p.y, weapon.noise * (hit ? 1.4 : 0.6), p.id)
  return hit
}
