// Player controller: movement, stamina, combat, consumables, interaction, souls.

import { TILE, TILE_MATERIAL, TILE_SLOW, Zone } from '../engine/grid'
import { Animator } from '../engine/animation'
import { AIM_H, clamp, dist } from '../engine/math'
import type { PlayerCommand } from '../engine/input'
import { PLAYER_ANIMS } from '../content/animations'
import { ITEMS } from '../content/items'
import { STRUCTURES } from '../content/structures'
import { SOULS } from '../content/souls'
import { LORE } from '../content/lore'
import type { Appearance } from '../content/appearance'
import { HOTBAR_SIZE, INV_SIZE, type Player, type World } from './types'
import {
  addItem, addStack, carriedWeight, countItem, emptyInventory, removeItem, selectedStack, selectedWeaponId,
} from './inventory'
import { damageEnemy, meleeSweep, weaponFor } from './combat'
import { playRadio } from './horror'
import { leadNpc } from './npc'
import { ringBell } from './objective'
import { chopAt, fillBottle, waterAhead } from './harvest'
import { carryLimit, useBag } from './loadout'
import { EGG_LABEL, interactEgg, takeGuide } from './secrets'
import { emit, fire, giveXp, hearthStructure, noise, readLore, setStructureSolid, stat, unlock } from './world'

export function createPlayer(id: string, appearance: Appearance, x: number, y: number): Player {
  return {
    id,
    name: appearance.name,
    appearance,
    x,
    y,
    r: 5,
    facing: -Math.PI / 2,
    vx: 0,
    vy: 0,
    hp: 100,
    maxHp: 100,
    stamina: 100,
    maxStamina: 100,
    sanity: 92,
    anim: new Animator(PLAYER_ANIMS, 'idle'),
    state: 'normal',
    stateT: 0,
    inv: emptyInventory(INV_SIZE),
    selected: 0,
    flashlight: { has: false, on: false, battery: 100 },
    cooldown: 0,
    heavyCharge: 0,
    reloadT: 0,
    useT: 0,
    useSlot: -1,
    interactT: 0,
    interactId: null,
    dodgeDir: { x: 0, y: 0 },
    iframes: 0,
    downedT: 0,
    respawnT: 0,
    possessedT: 0,
    stunT: 0,
    souls: [],
    soul: null,
    soulCd: 0,
    resonanceT: 0,
    xp: 0,
    level: 1,
    skillPoints: 0,
    skills: {},
    spawn: { x, y },
    seen: [],
    hurtT: 0,
    crouching: false,
    sprinting: false,
    aiming: false,
    blocking: false,
    noise: 0,
    pendingHeavy: false,
    throwAt: null,
    attackBuf: 0,
    interactBuf: 0,
    aim: { x, y: y + 20 },
    thirst: 100,
    mistakes: {},
    scareCd: 0,
    bagTier: 0,
    hotbarSize: 6,
    perks: null,
    emoteT: 0,
    hunger: 100,
    warmth: 100,
    bleeding: 0,
    calmT: 0,
    scrip: 40,
    hide: null,
    slowT: 0,
    color: '#c6a268',
    control: 'kbm',
  }
}

// ——— Interaction focus ———

export interface Focus {
  kind: 'container' | 'door' | 'node' | 'special' | 'structure' | 'pickup' | 'npc' | 'hide' | 'revive' | 'water'
  id: number
  label: string
  /** Seconds to hold E; 0 means a single press. */
  hold: number
  x: number
  y: number
  blocked?: string
}

const NODE_LABEL: Record<string, string> = { herb: 'Pick grave herbs', deadtree: 'Strip dead tree', scrap: 'Pick through scrap', stone: 'Break stone', fence: 'Pull fence boards', bones: 'Gather bones' }

/** Fill in fields added after a save was written. */
export function withDefaults<T extends Partial<Player>>(p: T): T {
  p.attackBuf ??= 0
  p.interactBuf ??= 0
  p.aim ??= { x: p.x ?? 0, y: (p.y ?? 0) + 20 }
  p.thirst ??= 100
  p.mistakes ??= {}
  p.scareCd ??= 0
  p.bagTier ??= 0
  p.hotbarSize ??= 6
  p.perks ??= null
  p.emoteT ??= 0
  return p
}

