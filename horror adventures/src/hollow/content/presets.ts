// Survivor presets. Each one is a starting look, a small perk and a reason to be here.
// Everything about the look can still be customised afterwards.

import type { Appearance } from './appearance'

export interface Preset {
  id: string
  name: string
  role: string
  portrait: string
  bio: string
  why: string
  perk: string
  skills: Record<string, number>
  items: [string, number][]
  appearance: Omit<Appearance, 'name' | 'preset'>
  /** First line they think on waking. */
  wake: string
}

export const STARTER_KIT: [string, number][] = [
  ['w_pistol', 1],
  ['ammo_pistol', 24],
  ['medkit', 2],
  ['bandage', 2],
  ['ration', 1],
  ['beans', 1],
]

export const PRESETS: Preset[] = [
  {
    id: 'tomas',
    name: 'Tomas Reyes',
    role: 'Expedition surveyor',
    portrait: 'assets/hollow/preset-tomas.jpg',
    bio: 'Mapped mines from Colorado to the Yukon. Hired to chart a valley that the government swore was empty.',
    why: 'His expedition truck was found at the edge of the Rotwood with the radio still on. He was not in it. He does not remember getting out.',
    perk: 'Pathfinder — gathers 25% faster, starts with spare batteries and jerky.',
    skills: { scav_gather: 1 },
    items: [['battery', 2], ['jerky', 3]],
    appearance: { skin: 2, hairStyle: 1, hairColor: 1, beard: 2, glasses: 0, jacketStyle: 0, jacketColor: 0, trouserColor: 1, scarf: true, mask: 0, hat: 1, backpack: true, scar: 0, marking: 1 },
    wake: 'The compass on my chest spins and spins. North is underneath me.',
  },
  {
    id: 'eleanor',
    name: 'Dr. Eleanor Marsh',
    role: 'Psychiatrist',
    portrait: 'assets/hollow/preset-eleanor.jpg',
    bio: 'Treated the only survivor of the first expedition. He drew the same symbol every day until he died. She has it on her wrist now.',
    why: 'She came to prove the town was a shared delusion. The town has been very patient with her.',
    perk: 'Steady Mind — loses 20% less Sanity to entities, starts with two tonics.',
    skills: { occult_mind: 1 },
    items: [['tonic', 2]],
    appearance: { skin: 0, hairStyle: 5, hairColor: 4, beard: 0, glasses: 1, jacketStyle: 0, jacketColor: 6, trouserColor: 3, scarf: false, mask: 0, hat: 0, backpack: false, scar: 0, marking: 0 },
    wake: 'Pulse elevated. Pupils dilated. I am not dreaming. I would know. I would know.',
  },
  {
    id: 'agnes',
    name: 'Agnes Hale',
    role: 'Parish nurse',
    portrait: 'assets/hollow/preset-agnes.jpg',
    bio: 'Her grandmother was the nurse at Ashen Vale in 1927. She left a letter: “If the bell rings, do not come.” The bell rang.',
    why: 'She is looking for the grandmother everyone says died seventy years ago.',
    perk: 'Field Dressing — heals 20% more from medicine, starts with an extra medkit.',
    skills: { medic_heal: 1 },
    items: [['medkit', 1], ['bandage', 2]],
    appearance: { skin: 1, hairStyle: 6, hairColor: 6, beard: 0, glasses: 0, jacketStyle: 4, jacketColor: 2, trouserColor: 6, scarf: false, mask: 0, hat: 4, backpack: false, scar: 0, marking: 2 },
    wake: 'Somebody has bandaged my arm. Somebody who knew exactly where it would be cut.',
  },
  {
    id: 'wyatt',
    name: 'Wyatt Crane',
    role: 'Former soldier',
    portrait: 'assets/hollow/preset-wyatt.jpg',
    bio: 'Came home from the war and could not stop hearing a bell no one else heard. Followed it here.',
    why: 'He has been to the worst place in the world once already. He thought.',
    perk: 'Steady Hand — firearms are more accurate and stronger, starts with extra rounds and a cleaver.',
    skills: { hunter_guns: 1 },
    items: [['ammo_pistol', 16], ['w_cleaver', 1]],
    appearance: { skin: 3, hairStyle: 3, hairColor: 4, beard: 1, glasses: 0, jacketStyle: 5, jacketColor: 4, trouserColor: 4, scarf: false, mask: 1, hat: 0, backpack: true, scar: 2, marking: 3 },
    wake: 'Same as the trenches. Count the exits. There are none. Count them again.',
  },
]

/** Colours that tell players apart in co-op. */
export const PLAYER_COLORS = ['#c6a268', '#7aa0d0', '#b8442e', '#91a08b']

export type Difficulty = 'story' | 'survivor' | 'nightmare'

export const DIFFICULTY: Record<Difficulty, { name: string; desc: string; enemyDamage: number; sanity: number; wave: number; hunger: number; regenTo: number; downed: number }> = {
  story: { name: 'Story', desc: 'For the dread, not the struggle. Gentler monsters, slow hunger, health recovers when you rest.', enemyDamage: 0.45, sanity: 0.55, wave: 0.6, hunger: 0.55, regenTo: 0.7, downed: 35 },
  survivor: { name: 'Survivor', desc: 'The intended balance. Supplies matter, nights are tense, mistakes are survivable.', enemyDamage: 0.7, sanity: 0.8, wave: 0.85, hunger: 0.85, regenTo: 0.4, downed: 25 },
  nightmare: { name: 'Nightmare', desc: 'Ashen Vale as it really is. No regeneration, hungry nights, every hit counts.', enemyDamage: 1.15, sanity: 1.15, wave: 1.25, hunger: 1.2, regenTo: 0, downed: 15 },
}
