// Shared world helpers: events, noise, spawning, loot, structures, progression.

import { TILE } from '../engine/grid'
import { Animator } from '../engine/animation'
import { ENEMIES, type DropDef } from '../content/enemies'
import { ENEMY_SPRITES } from '../content/animations'
import { STRUCTURES } from '../content/structures'
import { ACHIEVEMENTS } from '../content/achievements'
import { CHAPTERS } from '../content/quests'
import { LORE } from '../content/lore'
import { ITEMS } from '../content/items'
import type { Enemy, Player, SimEvent, Stack, Structure, World } from './types'
import { makeStack } from './inventory'

/** The player whose action is being simulated; personal events are tagged with them. */
let actor: string | null = null
export function setActor(id: string | null) {
  actor = id
}
export function currentActor() {
  return actor
}
const PERSONAL = new Set(['toast', 'lore', 'open', 'shop', 'board', 'deed', 'npcmenu', 'levelup', 'jumpscare', 'flash', 'shake', 'scream', 'ghost', 'guide', 'narrate', 'bestiary'])

export function emit(w: World, e: SimEvent) {
  if (actor && (PERSONAL.has(e.type) || (e.type === 'caption' && e.who !== 'radio'))) (e as SimEvent & { pid?: string }).pid = actor
  w.events.push(e)
}

export function newId(w: World): number {
  return w.nextId++
}

export function noise(w: World, x: number, y: number, radius: number, fromPlayer: string | null = null) {
  if (radius > 0) w.noises.push({ x, y, radius, fromPlayer })
}

export function spawnEnemy(w: World, kind: string, x: number, y: number, opts: Partial<Enemy> = {}): Enemy {
  const def = ENEMIES[kind]
  const sprite = ENEMY_SPRITES[def.sprite]
  const e: Enemy = {
    id: newId(w),
    def,
    x,
    y,
    facing: w.rng.range(0, Math.PI * 2),
    hp: def.hp,
    anim: new Animator(sprite.anims, 'idle'),
    ai: def.ambush ? 'hidden' : 'patrol',
    aiT: w.rng.range(0, 3),
    targetPlayer: null,
    targetStructure: null,
    lastKnown: null,
    path: [],
    pathT: 0,
    home: { x, y },
    wander: null,
    cooldown: 0,
    stunT: 0,
    immobileT: 0,
    deadT: 0,
    fromWave: false,
    lostT: 0,
    specialT: 6,
    hitFlash: 0,
    burnT: 0,
    revealedT: 0,
    ...opts,
  }
  if (e.ai === 'hidden') e.anim.play('hidden')
  w.enemies.push(e)
  return e
}

export function dropStack(w: World, x: number, y: number, stack: Stack) {
  w.pickups.push({ id: newId(w), x: x + w.rng.range(-6, 6), y: y + w.rng.range(-6, 6), stack, t: 0 })
}

export function rollDrops(w: World, drops: DropDef[], x: number, y: number) {
  for (const d of drops) {
    if (!w.rng.chance(d.chance)) continue
    const n = w.rng.int(d.min, d.max)
    if (n > 0 && ITEMS[d.item]) dropStack(w, x, y, makeStack(d.item, n))
  }
}

export function structureAt(w: World, tx: number, ty: number): Structure | undefined {
  return w.structures.find((s) => s.tx === tx && s.ty === ty)
}

export function placeStructure(w: World, defId: string, tx: number, ty: number, hpMult = 1): Structure {
  const def = STRUCTURES[defId]
  const s: Structure = {
    id: newId(w),
    def: defId,
    tx,
    ty,
    hp: Math.round(def.hp * hpMult),
    maxHp: Math.round(def.hp * hpMult),
    open: false,
    cooldown: 0,
    ammo: 0,
    uses: def.trap?.uses ?? 0,
    aim: 0,
    store: def.kind === 'storage' ? Array.from({ length: 16 }, () => null) : [],
    lit: def.kind !== 'hearth',
    alarmT: 0,
  }
  if (def.turret?.ammo) s.ammo = def.cost[def.turret.ammo] ?? 0
  if (def.turret?.energy) s.ammo = (def.cost[def.turret.energy] ?? 0) * 6
  w.structures.push(s)
  if (def.solid) w.grid.dyn[w.grid.idx(tx, ty)]++
  return s
}

export function setStructureSolid(w: World, s: Structure, solid: boolean) {
  const i = w.grid.idx(s.tx, s.ty)
  if (solid) w.grid.dyn[i]++
  else if (w.grid.dyn[i] > 0) w.grid.dyn[i]--
}