export function findFocus(w: World, p: Player): Focus | null {
  // Whatever is under the crosshair wins if it is within reach; otherwise the
  // nearest thing in front of you. Reach is generous so prompts never flicker.
  const reach = 34
  const aim = p.aim ?? { x: p.x + Math.cos(p.facing) * 20, y: p.y + Math.sin(p.facing) * 20 }
  let best: Focus | null = null
  let bestScore = Infinity
  const consider = (f: Focus) => {
    const d = dist(p.x, p.y, f.x, f.y)
    if (d > reach) return
    const toCursor = dist(aim.x, aim.y, f.x, f.y - 4)
    const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(f.y - p.y, f.x - p.x) - p.facing), Math.cos(Math.atan2(f.y - p.y, f.x - p.x) - p.facing)))
    const score = toCursor < 12 ? toCursor - 100 : d + ang * 10
    if (score < bestScore) {
      bestScore = score
      best = f
    }
  }
  const speed = 1 + 0.25 * (p.skills.scav_gather ?? 0)
  for (const c of w.containers) if (!c.searched) consider({ kind: 'container', id: c.id, label: `Search ${c.kind}`, hold: 0.55 / speed, x: c.x, y: c.y })
  {
    const wa = waterAhead(w, p)
    if (wa) {
      const has = countItem(p.inv, 'glass') > 0
      consider({ kind: 'water', id: wa.idx, label: has ? 'Fill a bottle (murky water)' : 'Water — needs an empty bottle', hold: has ? 0.5 : 0, x: wa.x, y: wa.y, blocked: has ? undefined : 'You need an empty Glass Bottle.' })
    }
  }
  for (const d of w.doors) {
    const x = d.tx * TILE + 8
    const y = d.ty * TILE + 8
    let blocked: string | undefined
    if (d.lock && !d.open) {
      if (d.lock.startsWith('flag:')) blocked = w.flags[d.lock.slice(5)] ? undefined : 'Sealed. There is no power to the bulkhead.'
      else if (countItem(p.inv, d.lock) === 0) blocked = `Locked. Needs ${ITEMS[d.lock]?.name ?? 'a key'}.`
    }
    consider({ kind: 'door', id: d.id, label: d.open ? 'Close door' : blocked ? 'Locked' : 'Open door', hold: 0, x, y, blocked })
  }
  for (const n of w.nodes) if (n.left > 0) consider({ kind: 'node', id: n.id, label: NODE_LABEL[n.kind] ?? 'Gather', hold: 0.6 / speed, x: n.x, y: n.y })
  for (const s of w.specials) {
    if (s.kind === 'note') consider({ kind: 'special', id: s.id, label: `Read: ${LORE[s.data]?.title ?? 'note'}`, hold: 0, x: s.x, y: s.y })
    else if (s.kind === 'generator' && !s.done) {
      const has = countItem(p.inv, 'fuse') > 0
      consider({ kind: 'special', id: s.id, label: has ? 'Repair generator (loud)' : 'Generator — needs a fuse', hold: has ? 3.5 : 0, x: s.x, y: s.y, blocked: has ? undefined : 'The fuse housing is empty.' })
    } else if (s.kind === 'shrine' && !s.done) {
      const has = countItem(p.inv, 'soul_fragment') >= 3
      consider({ kind: 'special', id: s.id, label: has ? 'Offer 3 soul fragments to the shrine' : 'A shrine. It wants three soul fragments.', hold: has ? 3 : 0, x: s.x, y: s.y, blocked: has ? undefined : 'The shrine hums a note you almost know. It wants more.' })
    } else if (s.kind === 'deed') {
      const pr = w.properties.find((o) => o.id === Number(s.data))
      if (pr) consider({ kind: 'special', id: s.id, label: pr.owner === p.id ? `Deed: ${pr.name} (yours)` : pr.owner ? `Deed: ${pr.name} (owned)` : `Deed: ${pr.name} — ${pr.price} scrip`, hold: 0, x: s.x, y: s.y })
    } else if (s.kind === 'bell' && w.flags.boss_dead) {
      consider({ kind: 'special', id: s.id, label: w.finale ? 'The bell is ringing' : 'Ring the thirteenth toll', hold: w.finale ? 0 : 4, x: s.x, y: s.y })
    } else if (s.kind === 'radio') consider({ kind: 'special', id: s.id, label: s.done ? 'Radio — static' : 'Listen to the radio', hold: 0, x: s.x, y: s.y })
    else if (s.kind === 'remains' && !s.done) consider({ kind: 'special', id: s.id, label: 'Absorb the soul', hold: 3, x: s.x, y: s.y })
    else if (s.kind === 'well') {
      const has = countItem(p.inv, 'glass') > 0
      consider({ kind: 'special', id: s.id, label: has ? 'Draw water from the well' : 'Well — needs an empty bottle', hold: has ? 0.6 : 0, x: s.x, y: s.y, blocked: has ? undefined : 'You need an empty Glass Bottle.' })
    } else if (s.kind === 'guide' && !s.done) consider({ kind: 'special', id: s.id, label: 'Take the Field Survival Guide', hold: 0, x: s.x, y: s.y })
    else if (s.kind === 'egg' && !s.done) consider({ kind: 'special', id: s.id, label: EGG_LABEL[s.data] ?? 'Look closer', hold: 0.4, x: s.x, y: s.y })
  }
  // People.
  for (const n of w.npcs) {
    if (n.vendor) consider({ kind: 'npc', id: n.id, label: `Trade with ${n.name}`, hold: 0, x: n.x, y: n.y - 6 })
    else if (n.state === 'waiting') consider({ kind: 'npc', id: n.id, label: `Lead ${n.name} to the Hearth`, hold: 0, x: n.x, y: n.y - 6 })
    else if (n.recruited) consider({ kind: 'npc', id: n.id, label: `Talk to ${n.name}`, hold: 0, x: n.x, y: n.y - 6 })
  }
  // Downed teammates.
  w.players.forEach((o, i) => {
    if (o !== p && o.state === 'downed') consider({ kind: 'revive', id: i, label: `Revive ${o.name}`, hold: 3 / (1 + 0.3 * (p.skills.medic_revive ?? 0)), x: o.x, y: o.y })
  })
  // Places to hide.
  for (const c of w.containers) if (c.kind === 'locker' && c.searched) consider({ kind: 'hide', id: c.id, label: 'Hide in the locker', hold: 0, x: c.x, y: c.y })
  w.decor.forEach((d, i) => {
    if (d.kind === 'wardrobe' || d.kind === 'closet') consider({ kind: 'hide', id: -1 - i, label: `Hide in the ${d.kind}`, hold: 0, x: d.x, y: d.y })
  })
  for (const st of w.structures) {
    const def = STRUCTURES[st.def]
    const x = st.tx * TILE + 8
    const y = st.ty * TILE + 8
    const raw = countItem(p.inv, 'raw_meat')
    if (raw > 0 && st.lit && (def.kind === 'hearth' || def.id === 'brazier')) {
      consider({ kind: 'structure', id: st.id, label: `Cook raw meat (${raw})`, hold: 1.4, x, y })
      continue
    }
    if (def.kind === 'hearth') {
      const wood = countItem(p.inv, 'wood')
      if (!st.lit) consider({ kind: 'structure', id: st.id, label: wood >= 5 ? 'Light the Hearth (5 wood)' : `Light the Hearth — needs 5 wood (${wood})`, hold: wood >= 5 ? 1.2 : 0, x, y, blocked: wood >= 5 ? undefined : 'Not enough wood.' })
      else if (st.hp < st.maxHp) consider({ kind: 'structure', id: st.id, label: wood > 0 ? 'Feed the Hearth (wood)' : 'The Hearth needs wood', hold: wood > 0 ? 0.8 : 0, x, y, blocked: wood > 0 ? undefined : 'No wood.' })
      else consider({ kind: 'structure', id: st.id, label: 'The Hearth burns', hold: 0, x, y, blocked: 'It is warm. For now.' })
      continue
    }
    if (st.hp < st.maxHp * 0.98) {
      consider({ kind: 'structure', id: st.id, label: `Repair ${def.name}`, hold: 1.4 / (1 + 0.3 * (p.skills.eng_repair ?? 0)), x, y })
      continue
    }
    const label =
      def.kind === 'door' ? (st.open ? 'Close gate' : 'Open gate')
      : def.kind === 'storage' ? 'Open chest'
      : def.kind === 'station' ? `Use ${def.name}`
      : def.kind === 'bed' ? 'Rest (restores Sanity)'
      : def.kind === 'board' ? 'Read the notice board'
      : def.kind === 'turret' ? `Load ${def.name} (${st.ammo})`
      : def.kind === 'water' ? (st.ammo > 0 ? `Fill a bottle (${st.ammo} clean)` : 'Rain collector — empty')
      : null
    if (label) consider({ kind: 'structure', id: st.id, label, hold: def.kind === 'bed' ? 2 : 0, x, y })
  }
  return best
}

