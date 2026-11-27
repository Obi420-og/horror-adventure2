// Enemy definitions. The AI reads behaviour flags and numbers from here;
// adding an enemy means adding an entry and (optionally) a sprite generator.

import type { DamageType } from './weapons'

export type EnemyTier = 'minor' | 'intermediate' | 'major' | 'cosmic'

export interface DropDef {
  item: string
  min: number
  max: number
  chance: number
}

export interface EnemyDef {
  id: string
  name: string
  tier: EnemyTier
  hp: number
  /** Walk speed (px/s) while patrolling. */
  speed: number
  /** Speed while hunting. */
  huntSpeed: number
  damage: number
  attackRange: number
  attackCooldown: number
  /** Telegraph time before a hit lands (s) — the player's window to dodge. */
  windup: number
  sight: number
  /** Field of view in radians. 0 means blind. */
  fov: number
  hearing: number
  radius: number
  /** Sanity drained per second while within `auraRadius`. */
  sanityAura: number
  auraRadius: number
  /** One-off sanity loss the first time a player sees it. */
  sanityOnSight: number
  /** Damage multipliers by type. 0 = immune. Missing = 1. */
  resist: Partial<Record<DamageType, number>>
  /** Cannot die; at 0 hp it retreats and recovers instead. */
  unkillable?: boolean
  spectral?: boolean
  /** Flees from the player's torch beam. */
  lightAverse?: boolean
  /** Lies still and invisible until a player is close. */
  ambush?: boolean
  /** Prefers to attack structures and the Hearth. */
  siege?: boolean
  /** Calls others when it spots a player. */
  alerts?: boolean
  xp: number
  drops: DropDef[]
  sprite: string
  lore: string
  counter: string
  /** Audio signature played occasionally when near. */
  voice?: string
  /** Boss signature attack, performed with the toll animation. */
  special?: { interval: number; fast: number; radius: number; damage: number; sanity: number; stun: number; slow?: number; spawn?: { kind: string; n: number; cap: number }; sound: string; name: string }
  /** Bell splinter this boss gives up. */
  splinter?: string
  /** Zone it guards; it wakes when a player enters. */
  lair?: number
}