export function removeStructure(w: World, s: Structure) {
  const def = STRUCTURES[s.def]
  const solidNow = def.kind === 'door' ? !s.open : def.solid
  if (solidNow) setStructureSolid(w, s, false)
  w.structures = w.structures.filter((o) => o !== s)
  for (const st of s.store) if (st) dropStack(w, s.tx * TILE + 8, s.ty * TILE + 8, st)
}

export function damageStructure(w: World, s: Structure, amount: number) {
  s.hp -= amount
  emit(w, { type: 'spark', x: s.tx * TILE + 8, y: s.ty * TILE + 8 })
  const def = STRUCTURES[s.def]
  if (s.hp <= 0) {
    if (def.kind === 'hearth') {
      // The Hearth never disappears; it goes out.
      s.hp = 0
      if (s.lit) {
        s.lit = false
        emit(w, { type: 'toast', text: 'The Hearth has gone out.', sub: 'Feed it wood to relight it. The dark is coming in.' })
        emit(w, { type: 'sound', name: 'stinger', x: s.tx * TILE, y: s.ty * TILE, vol: 0.8 })
      }
      return
    }
    emit(w, { type: 'synth', name: 'break', x: s.tx * TILE + 8, y: s.ty * TILE + 8, vol: 0.8 })
    emit(w, { type: 'toast', text: `${def.name} destroyed.` })
    removeStructure(w, s)
  }
}

// ——— Progression ———

export function stat(w: World, key: string, inc = 1) {
  w.stats[key] = (w.stats[key] ?? 0) + inc
  for (const a of ACHIEVEMENTS) {
    if (a.stat && a.stat.key === key && w.stats[key] >= a.stat.at) unlock(w, a.id)
  }
}

export function unlock(w: World, id: string) {
  if (w.achievements.includes(id)) return
  w.achievements.push(id)
  emit(w, { type: 'achievement', id })
}

export function giveXp(w: World, p: Player, amount: number) {
  p.xp += amount
  let need = xpForLevel(p.level)
  while (p.xp >= need) {
    p.xp -= need
    p.level++
    p.skillPoints++
    p.maxHp += 5
    p.hp = Math.min(p.maxHp, p.hp + 20)
    emit(w, { type: 'levelup', level: p.level })
    need = xpForLevel(p.level)
  }
}

export function xpForLevel(level: number) {
  return 80 + level * 60
}

/** Named gameplay event: advances the quest and checks achievements. */
export function fire(w: World, event: string) {
  w.flags[`ev_${event}`] = true
  for (const a of ACHIEVEMENTS) if (a.event === event) unlock(w, a.id)
  const chapter = CHAPTERS.find((c) => c.id === w.quest.chapter)
  if (!chapter) return
  // Allow steps to complete out of order: mark flags and skip past any completed ones.
  let advanced = false
  while (w.quest.step < chapter.steps.length && w.flags[`ev_${chapter.steps[w.quest.step].completeOn}`]) {
    w.quest.step++
    advanced = true
    for (const p of w.players) giveXp(w, p, 40)
  }
  if (advanced) {
    if (w.quest.step >= chapter.steps.length) {
      if (chapter.id === 'ch1') {
        unlock(w, 'chapter1')
        w.flags.ev_chapter1_complete = true
      }
      emit(w, { type: 'chapter', id: chapter.id })
      // Move on to the next playable chapter.
      const idx = CHAPTERS.findIndex((c) => c.id === chapter.id)
      const next = CHAPTERS.slice(idx + 1).find((c) => c.status === 'playable')
      if (next) {
        w.quest = { chapter: next.id, step: 0 }
        fire(w, '__recheck')
        emit(w, { type: 'quest', title: next.steps[0].title })
      }
    } else {
      emit(w, { type: 'quest', title: chapter.steps[w.quest.step].title })
    }
  }
}

export function readLore(w: World, p: Player, id: string) {
  const def = LORE[id]
  if (!def) return
  const first = !w.lore.includes(id)
  if (first) {
    w.lore.push(id)
    stat(w, 'lore')
    giveXp(w, p, 15)
    if (def.sanity) p.sanity = Math.max(0, p.sanity - def.sanity * sanityLossMult(p))
    if (def.forbidden) fire(w, 'forbidden_read')
  }
  emit(w, { type: 'lore', id })
  emit(w, { type: 'sound', name: 'page', x: p.x, y: p.y, vol: 0.6 })
}

export function sanityLossMult(p: Player) {
  return 1 - 0.2 * (p.skills.occult_mind ?? 0)
}

export function hearthStructure(w: World): Structure | undefined {
  return w.structures.find((s) => s.id === w.hearth.id)
}

export function enemyById(w: World, id: number | null): Enemy | undefined {
  return id === null ? undefined : w.enemies.find((e) => e.id === id)
}

export function playerById(w: World, id: string | null): Player | undefined {
  return id === null ? undefined : w.players.find((p) => p.id === id)
}