function completeInteraction(w: World, p: Player, f: Focus) {
  if (f.blocked) {
    emit(w, { type: 'toast', text: f.blocked })
    emit(w, { type: 'sound', name: 'click', x: p.x, y: p.y, vol: 0.4 })
    return
  }
  switch (f.kind) {
    case 'container': {
      const c = w.containers.find((o) => o.id === f.id)
      if (!c) return
      c.searched = true
      stat(w, 'searched')
      const extraChance = 0.15 * (p.skills.scav_loot ?? 0)
      if (w.rng.chance(extraChance)) c.items.push({ item: w.rng.pick(['scrap', 'cloth', 'wood', 'alcohol']), count: 1 })
      const found: string[] = []
      for (const st of c.items) {
        const left = addStack(p.inv, { ...st })
        found.push(`${ITEMS[st.item]?.name ?? st.item}${st.count > 1 ? ` ×${st.count}` : ''}`)
        if (left > 0) w.pickups.push({ id: w.nextId++, x: c.x, y: c.y + 6, stack: { ...st, count: left }, t: 0 })
        onAcquire(w, p, st.item)
      }
      c.items = []
      emit(w, { type: 'toast', text: found.length ? 'Found' : 'Nothing. Only the smell of someone.', sub: found.join(' · ') })
      emit(w, { type: 'synth', name: 'rummage', x: c.x, y: c.y })
      noise(w, c.x, c.y, 40, p.id)
      return
    }
    case 'door': {
      const d = w.doors.find((o) => o.id === f.id)
      if (!d) return
      // Never close a door on someone.
      const i = w.grid.idx(d.tx, d.ty)
      if (d.open) {
        const occupied = [...w.players, ...w.enemies.filter((e) => e.ai !== 'dead')].some((o) => Math.floor(o.x / TILE) === d.tx && Math.floor(o.y / TILE) === d.ty)
        if (occupied) return
        d.open = false
        w.grid.dyn[i]++
        w.grid.dynOpaque[i]++
      } else {
        d.open = true
        if (w.grid.dyn[i] > 0) w.grid.dyn[i]--
        if (w.grid.dynOpaque[i] > 0) w.grid.dynOpaque[i]--
        if (d.lock === 'chapel_key') emit(w, { type: 'toast', text: 'The chapel door gives.', sub: 'Inside, something is still ringing.' })
      }
      emit(w, { type: 'sound', name: 'door', x: d.tx * TILE, y: d.ty * TILE, vol: 0.6 })
      noise(w, d.tx * TILE + 8, d.ty * TILE + 8, 70, p.id)
      return
    }
    case 'node': {
      const n = w.nodes.find((o) => o.id === f.id)
      if (!n || n.left <= 0) return
      gatherNode(w, p, n.id)
      return
    }
    case 'special': {
      const s = w.specials.find((o) => o.id === f.id)
      if (!s) return
      if (s.kind === 'note') {
        readLore(w, p, s.data)
      } else if (s.kind === 'radio') {
        playRadio(w, s)
      } else if (s.kind === 'deed') {
        emit(w, { type: 'deed', id: Number(s.data) })
      } else if (s.kind === 'bell') {
        const err = ringBell(w, p)
        if (err) emit(w, { type: 'toast', text: err })
      } else if (s.kind === 'generator') {
        removeItem(p.inv, 'fuse', 1)
        s.done = true
        w.flags.power = true
        emit(w, { type: 'toast', text: 'The generator coughs alive.', sub: 'Somewhere north, a bulkhead unseals. The lights come up in the wrong order.' })
        emit(w, { type: 'sound', name: 'static', x: s.x, y: s.y, vol: 0.9 })
        noise(w, s.x, s.y, 600, p.id)
        fire(w, 'power_on')
      } else if (s.kind === 'shrine') {
        removeItem(p.inv, 'soul_fragment', 3)
        s.done = true
        readLore(w, p, 'choir_shrine')
        bindSoul(w, p, 'choir')
        fire(w, 'shrine_found')
      } else if (s.kind === 'remains') {
        s.done = true
        bindSoul(w, p, s.data)
      } else if (s.kind === 'well') {
        const err = fillBottle(w, p, false)
        if (err) emit(w, { type: 'toast', text: err })
      } else if (s.kind === 'guide') {
        takeGuide(w, p, s)
      } else if (s.kind === 'egg') {
        interactEgg(w, p, s)
      }
      return
    }
    case 'water': {
      const err = fillBottle(w, p, false)
      if (err) emit(w, { type: 'toast', text: err })
      return
    }
    case 'structure': {
      const st = w.structures.find((o) => o.id === f.id)
      if (!st) return
      const def = STRUCTURES[st.def]
      if (f.label.startsWith('Cook')) {
        const n = countItem(p.inv, 'raw_meat')
        removeItem(p.inv, 'raw_meat', n)
        const left = addItem(p.inv, 'cooked_meat', n)
        if (left > 0) w.pickups.push({ id: w.nextId++, x: p.x, y: p.y, stack: { item: 'cooked_meat', count: left }, t: 0 })
        emit(w, { type: 'toast', text: `Cooked ${n} meat.`, sub: 'It smells almost normal.' })
        emit(w, { type: 'synth', name: 'fire', x: st.tx * TILE + 8, y: st.ty * TILE + 8, vol: 0.4 })
        return
      }
      if (def.kind === 'hearth') {
        if (!st.lit) {
          removeItem(p.inv, 'wood', 5)
          st.lit = true
          st.hp = st.maxHp
          emit(w, { type: 'sound', name: 'choose', x: st.tx * TILE, y: st.ty * TILE, vol: 0.7 })
          if (!w.flags.ev_hearth_lit) {
            emit(w, { type: 'toast', text: 'The Hearth catches.', sub: 'Light holds the mind together. The night will come for it.' })
            w.clock.running = true
            w.clock.t = 40
            p.spawn = { x: st.tx * TILE + 8, y: st.ty * TILE + 30 }
          } else emit(w, { type: 'toast', text: 'The Hearth burns again.' })
          fire(w, 'hearth_lit')
        } else {
          const n = Math.min(countItem(p.inv, 'wood'), Math.ceil((st.maxHp - st.hp) / 40))
          removeItem(p.inv, 'wood', n)
          st.hp = Math.min(st.maxHp, st.hp + n * 40)
        }
        return
      }
      if (st.hp < st.maxHp * 0.98) {
        // Repair: costs about a quarter of the build cost, free with Make It Hold rank 2.
        const free = (p.skills.eng_repair ?? 0) >= 2
        const cost = Object.fromEntries(Object.entries(def.cost).filter(([k]) => ITEMS[k]?.kind === 'resource').map(([k, v]) => [k, Math.max(1, Math.ceil(v / 4))]))
        if (!free && !Object.entries(cost).every(([k, v]) => countItem(p.inv, k) >= v)) {
          emit(w, { type: 'toast', text: 'Not enough materials to repair.', sub: Object.entries(cost).map(([k, v]) => `${ITEMS[k].name} ×${v}`).join(' · ') })
          return
        }
        if (!free) for (const [k, v] of Object.entries(cost)) removeItem(p.inv, k, v)
        st.hp = st.maxHp
        emit(w, { type: 'synth', name: 'hammer', x: st.tx * TILE + 8, y: st.ty * TILE + 8 })
        return
      }
      if (def.kind === 'door') {
        if (st.open) {
          const occupied = [...w.players, ...w.enemies.filter((e) => e.ai !== 'dead')].some((o) => Math.floor(o.x / TILE) === st.tx && Math.floor(o.y / TILE) === st.ty)
          if (occupied) return
        }
        st.open = !st.open
        setStructureSolid(w, st, !st.open)
        emit(w, { type: 'sound', name: 'door', x: st.tx * TILE, y: st.ty * TILE, vol: 0.5, rate: 0.8 })
      } else if (def.kind === 'water') {
        if (st.ammo <= 0) emit(w, { type: 'toast', text: 'The barrel is dry.', sub: 'It fills slowly on its own — faster in a storm.' })
        else {
          const err = fillBottle(w, p, true)
          if (err) emit(w, { type: 'toast', text: err })
          else st.ammo--
        }
      } else if (def.kind === 'board') {
        emit(w, { type: 'board' })
      } else if (def.kind === 'storage') {
        emit(w, { type: 'open', panel: 'chest', id: st.id })
      } else if (def.kind === 'station') {
        emit(w, { type: 'open', panel: 'craft' })
      } else if (def.kind === 'bed') {
        const danger = w.enemies.some((e) => e.ai !== 'dead' && e.ai !== 'dormant' && dist(e.x, e.y, p.x, p.y) < 180)
        if (danger) {
          emit(w, { type: 'toast', text: 'You cannot rest with something this close.' })
          return
        }
        p.sanity = Math.min(100, p.sanity + 45)
        p.hp = Math.min(p.maxHp, p.hp + 20)
        p.spawn = { x: st.tx * TILE + 8, y: st.ty * TILE + 8 }
        emit(w, { type: 'toast', text: 'You rest. Your dreams have someone else in them.', sub: 'Sanity restored. You will wake here.' })
      } else if (def.kind === 'turret') {
        const res = def.turret!.ammo ?? def.turret!.energy!
        const have = countItem(p.inv, res)
        if (have === 0) {
          emit(w, { type: 'toast', text: `No ${ITEMS[res].name} to load.` })
          return
        }
        const n = Math.min(have, def.turret!.energy ? 5 : 120)
        removeItem(p.inv, res, n)
        st.ammo += def.turret!.energy ? n * 6 : n
        emit(w, { type: 'synth', name: 'reload', x: st.tx * TILE + 8, y: st.ty * TILE + 8 })
      }
      return
    }
    case 'npc': {
      const n = w.npcs.find((o) => o.id === f.id)
      if (!n) return
      if (n.vendor) emit(w, { type: 'shop', vendor: n.vendor })
      else if (n.state === 'waiting') leadNpc(w, p, n.id)
      else emit(w, { type: 'npcmenu', id: n.id })
      return
    }
    case 'revive': {
      const o = w.players[f.id]
      if (!o || o.state !== 'downed') return
      o.state = 'normal'
      o.hp = Math.round(o.maxHp * 0.4)
      o.iframes = 1.5
      o.anim.play('idle', { force: true })
      stat(w, 'revives')
      giveXp(w, p, 25)
      emit(w, { type: 'toast', text: `${p.name} pulls ${o.name} back up.` })
      return
    }
    case 'hide': {
      p.hide = { x: f.x, y: f.y, fromX: p.x, fromY: p.y, label: f.label.replace('Hide in ', ''), watched: w.enemies.some((e) => e.targetPlayer === p.id && (e.ai === 'hunt' || e.ai === 'windup') && dist(e.x, e.y, p.x, p.y) < 140 && e.lostT < 0.5) }
      p.state = 'hidden'
      p.x = f.x
      p.y = f.y + 2
      p.flashlight.on = false
      emit(w, { type: 'sound', name: 'door', x: f.x, y: f.y, vol: 0.4, rate: 1.4 })
      emit(w, { type: 'toast', text: `You hide in the ${p.hide.label}.`, sub: 'Hold your breath. Press E to come out.' })
      stat(w, 'hid')
      return
    }
    default:
      return
  }
}