export const ENEMIES: Record<string, EnemyDef> = {
  rat: {
    id: 'rat', name: 'Hollow Rat', tier: 'minor', hp: 14, speed: 40, huntSpeed: 120, damage: 5, attackRange: 14, attackCooldown: 0.8, windup: 0.18,
    sight: 140, fov: 2.4, hearing: 160, radius: 5, sanityAura: 0, auraRadius: 0, sanityOnSight: 0, resist: {}, alerts: true, xp: 4,
    drops: [{ item: 'bone', min: 1, max: 1, chance: 0.15 }, { item: 'raw_meat', min: 1, max: 1, chance: 0.3 }, { item: 'leather', min: 1, max: 1, chance: 0.25 }], sprite: 'rat',
    lore: 'Hollow inside. When they die, something small and pale crawls out of the mouth and keeps going.', counter: 'Weak alone, dangerous in packs. Fight with your back to a wall.', voice: 'static',
  },
  hands: {
    id: 'hands', name: 'Crawling Hands', tier: 'minor', hp: 22, speed: 30, huntSpeed: 95, damage: 9, attackRange: 14, attackCooldown: 1.1, windup: 0.3,
    sight: 60, fov: 6.3, hearing: 90, radius: 6, sanityAura: 0.4, auraRadius: 60, sanityOnSight: 3, resist: { ballistic: 0.6 }, ambush: true, xp: 7,
    drops: [{ item: 'bone', min: 1, max: 2, chance: 0.5 }], sprite: 'hands',
    lore: 'They are always found in pairs. They are never a matching pair.', counter: 'They wait in the dark beside loot. Your torch beam reveals them before they move.',
  },
  stray: {
    id: 'stray', name: 'Faceless Stray', tier: 'minor', hp: 38, speed: 55, huntSpeed: 175, damage: 12, attackRange: 18, attackCooldown: 1.2, windup: 0.35,
    sight: 220, fov: 2.0, hearing: 260, radius: 8, sanityAura: 0, auraRadius: 0, sanityOnSight: 4, resist: {}, alerts: true, xp: 12,
    drops: [{ item: 'raw_meat', min: 1, max: 2, chance: 0.8 }, { item: 'bone', min: 1, max: 1, chance: 0.4 }, { item: 'leather', min: 1, max: 2, chance: 0.6 }], sprite: 'stray',
    lore: 'The skin where the face should be is smooth and warm. It still wags.', counter: 'Faster than you. Dodge through its lunge, then strike while it recovers.',
  },
  child: {
    id: 'child', name: 'Whisper Child', tier: 'minor', hp: 30, speed: 35, huntSpeed: 70, damage: 4, attackRange: 16, attackCooldown: 1.4, windup: 0.5,
    sight: 180, fov: 6.3, hearing: 200, radius: 6, sanityAura: 2.2, auraRadius: 110, sanityOnSight: 6, resist: { blunt: 0.25, edge: 0.25, ballistic: 0.2, spectral: 1.6, salt: 2 },
    spectral: true, lightAverse: true, xp: 14, drops: [{ item: 'soul_fragment', min: 1, max: 1, chance: 0.6 }, { item: 'salt', min: 1, max: 2, chance: 0.3 }], sprite: 'child',
    lore: 'Children who were counted in the 1927 census and not in the 1928 one. They want to be counted again.', counter: 'Mundane weapons barely touch them. Hold your torch on them, throw salt, or use spectral weapons.', voice: 'whisper',
  },
  nurse: {
    id: 'nurse', name: 'The Stitched Nurse', tier: 'intermediate', hp: 160, speed: 34, huntSpeed: 115, damage: 34, attackRange: 22, attackCooldown: 1.6, windup: 0.55,
    sight: 0, fov: 0, hearing: 340, radius: 9, sanityAura: 1.2, auraRadius: 120, sanityOnSight: 10, resist: { ballistic: 0.3, blunt: 0.4, edge: 0.5, fire: 1.4, salt: 1.2 },
    unkillable: true, xp: 40, drops: [{ item: 'medkit', min: 1, max: 1, chance: 1 }, { item: 'keycard_b', min: 1, max: 1, chance: 0 }], sprite: 'nurse',
    lore: 'Her eyes are sewn shut with surgical silk. She does not need them. She listens for heartbeats that are going too fast.', counter: 'Blind, but hears everything. Crouch to move silently. She cannot be killed — only driven off for a while.', voice: 'static',
  },
  stalker: {
    id: 'stalker', name: 'Ashen Stalker', tier: 'intermediate', hp: 70, speed: 45, huntSpeed: 105, damage: 16, attackRange: 20, attackCooldown: 1.1, windup: 0.4,
    sight: 200, fov: 2.2, hearing: 220, radius: 9, sanityAura: 0.6, auraRadius: 80, sanityOnSight: 5, resist: { fire: 1.5 }, siege: true, xp: 18,
    drops: [{ item: 'scrap', min: 1, max: 3, chance: 0.5 }, { item: 'parts', min: 1, max: 1, chance: 0.25 }, { item: 'ammo_revolver', min: 1, max: 3, chance: 0.15 }], sprite: 'stalker',
    lore: 'Made of the ash that falls on Ashen Vale every night. In the morning there is less of it, and fewer of them.', counter: 'They come at night for your walls and your fire. Traps and turrets thin them out.',
  },
  bellman: {
    id: 'bellman', name: 'The Bellman', tier: 'major', hp: 520, speed: 30, huntSpeed: 70, damage: 28, attackRange: 34, attackCooldown: 1.8, windup: 0.75,
    sight: 260, fov: 6.3, hearing: 400, radius: 16, sanityAura: 1.8, auraRadius: 200, sanityOnSight: 18, resist: { ballistic: 0.8, fire: 1.2, spectral: 1.3 }, xp: 250,
    drops: [{ item: 'soul_fragment', min: 4, max: 6, chance: 1 }, { item: 'bone', min: 3, max: 5, chance: 1 }], sprite: 'bellman', splinter: 'splinter_1', lair: 3, special: { interval: 9, fast: 6, radius: 95, damage: 10, sanity: 6, stun: 1.1, spawn: { kind: 'rat', n: 2, cap: 6 }, sound: 'bell-toll', name: 'toll' },
    lore: 'He rang for the Hollow King every hour of 1927. The bell is where his head was. It is still ringing.', counter: 'Each toll stuns anyone close and summons rats. Stay at range when the bell rises; strike after it rings.', voice: 'bell-hand',
  },
}

