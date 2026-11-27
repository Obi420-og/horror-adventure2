// One fixed simulation tick. Order matters: players act and make noise, then
// enemies perceive that noise, then the world reacts.

import type { PlayerCommand } from '../engine/input'
import type { Appearance } from '../content/appearance'
import type { World } from './types'
import { updatePlayer, createPlayer, torchBeamHits } from './player'
import { updateEnemy } from './ai'
import { updateAreas, updateClock, updatePhantoms, updateProjectiles, updateSanity, updateStructures, updateSurvival } from './systems'
import { updateHorror } from './horror'
import { PRESETS, STARTER_KIT, type Difficulty } from '../content/presets'
import { generateWorld } from './worldgen'
import { loadProfile, rememberBaseDecor } from './save'
import { applyLoadout } from './loadout'
import { addItem, countItem } from './inventory'
import { emit, fire, setActor } from './world'
import { updateNpcs } from './npc'
import { updateEvents } from './events'
import { updateQuests } from './economy'
import { updateFinale } from './objective'
import { updateThirst, updateWater } from './harvest'
import { updateBrains } from './brain'
import { updateGhost } from './ghost'
import { updateBestiary } from './bestiary'
import { PLAYER_COLORS } from '../content/presets'

export const TICK = 1 / 60

const KEY_EVENTS: [string, string][] = [['fuse', 'got_fuse'], ['chapel_key', 'got_chapel_key'], ['splinter_1', 'got_splinter_1'], ['splinter_2', 'got_splinter_2'], ['splinter_3', 'got_splinter_3'], ['splinter_4', 'got_splinter_4']]

export function step(w: World, cmds: Record<string, PlayerCommand>, dt = TICK) {
  w.time += dt
  for (const p of w.players) {
    const cmd = cmds[p.id]
    setActor(p.id)
    if (cmd) updatePlayer(w, p, cmd, dt)
    torchBeamHits(w, p, dt)
  }
  setActor(null)
  for (const e of w.enemies) updateEnemy(w, e, dt)
  updatePhantoms(w, dt)
  updateStructures(w, dt)
  updateProjectiles(w, dt)
  updateAreas(w, dt)
  for (const p of w.players) {
    setActor(p.id)
    updateSanity(w, p, dt)
    updateSurvival(w, p, dt)
    updateThirst(w, p, dt)
    updateHorror(w, p, dt)
  }
  setActor(null)
  updateWater(w, dt)
  updateBrains(w, dt)
  updateBestiary(w)
  updateGhost(w, dt)
  updateNpcs(w, dt)
  updateEvents(w, dt)
  updateQuests(w)
  updateFinale(w, dt)
  updateClock(w, dt)
  // Key items count however they arrived (found, crafted, taken from a chest).
  if (Math.floor(w.time * 2) !== Math.floor((w.time - dt) * 2)) {
    for (const p of w.players) {
      for (const [item, ev] of KEY_EVENTS) if (!w.flags[`ev_${ev}`] && countItem(p.inv, item) > 0) fire(w, ev)
    }
  }
  for (const pk of w.pickups) pk.t += dt
  // Noises last two ticks, so ones made after enemies acted (landing throwables,
  // explosions, burning areas) are still heard on the next tick.
  w.noises = w.noises.filter((n) => !n.old)
  for (const n of w.noises) n.old = true
  if (w.enemies.some((e) => e.ai === 'dead' && e.deadT > 8)) w.enemies = w.enemies.filter((e) => !(e.ai === 'dead' && e.deadT > 8))
}

export function addPlayer(w: World, id: string, appearance: Appearance, control = 'kbm') {
  const spawn = w.markers.spawn
  const i = w.players.length
  const p = createPlayer(id, appearance, spawn.x + (i % 2) * 14 - 7, spawn.y + Math.floor(i / 2) * 10)
  p.color = PLAYER_COLORS[i % PLAYER_COLORS.length]
  p.control = control
  const preset = PRESETS.find((pr) => pr.id === appearance.preset)
  for (const [item, n] of [...STARTER_KIT, ...(preset?.items ?? [])]) addItem(p.inv, item, n)
  const pistol = p.inv.find((s) => s && s.item === 'w_pistol')
  if (pistol) pistol.loaded = 8
  if (preset) for (const [k, v] of Object.entries(preset.skills)) p.skills[k] = v
  w.players.push(p)
  return p
}

export function newCampaign(appearance: Appearance, difficulty: Difficulty = 'survivor', seed = (Math.random() * 1e9) | 0, extra: { id: string; appearance: Appearance; control: string }[] = []): World {
  const w = generateWorld(seed)
  rememberBaseDecor(w)
  w.difficulty = difficulty
  addPlayer(w, 'p1', appearance, 'kbm')
  for (const x of extra) addPlayer(w, x.id, x.appearance, x.control)
  // Pack upgrades are permanent: carry them into every new run.
  const bag = loadProfile().bagTier ?? 0
  for (const p of w.players) {
    p.bagTier = bag
    applyLoadout(p)
  }
  fire(w, 'start')
  emit(w, { type: 'toast', text: 'Cold Room 3', sub: 'WASD move · E search · LMB attack · F torch · H help' })
  return w
}