export function gatherNode(w: World, p: Player, id: number) {
  const n = w.nodes.find((o) => o.id === id)
  if (!n || n.left <= 0) return
  n.left--
  const table: Record<string, [string, number][]> = {
    deadtree: [['wood', 2]],
    fence: [['wood', 2], ['scrap', 1]],
    scrap: [['scrap', 2], ['parts', 0.3], ['electronics', 0.12], ['glass', 0.25]],
    stone: [['stone', 2], ['scrap', 0.2], ['w_rock', 0.5]],
    bones: [['bone', 1], ['cloth', 0.4]],
    herb: [['herbs', 2]],
  }
  const got: string[] = []
  for (const [item, amt] of table[n.kind] ?? []) {
    const k = amt >= 1 ? amt : w.rng.chance(amt) ? 1 : 0
    if (k > 0) {
      const left = addItem(p.inv, item, k)
      if (left > 0) w.pickups.push({ id: w.nextId++, x: n.x, y: n.y, stack: { item, count: left }, t: 0 })
      got.push(`${ITEMS[item].name} +${k}`)
    }
  }
  stat(w, 'gathered')
  emit(w, { type: 'synth', name: n.kind === 'stone' ? 'stone' : n.kind === 'scrap' ? 'metal' : 'wood', x: n.x, y: n.y })
  emit(w, { type: 'toast', text: got.join(' · ') || 'Nothing useful.' })
  noise(w, n.x, n.y, 80, p.id)
}

function bindSoul(w: World, p: Player, soulId: string) {
  const soul = SOULS[soulId]
  if (!soul) return
  if (!p.souls.includes(soulId)) p.souls.push(soulId)
  p.soul = soulId
  w.flags.soul_any = true
  w.flags[`soul_${soulId}`] = true
  p.state = 'absorb'
  p.stateT = 2.2
  p.anim.play('absorb', { force: true })
  emit(w, { type: 'flash', color: '150,110,210', amount: 0.6 })
  emit(w, { type: 'sound', name: 'whisper', x: p.x, y: p.y, vol: 0.9, rate: 0.7 })
  emit(w, { type: 'toast', text: `${soul.name} is bound to you.`, sub: `Q — ${soul.ability}: ${soul.abilityDesc}` })
  p.sanity = Math.max(0, p.sanity - 10)
  giveXp(w, p, 100)
  fire(w, 'soul_absorbed')
}

/** Called whenever an item enters a player's inventory. */
export function onAcquire(w: World, p: Player, item: string) {
  if (item === 'flashlight' && !p.flashlight.has) {
    p.flashlight.has = true
    p.flashlight.on = true
    removeItem(p.inv, 'flashlight', 1)
    emit(w, { type: 'toast', text: 'Signal Torch', sub: 'F toggles the beam. Batteries run down. The dark costs Sanity.' })
    fire(w, 'got_flashlight')
  }
  if (item === 'fuse') fire(w, 'got_fuse')
  if (item === 'chapel_key') fire(w, 'got_chapel_key')
  if (item.startsWith('splinter_')) {
    fire(w, `got_${item}`)
    emit(w, { type: 'event', name: ITEMS[item].name, text: 'One more piece of the bell. Bring them all to the chapel.' })
  }
  if (item === 'scrip') {
    const n = countItem(p.inv, 'scrip')
    removeItem(p.inv, 'scrip', n)
    p.scrip += n
    stat(w, 'scrip_earned', n)
  }
}

// ——— Per-tick update ———