Object.assign(ENEMIES, {
  listener: {
    id: 'listener', name: 'The Listener', tier: 'major', hp: 480, speed: 28, huntSpeed: 78, damage: 24, attackRange: 30, attackCooldown: 1.6, windup: 0.7,
    sight: 0, fov: 0, hearing: 520, radius: 13, sanityAura: 2.2, auraRadius: 220, sanityOnSight: 18, resist: { ballistic: 0.8, salt: 1.4, spectral: 1.3 }, xp: 260,
    drops: [{ item: 'soul_fragment', min: 3, max: 5, chance: 1 }, { item: 'electronics', min: 2, max: 4, chance: 1 }, { item: 'scrip', min: 80, max: 120, chance: 1 }], sprite: 'listener', splinter: 'splinter_2', lair: 6,
    special: { interval: 8, fast: 5, radius: 140, damage: 6, sanity: 9, stun: 1.4, sound: 'static', name: 'broadcast' },
    lore: 'It lived in the dead frequency at Relay 9 and grew ears to hear the thoughts it was broadcasting. Now it is mostly ears.', counter: 'Blind. It hears footsteps, gunfire, even fast breathing. Crouch, throw things to distract it, and strike after it screams.', voice: 'static',
  },
  harvestman: {
    id: 'harvestman', name: 'The Harvestman', tier: 'major', hp: 560, speed: 34, huntSpeed: 84, damage: 32, attackRange: 38, attackCooldown: 1.7, windup: 0.65,
    sight: 260, fov: 6.3, hearing: 300, radius: 14, sanityAura: 1.6, auraRadius: 200, sanityOnSight: 16, resist: { fire: 2.2, ballistic: 0.75, blunt: 0.8 }, xp: 260,
    drops: [{ item: 'soul_fragment', min: 3, max: 5, chance: 1 }, { item: 'herbs', min: 6, max: 10, chance: 1 }, { item: 'scrip', min: 80, max: 120, chance: 1 }], sprite: 'harvestman', splinter: 'splinter_3', lair: 7,
    special: { interval: 9, fast: 6, radius: 110, damage: 14, sanity: 5, stun: 0.6, spawn: { kind: 'stray', n: 1, cap: 3 }, sound: 'stinger', name: 'reap' },
    lore: 'The orchard was planted over the 1927 graves. The scarecrow kept the birds away from the fruit. Then it kept everything away.', counter: 'Fire is ruinous to it. Molotovs, flame traps and burning ground. Stay out of the sweep of the scythe.',
  },
  saltwife: {
    id: 'saltwife', name: 'The Salt Wife', tier: 'major', hp: 520, speed: 30, huntSpeed: 80, damage: 26, attackRange: 32, attackCooldown: 1.5, windup: 0.6,
    sight: 240, fov: 6.3, hearing: 320, radius: 13, sanityAura: 2, auraRadius: 220, sanityOnSight: 18, resist: { salt: 2, fire: 0.6, ballistic: 0.85 }, spectral: true, xp: 260,
    drops: [{ item: 'soul_fragment', min: 3, max: 5, chance: 1 }, { item: 'salt', min: 6, max: 10, chance: 1 }, { item: 'scrip', min: 80, max: 120, chance: 1 }], sprite: 'saltwife', splinter: 'splinter_4', lair: 8,
    special: { interval: 8, fast: 5, radius: 150, damage: 8, sanity: 7, stun: 0, slow: 3, spawn: { kind: 'hands', n: 2, cap: 4 }, sound: 'water', name: 'undertow' },
    lore: 'At low tide at Bellwether Point the sea gave back the faces it had taken. She is wearing all of them.', counter: 'Spectral: salt hurts her badly, mundane weapons less. Her undertow wail drags at your legs — keep moving and keep salt in hand.', voice: 'whisper',
  },
})

/** Hallucinations borrow an enemy's sprite but have no body. */
export const HALLUCINATION_SPRITES = ['stray', 'stalker', 'nurse', 'child']