export function updatePlayer(w: World, p: Player, cmd: PlayerCommand, dt: number) {
  p.cooldown = Math.max(0, p.cooldown - dt)
  p.attackBuf = Math.max(0, (p.attackBuf ?? 0) - dt)
  p.interactBuf = Math.max(0, (p.interactBuf ?? 0) - dt)
  p.scareCd = Math.max(0, (p.scareCd ?? 0) - dt)
  p.emoteT = Math.max(0, (p.emoteT ?? 0) - dt)
  // A click during recovery is held until the weapon is ready again (up to 0.65 s).
  if (cmd.attackPressed) p.attackBuf = Math.max(0.3, Math.min(0.65, p.cooldown + 0.1))
  if (cmd.interactPressed) p.interactBuf = 0.3
  p.iframes = Math.max(0, p.iframes - dt)
  p.hurtT = Math.max(0, p.hurtT - dt)
  p.soulCd = Math.max(0, p.soulCd - dt)
  p.resonanceT = Math.max(0, p.resonanceT - dt)
  p.noise = Math.max(0, p.noise - dt * 200)
  const events = p.anim.update(dt)

  if (p.state === 'dead') {
    p.respawnT -= dt
    if (p.respawnT <= 0) respawn(w, p)
    return
  }
  if (p.state === 'absorb') {
    p.stateT -= dt
    if (p.stateT <= 0) {
      p.state = 'normal'
      p.anim.play('idle', { force: true })
    }
    return
  }
  if (p.state === 'downed') {
    updateDowned(w, p, cmd, dt)
    return
  }
  if (p.state === 'possessed') {
    updatePossessed(w, p, cmd, dt)
    return
  }
  if (p.state === 'hidden') {
    const h = p.hide
    p.sanity = Math.max(0, p.sanity - dt * 0.25 * (1 - 0.35 * (p.skills.warden_hide ?? 0)))
    p.stamina = Math.min(p.maxStamina, p.stamina + 20 * dt)
    p.anim.play('crouch')
    p.anim.speed = 0
    if (cmd.interactPressed || !h) {
      p.state = 'normal'
      if (h) {
        p.x = h.fromX
        p.y = h.fromY
      }
      p.hide = null
      p.interactBuf = 0
      emit(w, { type: 'sound', name: 'door', x: p.x, y: p.y, vol: 0.4, rate: 1.4 })
    }
    return
  }
  if (p.state === 'stunned') {
    p.stunT -= dt
    if (p.stunT <= 0) p.state = 'normal'
    return
  }

  p.facing = Math.atan2(cmd.aimY - p.y, cmd.aimX - p.x)
  p.aim = { x: cmd.aimX, y: cmd.aimY }

  // Hotbar.
  if (cmd.hotbar !== null && p.state === 'normal' && cmd.hotbar < (p.hotbarSize ?? HOTBAR_SIZE)) selectSlot(p, cmd.hotbar)
  const hb = p.hotbarSize ?? HOTBAR_SIZE
  if (cmd.hotbarCycle !== 0 && p.state === 'normal') selectSlot(p, (p.selected + cmd.hotbarCycle + hb) % hb)

  // Torch.
  if (cmd.flashlight && p.flashlight.has) {
    if (p.flashlight.battery <= 0) emit(w, { type: 'toast', text: 'The torch is dead.', sub: 'Use a Battery Cell from your inventory.' })
    else p.flashlight.on = !p.flashlight.on
    emit(w, { type: 'sound', name: 'click', x: p.x, y: p.y, vol: 0.4 })
  }
  if (p.flashlight.on) {
    p.flashlight.battery = Math.max(0, p.flashlight.battery - dt * 0.55)
    if (p.flashlight.battery <= 0) {
      p.flashlight.on = false
      emit(w, { type: 'toast', text: 'The torch gutters out.' })
    }
  }

  if (cmd.ability && p.state === 'normal') useAbility(w, p)

  const weapon = weaponFor(selectedWeaponId(p))
  const stack = selectedStack(p)
  const itemDef = stack ? ITEMS[stack.item] : null

  // ——— State machine ———
  if (p.state === 'dodge') {
    p.stateT -= dt
    const res = w.grid.move(p.x, p.y, p.r, p.dodgeDir.x * 230 * dt, p.dodgeDir.y * 230 * dt)
    p.x = res.x
    p.y = res.y
    if (p.stateT <= 0) p.state = 'normal'
    handleAnimEvents(w, p, events, weapon)
    return
  }
  if (p.state === 'attack') {
    handleAnimEvents(w, p, events, weapon)
    if (weapon.kind === 'melee' && p.attackBuf > 0 && p.cooldown <= 0 && p.anim.frame > weapon.hitFrame) {
      p.state = 'normal'
      return
    }
    if (p.anim.finished || (p.anim.anim !== 'attack' && p.anim.anim !== 'heavy' && p.anim.anim !== 'throw' && p.anim.anim !== 'shoot')) p.state = 'normal'
    // Slight drift while swinging.
    const res = w.grid.move(p.x, p.y, p.r, cmd.moveX * 20 * dt, cmd.moveY * 20 * dt)
    p.x = res.x
    p.y = res.y
    return
  }
  if (p.state === 'reload') {
    p.reloadT -= dt
    handleAnimEvents(w, p, events, weapon)
    if (p.reloadT <= 0) finishReload(w, p)
    moveBody(w, p, cmd, dt, 0.5)
    return
  }
  if (p.state === 'use') {
    p.useT -= dt
    moveBody(w, p, cmd, dt, 0.4)
    if (p.useT <= 0) finishUse(w, p)
    return
  }

  // Normal state.
  p.aiming = cmd.aim && weapon.kind !== 'melee'
  p.blocking = cmd.aim && weapon.kind === 'melee' && p.stamina > 0
  moveBody(w, p, cmd, dt, 1)
  handleAnimEvents(w, p, events, weapon)

  // Dodge.
  if (cmd.dodge && p.stamina >= 18) {
    const mx = cmd.moveX || Math.cos(p.facing)
    const my = cmd.moveY || Math.sin(p.facing)
    const l = Math.hypot(mx, my) || 1
    p.dodgeDir = { x: mx / l, y: my / l }
    p.state = 'dodge'
    p.stateT = 0.3
    p.iframes = 0.28
    p.stamina -= 18
    p.anim.play('dodge', { force: true, restart: true })
    emit(w, { type: 'synth', name: 'dodge', x: p.x, y: p.y })
    noise(w, p.x, p.y, 50, p.id)
    return
  }

  // Use a consumable from the hotbar.
  if (itemDef && itemDef.kind === 'consumable' && cmd.attackPressed) {
    beginUse(w, p, p.selected)
    return
  }

  // Attacks.
  if (weapon.kind === 'melee') {
    const swing = (heavy: boolean) => {
      p.state = 'attack'
      p.stamina = Math.max(0, p.stamina - weapon.staminaCost * (heavy ? 1.8 : 1))
      // Exhausted swings are slower, never refused.
      const tired = p.stamina <= 0 ? 1.35 : 1
      p.cooldown = weapon.cooldown * (heavy ? 1.5 : 1) * tired
      p.anim.play(heavy || weapon.anim === 'heavy' ? 'heavy' : 'attack', { force: true, restart: true, speed: (heavy ? 1.05 : 1.3) / tired })
      emit(w, { type: 'synth', name: weapon.sound === 'founder' ? 'founder' : heavy ? 'swing_heavy' : 'swing', x: p.x, y: p.y })
      if (weapon.sound === 'founder') emit(w, { type: 'chips', x: p.x + Math.cos(p.facing) * 10, y: p.y - 8 + Math.sin(p.facing) * 6, color: '#ffb050', n: 7 })
      p.pendingHeavy = heavy
      p.attackBuf = 0
    }
    if (p.attackBuf > 0 && !p.blocking && p.cooldown <= 0) {
      swing(false)
      p.heavyCharge = 0.001
      return
    }
    // Keep holding after a swing to wind up a heavy blow.
    if (cmd.attack && !p.blocking && p.heavyCharge > 0) {
      p.heavyCharge += dt
      if (p.heavyCharge >= 0.5 && p.cooldown <= 0) {
        p.heavyCharge = 0
        swing(true)
        return
      }
    }
    if (!cmd.attack) p.heavyCharge = 0
  } else if (weapon.kind === 'ranged') {
    if (cmd.reload) startReload(w, p)
    const auto = weapon.id === 'nailgun'
    const trigger = auto ? cmd.attack : p.attackBuf > 0
    if (trigger && p.cooldown <= 0 && stack) {
      p.attackBuf = 0
      if (weapon.fuel) {
        if (countItem(p.inv, weapon.fuel.item) < weapon.fuel.perUse) {
          emit(w, { type: 'toast', text: 'The lantern needs soul fragments.' })
          p.cooldown = 0.5
        } else {
          removeItem(p.inv, weapon.fuel.item, weapon.fuel.perUse)
          fireWeapon(w, p, weapon.id)
        }
      } else if ((stack.loaded ?? 0) > 0) {
        stack.loaded = (stack.loaded ?? 0) - 1
        fireWeapon(w, p, weapon.id)
      } else {
        emit(w, { type: 'synth', name: 'empty', x: p.x, y: p.y })
        p.cooldown = 0.3
        startReload(w, p)
      }
    }
    if (p.aiming && p.state === 'normal' && p.anim.anim !== 'shoot') p.anim.play('aim')
  } else if (weapon.kind === 'thrown') {
    if (p.attackBuf > 0 && p.cooldown <= 0 && stack) {
      p.attackBuf = 0
      p.state = 'attack'
      p.cooldown = weapon.cooldown
      p.anim.play('throw', { force: true, restart: true })
      p.throwAt = { x: cmd.aimX, y: cmd.aimY }
    }
  }

  // Interaction.
  const focus = findFocus(w, p)
  if (focus) {
    if (focus.hold === 0 || focus.blocked) {
      if (p.interactBuf > 0) {
        p.interactBuf = 0
        completeInteraction(w, p, focus)
      }
      p.interactT = 0
    } else if (cmd.interact) {
      if (p.interactId !== `${focus.kind}:${focus.id}`) {
        p.interactId = `${focus.kind}:${focus.id}`
        p.interactT = 0
      }
      p.interactT += dt
      if (p.anim.anim !== 'interact') p.anim.play('interact')
      if (focus.kind === 'special' && focus.label.startsWith('Repair generator') && Math.floor(p.interactT * 2) !== Math.floor((p.interactT - dt) * 2)) {
        noise(w, focus.x, focus.y, 320, p.id)
        emit(w, { type: 'synth', name: 'hammer', x: focus.x, y: focus.y, vol: 1 })
      }
      if (p.interactT >= focus.hold) {
        p.interactT = 0
        p.interactId = null
        completeInteraction(w, p, focus)
      }
    } else {
      p.interactT = 0
      p.interactId = null
    }
  } else {
    p.interactT = 0
    p.interactId = null
  }

  // Walking over loose items picks them up.
  for (const pk of w.pickups) {
    if (pk.t < 0.4) continue
    if (dist(pk.x, pk.y, p.x, p.y) < 12) {
      const left = addStack(p.inv, { ...pk.stack })
      if (left < pk.stack.count) {
        emit(w, { type: 'synth', name: 'pickup', x: p.x, y: p.y })
        emit(w, { type: 'toast', text: `${ITEMS[pk.stack.item]?.name ?? pk.stack.item}${pk.stack.count - left > 1 ? ` ×${pk.stack.count - left}` : ''}` })
        onAcquire(w, p, pk.stack.item)
      }
      pk.stack.count = left
    }
  }
  w.pickups = w.pickups.filter((pk) => pk.stack.count > 0)

  // Zone transitions.
  const zone = w.grid.zoneAt(p.x, p.y)
  if (zone !== Zone.FACILITY && !w.flags.ev_surface) {
    fire(w, 'surface')
    emit(w, { type: 'toast', text: 'Ashen Vale', sub: 'The sky is the colour of a healed scar. Something is ringing in the north.' })
  }
}

function selectSlot(p: Player, i: number) {
  if (i === p.selected) return
  p.selected = i
  p.heavyCharge = 0
  p.anim.play('idle')
}

function moveBody(w: World, p: Player, cmd: PlayerCommand, dt: number, mult: number) {
  const moving = Math.hypot(cmd.moveX, cmd.moveY) > 0.1
  p.crouching = cmd.crouch
  p.sprinting = cmd.sprint && moving && !p.crouching && p.stamina > 1 && !p.aiming && !p.blocking
  const overweight = carriedWeight(p.inv) > carryLimit(p) ? 0.75 : 1
  let speed = p.crouching ? 34 : p.sprinting ? 118 : 68
  if (p.aiming || p.blocking) speed = 42
  const tile = w.grid.get(Math.floor(p.x / TILE), Math.floor(p.y / TILE))
  if (p.slowT > 0) {
    p.slowT -= dt
    speed *= 0.5
  }
  speed *= (TILE_SLOW[tile] ?? 1) * overweight * mult
  if (p.sanity < 20 && w.rng.chance(dt * 0.6)) speed *= 0.4 // Delirium stumbles.
  const res = w.grid.move(p.x, p.y, p.r, cmd.moveX * speed * dt, cmd.moveY * speed * dt)
  p.vx = (res.x - p.x) / Math.max(dt, 1e-4)
  p.vy = (res.y - p.y) / Math.max(dt, 1e-4)
  p.x = res.x
  p.y = res.y
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - 20 * dt)
  else if (p.state === 'normal') p.stamina = Math.min(p.maxStamina, p.stamina + (moving ? 14 : 24) * dt)

  if (p.state === 'normal' && p.anim.anim !== 'hurt' && p.anim.anim !== 'shoot') {
    const anim = !moving ? (p.aiming ? 'aim' : p.blocking ? 'block' : p.crouching ? 'crouch' : 'idle') : p.crouching ? 'crouch' : p.sprinting ? 'run' : p.aiming ? 'aim' : 'walk'
    if (p.anim.anim !== 'interact' || moving) p.anim.play(anim)
    if (anim === 'crouch') p.anim.speed = moving ? 1 : 0
  }
}

function handleAnimEvents(w: World, p: Player, events: string[], weapon: ReturnType<typeof weaponFor>) {
  for (const ev of events) {
    if (ev === 'step' || ev === 'softstep') {
      const tile = w.grid.get(Math.floor(p.x / TILE), Math.floor(p.y / TILE))
      const quiet = p.soul === 'hollow' || p.souls.includes('hollow') ? 0.6 : 1
      const r = (ev === 'softstep' ? 14 : p.sprinting ? 150 : 60) * quiet
      noise(w, p.x, p.y, r, p.id)
      p.noise = Math.max(p.noise, r)
      emit(w, { type: 'synth', name: 'step', x: p.x, y: p.y, vol: ev === 'softstep' ? 0.15 : p.sprinting ? 0.5 : 0.3, material: TILE_MATERIAL[tile] ?? 'dirt' })
    } else if (ev === 'hit') {
      const heavy = p.pendingHeavy || weapon.anim === 'heavy'
      const hit = meleeSweep(w, p, weapon, heavy)
      if (hit) emit(w, { type: 'synth', name: 'impact', x: p.x + Math.cos(p.facing) * 14, y: p.y + Math.sin(p.facing) * 14 })
      // Melee also harvests: strip dead trees, break stone, chop living trees.
      const sx = p.x + Math.cos(p.facing) * 14
      const sy = p.y + Math.sin(p.facing) * 14
      let worked = false
      for (const n of w.nodes) {
        if (n.left > 0 && n.kind !== 'herb' && dist(n.x, n.y, sx, sy) < 16) {
          gatherNode(w, p, n.id)
          emit(w, { type: 'chips', x: n.x, y: n.y - 4, color: n.kind === 'stone' ? '#8a877d' : n.kind === 'scrap' ? '#9a9a92' : n.kind === 'bones' ? '#ddd3bb' : '#8a6a45', n: 6 })
          worked = true
          break
        }
      }
      if (!hit && !worked) worked = chopAt(w, p, sx, sy, weapon.id)
      // The Ghost Girl keeps score of wild swings with something right there.
      if (!hit && !worked && w.enemies.some((e) => e.ai !== 'dead' && e.ai !== 'dormant' && e.ai !== 'hidden' && dist(e.x, e.y, p.x, p.y) < 60)) {
        p.mistakes.miss = (p.mistakes.miss ?? 0) + 1
      }
      const s = selectedStack(p)
      if (hit && s && s.durability !== undefined) {
        s.durability -= heavy ? 2 : 1
        if (s.durability <= 0) {
          emit(w, { type: 'toast', text: `${ITEMS[s.item].name} breaks.` })
          emit(w, { type: 'synth', name: 'break', x: p.x, y: p.y })
          p.inv[p.selected] = null
        }
      }
    } else if (ev === 'release') {
      const target = p.throwAt ?? { x: p.x + Math.cos(p.facing) * 80, y: p.y + Math.sin(p.facing) * 80 }
      throwItem(w, p, weapon.id, target.x, target.y)
    } else if (ev === 'click') {
      emit(w, { type: 'synth', name: 'reload', x: p.x, y: p.y, vol: 0.4 })
    }
  }
}

function fireWeapon(w: World, p: Player, weaponId: string) {
  const weapon = weaponFor(weaponId)
  p.state = 'normal'
  p.cooldown = weapon.cooldown
  p.anim.play('shoot', { force: true, restart: true })
  const pellets = weapon.pellets ?? 1
  const steady = 1 - 0.2 * (p.skills.hunter_guns ?? 0)
  const spread = (weapon.spread ?? 0) * (p.aiming ? 0.45 : 1) * steady * (p.sanity < 20 ? 1.6 : 1)
  const dmg = weapon.damage * (1 + 0.1 * (p.skills.hunter_guns ?? 0))
  const speed = weapon.projectileSpeed ?? 600
  for (let i = 0; i < pellets; i++) {
    const a = p.facing + (w.rng.next() - 0.5) * spread * 2
    w.projectiles.push({
      x: p.x + Math.cos(p.facing) * 8,
      y: p.y - AIM_H + Math.sin(p.facing) * 8,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      damage: dmg,
      type: weapon.damageType,
      owner: 'player',
      ownerId: p.id,
      life: weapon.range / speed,
      knockback: weapon.knockback,
    })
  }
  emit(w, { type: 'muzzle', x: p.x + Math.cos(p.facing) * 10, y: p.y - 6 + Math.sin(p.facing) * 10, angle: p.facing })
  emit(w, { type: 'synth', name: weapon.sound, x: p.x, y: p.y, vol: 0.9 })
  if (weapon.sound === 'gunshot' || weapon.sound === 'shotgun') emit(w, { type: 'shake', amount: weapon.sound === 'shotgun' ? 5 : 3 })
  noise(w, p.x, p.y, weapon.noise, p.id)
  p.noise = Math.max(p.noise, weapon.noise)
}

function throwItem(w: World, p: Player, weaponId: string, tx: number, ty: number) {
  const weapon = weaponFor(weaponId)
  const s = selectedStack(p)
  if (!s) return
  s.count--
  if (s.count <= 0) p.inv[p.selected] = null
  const d = Math.min(weapon.range, dist(p.x, p.y, tx, ty))
  const a = Math.atan2(ty - p.y, tx - p.x)
  const speed = weapon.projectileSpeed ?? 260
  w.projectiles.push({
    x: p.x,
    y: p.y - 6,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    damage: weapon.damage,
    type: weapon.damageType,
    owner: 'player',
    ownerId: p.id,
    life: d / speed,
    knockback: weapon.knockback,
    thrown: { weapon: weaponId, tx: p.x + Math.cos(a) * d, ty: p.y + Math.sin(a) * d },
  })
  emit(w, { type: 'synth', name: 'throw', x: p.x, y: p.y })
}

function startReload(w: World, p: Player) {
  const s = selectedStack(p)
  if (!s) return
  const weapon = weaponFor(selectedWeaponId(p))
  if (!weapon.magazine || !weapon.ammo) return
  if ((s.loaded ?? 0) >= weapon.magazine) return
  if (countItem(p.inv, weapon.ammo) === 0) {
    emit(w, { type: 'toast', text: `No ${ITEMS[weapon.ammo].name}.` })
    return
  }
  p.state = 'reload'
  p.reloadT = weapon.reloadTime ?? 1.5
  p.anim.play('reload', { force: true, restart: true })
}

function finishReload(w: World, p: Player) {
  p.state = 'normal'
  const s = selectedStack(p)
  const weapon = weaponFor(selectedWeaponId(p))
  if (!s || !weapon.magazine || !weapon.ammo) return
  const need = weapon.magazine - (s.loaded ?? 0)
  const n = Math.min(need, countItem(p.inv, weapon.ammo))
  removeItem(p.inv, weapon.ammo, n)
  s.loaded = (s.loaded ?? 0) + n
  emit(w, { type: 'synth', name: 'reload', x: p.x, y: p.y })
  p.anim.play('idle', { force: true })
}

export function beginUse(w: World, p: Player, slot: number) {
  const s = p.inv[slot]
  if (!s) return
  const def = ITEMS[s.item]
  if (!def?.use) return
  if (p.state !== 'normal' && p.state !== 'possessed') return
  if (def.use.battery && !p.flashlight.has) return
  p.state = 'use'
  p.useT = def.use.time ?? 1
  p.useSlot = slot
  p.anim.play('use', { force: true, restart: true })
  emit(w, { type: 'synth', name: 'rummage', x: p.x, y: p.y, vol: 0.4 })
}

function finishUse(w: World, p: Player) {
  p.state = 'normal'
  const s = p.inv[p.useSlot]
  if (!s) return
  const def = ITEMS[s.item]
  if (!def?.use) return
  const u = def.use
  if (u.bag) {
    const err = useBag(w, p, u.bag)
    if (err) {
      emit(w, { type: 'toast', text: err })
      p.anim.play('idle', { force: true })
      return
    }
    s.count--
    if (s.count <= 0) p.inv[p.useSlot] = null
    p.anim.play('idle', { force: true })
    return
  }
  const heal = (u.heal ?? 0) * (1 + 0.2 * (p.skills.medic_heal ?? 0))
  p.hp = Math.min(p.maxHp, p.hp + heal)
  p.sanity = clamp(p.sanity + (u.sanity ?? 0), 0, 100)
  p.stamina = Math.min(p.maxStamina, p.stamina + (u.stamina ?? 0))
  p.hunger = clamp(p.hunger + (u.hunger ?? 0), 0, 100)
  p.warmth = clamp(p.warmth + (u.warmth ?? 0), 0, 100)
  p.thirst = clamp((p.thirst ?? 100) + (u.thirst ?? 0), 0, 100)
  let sick = false
  if (u.sick && w.rng.chance(u.sick)) {
    sick = true
    p.hp = Math.max(1, p.hp - 8)
    p.sanity = clamp(p.sanity - 4, 0, 100)
    p.stamina = Math.max(0, p.stamina - 30)
    p.mistakes.dirtywater = (p.mistakes.dirtywater ?? 0) + 1
  }
  if (u.stopBleed && p.bleeding > 0) p.bleeding = 0
  if (u.battery) {
    p.flashlight.battery = Math.min(100, p.flashlight.battery + u.battery)
    p.flashlight.on = true
  }
  s.count--
  if (s.count <= 0) p.inv[p.useSlot] = null
  if (u.returns) {
    const left = addItem(p.inv, u.returns, 1)
    if (left > 0) w.pickups.push({ id: w.nextId++, x: p.x, y: p.y, stack: { item: u.returns, count: left }, t: 0 })
  }
  if (sick) emit(w, { type: 'toast', text: 'Your stomach turns.', sub: 'That water was not clean. Boil it next time.' })
  emit(w, { type: 'synth', name: 'use', x: p.x, y: p.y })
  emit(w, { type: 'toast', text: def.name, sub: [heal ? `Health +${Math.round(heal)}` : '', u.sanity ? `Sanity +${u.sanity}` : '', u.battery ? 'Torch recharged' : '', u.stamina ? 'Stamina restored' : '', u.hunger ? 'Fed' : '', u.warmth ? 'Warmer' : '', u.stopBleed ? 'Bleeding stopped' : '', (u.thirst ?? 0) > 0 ? 'Thirst quenched' : ''].filter(Boolean).join(' · ') })
  p.anim.play('idle', { force: true })
}

function useAbility(w: World, p: Player) {
  if (!p.soul) {
    emit(w, { type: 'toast', text: 'You have no soul bound to you yet.' })
    return
  }
  const soul = SOULS[p.soul]
  if (p.soulCd > 0) return
  const cdMult = 1 - 0.15 * (p.skills.occult_souls ?? 0)
  p.soulCd = soul.cooldown * cdMult
  p.sanity = Math.max(0, p.sanity - soul.sanityCost)
  if (soul.id === 'hollow') {
    // Delirium makes the power unstable.
    const angle = p.sanity < 20 && w.rng.chance(0.3) ? w.rng.range(0, Math.PI * 2) : p.facing
    for (let d = 72; d >= 12; d -= 6) {
      const tx = p.x + Math.cos(angle) * d
      const ty = p.y + Math.sin(angle) * d
      const res = w.grid.move(tx, ty, p.r, 0, 0)
      const clear = !w.grid.solidAt(tx - p.r, ty) && !w.grid.solidAt(tx + p.r, ty) && !w.grid.solidAt(tx, ty - p.r) && !w.grid.solidAt(tx, ty + p.r)
      if (clear) {
        emit(w, { type: 'flash', color: '120,90,180', amount: 0.35 })
        p.x = res.x
        p.y = res.y
        p.iframes = 0.3
        break
      }
    }
    emit(w, { type: 'sound', name: 'whisper', x: p.x, y: p.y, vol: 0.5, rate: 1.6 })
  } else if (soul.id === 'choir') {
    p.resonanceT = 8
    w.phantoms = []
    for (const e of w.enemies) if (dist(e.x, e.y, p.x, p.y) < 360) e.revealedT = 8
    emit(w, { type: 'sound', name: 'bell-hand', x: p.x, y: p.y, vol: 0.5, rate: 1.5 })
    emit(w, { type: 'flash', color: '198,162,104', amount: 0.25 })
  }
}

function updateDowned(w: World, p: Player, cmd: PlayerCommand, dt: number) {
  p.downedT -= dt
  const res = w.grid.move(p.x, p.y, p.r, cmd.moveX * 16 * dt, cmd.moveY * 16 * dt)
  p.x = res.x
  p.y = res.y
  const kit = countItem(p.inv, 'medkit') > 0 ? 'medkit' : countItem(p.inv, 'bandage') > 0 ? 'bandage' : null
  if (cmd.interact && kit) {
    p.interactT += dt
    if (p.interactT >= 4) {
      removeItem(p.inv, kit, 1)
      p.state = 'normal'
      p.hp = kit === 'medkit' ? 60 : 30
      p.interactT = 0
      p.iframes = 1.2
      p.anim.play('idle', { force: true })
      emit(w, { type: 'toast', text: 'You drag yourself up.' })
    }
  } else p.interactT = 0
  if (p.downedT <= 0) {
    p.state = 'dead'
    p.respawnT = 6
    p.anim.play('death', { force: true })
    emit(w, { type: 'toast', text: 'You die in Ashen Vale.', sub: 'Ashen Vale does not let you stay dead.' })
    emit(w, { type: 'sound', name: 'stinger', x: p.x, y: p.y, vol: 0.9 })
    stat(w, 'deaths')
  }
}

function respawn(w: World, p: Player) {
  const hearth = hearthStructure(w)
  const spawn = hearth && hearth.lit && w.flags.ev_hearth_lit ? p.spawn : p.spawn
  p.x = spawn.x
  p.y = spawn.y
  p.hp = Math.round(p.maxHp * 0.6)
  p.sanity = Math.max(30, p.sanity - 10)
  p.stamina = p.maxStamina
  p.state = 'normal'
  p.iframes = 2
  p.anim.play('idle', { force: true })
  emit(w, { type: 'toast', text: 'You wake again.', sub: 'Something put you back. It used the wrong hands.' })
}

function updatePossessed(w: World, p: Player, cmd: PlayerCommand, dt: number) {
  p.possessedT -= dt
  // Struggling shortens it.
  if (cmd.interactPressed || cmd.attackPressed) {
    p.possessedT -= 0.45
    emit(w, { type: 'shake', amount: 3 })
  }
  // Something else steers: toward the nearest structure, which it attacks.
  let target: { x: number; y: number } | null = null
  let best = 320
  for (const s of w.structures) {
    const sx = s.tx * TILE + 8
    const sy = s.ty * TILE + 8
    const d = dist(p.x, p.y, sx, sy)
    if (d < best) {
      best = d
      target = { x: sx, y: sy }
    }
  }
  if (!target) target = { x: p.x + Math.cos(w.time * 0.7) * 50, y: p.y + Math.sin(w.time * 0.9) * 50 }
  const a = Math.atan2(target.y - p.y, target.x - p.x)
  p.facing = a
  if (best > 18) {
    const res = w.grid.move(p.x, p.y, p.r, Math.cos(a) * 55 * dt, Math.sin(a) * 55 * dt)
    p.x = res.x
    p.y = res.y
    p.anim.play('possessed')
  } else if (p.cooldown <= 0) {
    const s = w.structures.find((o) => dist(o.tx * TILE + 8, o.ty * TILE + 8, p.x, p.y) < 22)
    if (s) {
      s.hp -= 10
      if (s.hp <= 0 && STRUCTURES[s.def].kind !== 'hearth') {
        s.hp = 1 // Possession damages but never finishes off a structure.
      }
      emit(w, { type: 'spark', x: s.tx * TILE + 8, y: s.ty * TILE + 8 })
      emit(w, { type: 'synth', name: 'impact', x: p.x, y: p.y })
    }
    p.cooldown = 0.8
  }
  // It calls out, revealing you.
  if (Math.floor(p.possessedT) !== Math.floor(p.possessedT + dt)) {
    noise(w, p.x, p.y, 380, p.id)
    emit(w, { type: 'sound', name: 'whisper', x: p.x, y: p.y, vol: 0.8, rate: 0.6 })
  }
  if (p.possessedT <= 0) {
    p.state = 'normal'
    p.sanity = 25
    p.anim.play('idle', { force: true })
    emit(w, { type: 'toast', text: 'You are yourself again.', sub: 'Mostly.' })
    fire(w, 'possession_recovered')
    unlock(w, 'possessed')
  }
}

export function enterPossession(w: World, p: Player) {
  if (p.state === 'dead' || p.state === 'downed' || p.state === 'possessed') return
  p.state = 'possessed'
  p.possessedT = 9
  p.anim.play('possessed', { force: true })
  emit(w, { type: 'toast', text: 'SOMETHING ELSE IS WEARING YOU', sub: 'Mash E or click to struggle back.' })
  emit(w, { type: 'sound', name: 'scare', x: p.x, y: p.y, vol: 0.9, rate: 0.8 })
  emit(w, { type: 'flash', color: '90,10,40', amount: 0.7 })
  emit(w, { type: 'scare' })
}

/** Apply damage effects from enemy-side code that wants to hurt via torch beam. */
export function torchBeamHits(w: World, p: Player, dt: number) {
  if (!p.flashlight.on || p.state !== 'normal') return
  for (const e of w.enemies) {
    if (!e.def.lightAverse || e.ai === 'dead') continue
    const d = dist(p.x, p.y, e.x, e.y)
    if (d > 130) continue
    const a = Math.atan2(e.y - p.y, e.x - p.x)
    const diff = Math.abs(Math.atan2(Math.sin(a - p.facing), Math.cos(a - p.facing)))
    if (diff < 0.36 && w.grid.los(p.x, p.y, e.x, e.y)) {
      damageEnemy(w, e, 9 * dt, 'spectral', p.x, p.y, 0, 'light', p.id)
      const ai: string = e.ai
      if (ai !== 'dead' && ai !== 'retreat') {
        e.ai = 'retreat'
        e.aiT = 2.5
      }
    }
  }
}
