// The Field Survival Guide, the bestiary, monster voices, easter eggs and
// the Ghost Girl's (unkind) commentary. All data; systems read it.

export interface GuideChapter {
  id: string
  title: string
  /** Shown only once this flag is set (absent = always). */
  needs?: string
  body: string[]
}

export const GUIDE_CHAPTERS: GuideChapter[] = [
  {
    id: 'basics',
    title: 'I. Moving and Fighting',
    body: [
      'WASD to move. Shift to run (loud). C to crouch (quiet — the blind ones cannot hear you crouch).',
      'The crosshair is exactly where your shot goes. Bullets and thrown things pass through its centre.',
      'Left click swings the moment you press it. Keep holding after the swing to wind up a heavy blow. Right click blocks with a melee weapon, or aims a gun.',
      'Space dodges through an attack. You are untouchable for the first part of the roll.',
      'E interacts with whatever the crosshair is on. Hold E for slow jobs (searching, gathering, repairs).',
    ],
  },
  {
    id: 'water',
    title: 'II. Water and Thirst',
    body: [
      'Thirst falls faster when you run and when you are hot. At empty you lose health and wind.',
      'Carry empty Glass Bottles. Face a pond or marsh and hold E, or draw from a well, to fill one with Murky Water.',
      'Murky water can make you sick. Boil it at a Cookfire or the Hearth (crafting), or run three at a time through a Water Purifier.',
      'A Rain Collector at your base fills with clean water on its own — faster in a storm. Drinking hands the bottle back.',
    ],
  },
  {
    id: 'medicine',
    title: 'III. Medicine',
    body: [
      'Grave Herbs grow near the dead. Pick them, then craft by hand: Herbal Salve (heals, calms), Herb Poultice (heals, stops bleeding).',
      'Bandages: cloth + alcohol. Medkits need a Medical Station. Vigor Tonic (herbs, alcohol, black powder) refills stamina at once.',
      'Yarrow Tea (herbs + clean water at a fire) quenches thirst and steadies the mind.',
      'Bleeding drains you until you bandage it. Never fight bleeding.',
    ],
  },
  {
    id: 'building',
    title: 'IV. Building a Base',
    body: [
      'B opens the build menu. A ghost shows where it will go: green fits, red does not. Click to place; the cost comes out of your pack.',
      'Everything must be close to the Hearth. Walls and gates have durability — monsters chew through them, and you repair them with E.',
      'Light keeps the mind whole. Stations let you craft better things. Rugs, tables and banners raise comfort.',
      'Melee chops living trees (an axe is twice as fast). Felled trees stay felled — clear sightlines around your walls.',
    ],
  },
  {
    id: 'throwables',
    title: 'V. Throwing Things',
    body: [
      'Select a throwable and the arc shows where it will land. Click to throw.',
      'Throwing Stones clatter where they land. Monsters go to look at the noise, not at you.',
      'A Tin Rattle keeps chiming for several seconds: perfect bait to pull a hunter away from a door.',
      'Road Flares burn red for twenty seconds. Most things will not walk into the light; spectres burn in it.',
      'Molotovs set the ground alight. Salt Bombs wound spectral things and drive them back.',
    ],
  },
  {
    id: 'monsters',
    title: 'VI. What Hunts Here',
    needs: 'ev_guide_found',
    body: [
      'They do not just chase. Some stalk from the dark and only close when you look away. Some circle to your flank. Some come for your walls and leave you for last.',
      'Wounded things retreat and come back. A creature that seems to have given up is usually listening.',
      'Some of them can imitate sounds. If you hear a friend call from the treeline, check the map before you answer.',
      'Every creature you meet earns a page in the bestiary below, with what it is weak to.',
    ],
  },
]

export interface VoiceProfile {
  /** Fundamental frequency (Hz). */
  f0: number
  /** Formant centres (Hz) — the "vowel" of the voice. */
  formants: [number, number, number]
  /** 0 = pure tone, 1 = all breath. */
  breath: number
  /** Ring-mod roughness 0–1. */
  rasp: number
  /** Pitch glide multiplier over the utterance. */
  glide: number
  /** Extra reverb send 0–1. */
  space: number
  /** Static crackle 0–1. */
  crackle: number
}

export interface BestiaryEntry {
  id: string
  image: string
  title: string
  archetype: string
  behaviour: string
  weakness: string
  tip: string
  intro: string
  voice: VoiceProfile
}

export const BESTIARY: Record<string, BestiaryEntry> = {
  rat: {
    id: 'rat', image: 'monster-rat.png', title: 'Hollow Rat', archetype: 'Swarm',
    behaviour: 'Hunts in packs. When one spots you it squeals and the rest flank from both sides.',
    weakness: 'Anything. They are fragile.', tip: 'Back against a wall so they cannot surround you. Fire scatters them.',
    intro: 'Something scrabbles inside the walls. Many somethings.',
    voice: { f0: 900, formants: [1800, 3200, 4800], breath: 0.4, rasp: 0.3, glide: 1.4, space: 0.1, crackle: 0.2 },
  },
  hands: {
    id: 'hands', image: 'monster-hands.png', title: 'Crawling Hands', archetype: 'Ambusher',
    behaviour: 'Lies still beside loot, invisible, until you are close. Then it climbs.',
    weakness: 'Torch light reveals it. Blades over bullets.', tip: 'Sweep your torch over any loot pile before you reach for it.',
    intro: 'The crate is not the only thing waiting in this corner.',
    voice: { f0: 120, formants: [400, 900, 2400], breath: 0.8, rasp: 0.6, glide: 0.8, space: 0.2, crackle: 0 },
  },
  stray: {
    id: 'stray', image: 'monster-stray.png', title: 'Faceless Stray', archetype: 'Flanker',
    behaviour: 'Fast. Circles wide to come at you from the side you are not watching, then lunges.',
    weakness: 'Recovers slowly after a lunge.', tip: 'Dodge through the lunge and strike its flank. Stones distract it.',
    intro: 'It wags. It has no face to tell you whether that is a good sign.',
    voice: { f0: 220, formants: [600, 1200, 2600], breath: 0.5, rasp: 0.7, glide: 0.7, space: 0.1, crackle: 0 },
  },
  child: {
    id: 'child', image: 'monster-child.png', title: 'Whisper Child', archetype: 'Stalker / Mimic',
    behaviour: 'Follows at the edge of your light. Freezes when watched, creeps closer when you turn away. Imitates voices.',
    weakness: 'Salt, spectral weapons, torch light, flares.', tip: 'Keep your torch on it. Never trust a voice you hear from the dark.',
    intro: 'Someone small is counting, very quietly, just behind you.',
    voice: { f0: 520, formants: [900, 2300, 3400], breath: 0.9, rasp: 0.1, glide: 1.2, space: 0.7, crackle: 0.1 },
  },
  nurse: {
    id: 'nurse', image: 'monster-nurse.png', title: 'The Stitched Nurse', archetype: 'Blind Hunter',
    behaviour: 'Cannot see. Hears footsteps, gunfire, dropped things — and investigates every one of them.',
    weakness: 'Fire. Silence. She can be driven off, never killed.', tip: 'Crouch and she walks past you. Throw a Tin Rattle to send her down the wrong hall.',
    intro: 'Squeaking wheels. Heels on tile. A humming that stops when you stop.',
    voice: { f0: 180, formants: [500, 1500, 2500], breath: 0.6, rasp: 0.4, glide: 0.9, space: 0.5, crackle: 0.6 },
  },
  stalker: {
    id: 'stalker', image: 'monster-stalker.png', title: 'Ashen Stalker', archetype: 'Saboteur',
    behaviour: 'Comes at night for your walls, gates and fire before it comes for you. Retreats when burned.',
    weakness: 'Fire (×1.5). Traps and turrets.', tip: 'Layer barricades so it wastes the night chewing. Flame traps at choke points.',
    intro: 'Ash is falling upward. Something is walking out of it towards your walls.',
    voice: { f0: 90, formants: [350, 800, 2200], breath: 0.7, rasp: 0.8, glide: 0.6, space: 0.3, crackle: 0.3 },
  },
  bellman: {
    id: 'bellman', image: 'monster-bellman.png', title: 'The Bellman', archetype: 'Boss — Chapel',
    behaviour: 'Tolls his head to stun everyone near and call rats. Slow between tolls.',
    weakness: 'Spectral (×1.3), fire.', tip: 'Back off when the bell rises; punish him right after it rings.',
    intro: 'Every hour of 1927, on the hour. He has not stopped.',
    voice: { f0: 70, formants: [300, 700, 1800], breath: 0.3, rasp: 0.5, glide: 0.5, space: 0.9, crackle: 0 },
  },
  listener: {
    id: 'listener', image: 'monster-listener.jpg', title: 'The Listener', archetype: 'Boss — Relay 9',
    behaviour: 'Blind. Broadcasts a scream that stuns. Hunts by sound alone.',
    weakness: 'Salt (×1.4), spectral. Distraction.', tip: 'Crouch-walk, throw stones away from you, strike after it screams.',
    intro: 'The radio is picking up your breathing. So is something else.',
    voice: { f0: 140, formants: [700, 1900, 3100], breath: 0.4, rasp: 0.3, glide: 1.1, space: 0.6, crackle: 1 },
  },
  harvestman: {
    id: 'harvestman', image: 'monster-harvestman.jpg', title: 'The Harvestman', archetype: 'Boss — Orchard',
    behaviour: 'Sweeps a scythe in wide arcs and calls strays out of the rows.',
    weakness: 'Fire (×2.2).', tip: 'Molotovs, flame traps, flares. Stay outside the sweep.',
    intro: 'The scarecrow has turned its head to follow you.',
    voice: { f0: 85, formants: [380, 900, 2100], breath: 0.6, rasp: 0.9, glide: 0.7, space: 0.4, crackle: 0.1 },
  },
  saltwife: {
    id: 'saltwife', image: 'monster-saltwife.png', title: 'The Salt Wife', archetype: 'Boss — Bellwether',
    behaviour: 'Her wail drags at your legs. Hands crawl out of the marsh to help her.',
    weakness: 'Salt (×2). Fire barely touches her.', tip: 'Keep moving through the undertow; carry salt bombs.',
    intro: 'The tide is going out. The faces are coming in.',
    voice: { f0: 260, formants: [800, 1400, 2900], breath: 0.7, rasp: 0.2, glide: 0.8, space: 0.9, crackle: 0 },
  },
}

export const NARRATOR_VOICE: VoiceProfile = { f0: 110, formants: [500, 1300, 2500], breath: 0.3, rasp: 0.1, glide: 1, space: 0.4, crackle: 0.15 }
export const GHOST_VOICE: VoiceProfile = { f0: 380, formants: [850, 2100, 3200], breath: 0.6, rasp: 0, glide: 1.05, space: 0.8, crackle: 0.5 }

export interface EggDef {
  name: string
  label: string
  text: string
  clip?: string
  loot?: [string, number][]
  sanity?: number
  sound?: string
  scare?: boolean
}

export const EGGS: Record<string, EggDef> = {
  floorboard: { name: 'The Loose Board', label: 'Pry up the loose floorboard', text: 'Under the board: a tin, a revolver wrapped in oilcloth, and a child’s drawing of this exact room with a tall figure in the corner. You look at the corner. Nothing. You look at the drawing again. The figure is closer to the door.', loot: [['w_revolver', 1], ['ammo_revolver', 6]], sanity: -4, sound: 'page' },
  tape: { name: 'Expedition Tape 0', label: 'Play the wax cylinder', clip: 'narrator-tape', text: '“…day eleven. The bell rang thirteen times. Morrow says he counted twelve. I counted thirteen. Morrow is not in camp this morning. His boots are.”', sound: 'static' },
  doll: { name: 'The Doll', label: 'Turn the doll around', text: 'A porcelain doll faces the wall. You turn it round. It has your face, painted carefully, in a style eighty years out of date. A small voice behind you says: “That’s mine.”', sanity: -6, sound: 'whisper' },
  carving: { name: 'Initials', label: 'Read the carving', text: 'Carved deep into the bark: M.E. + J.E. 1927 — and below, newer, in a different hand: STILL HERE.', loot: [['herbs', 4]], sound: 'page' },
  phone: { name: 'The Payphone', label: 'Answer the ringing phone', clip: 'narrator-phone', text: 'The line is open. Breathing. Then, in your own voice, very calm: “Don’t go to the chapel at night.” Click.', sanity: -5, sound: 'static' },
  mirror: { name: 'The Back of the Mirror', label: 'Look behind the mirror', text: 'The mirror swings out on a hinge. Behind it, a hidden cupboard someone lived in: a cot, tins, a diary. The last line reads “it learned my voice.” Your reflection is a half-second late closing the mirror.', loot: [['medkit', 1], ['water_clean', 2], ['w_flare', 2]], sanity: -3, scare: true },
}

/** What the Ghost Girl has to say, by what you did wrong. `clip` files are optional TTS recordings. */
export const GHOST_LINES: Record<string, { id: string; text: string }[]> = {
  miss: [
    { id: 'miss1', text: 'You swung at the air. The air is fine. The air is thriving.' },
    { id: 'miss2', text: 'That is a lot of swinging for someone who has never hit anything.' },
    { id: 'miss3', text: 'It was right there. It was RIGHT there.' },
  ],
  hoard: [
    { id: 'hoard1', text: 'Is that a pack or a landfill? Drop something. Anything. Please.' },
    { id: 'hoard2', text: 'You are carrying fourteen bottles and no plan.' },
  ],
  ugly: [
    { id: 'ugly1', text: 'Did you build that on purpose? With your eyes open?' },
    { id: 'ugly2', text: 'Your base looks like it lost a fight with a lumber yard.' },
  ],
  panic: [
    { id: 'panic1', text: 'Running with no health. Bold. Stupid. But bold.' },
    { id: 'panic2', text: 'Have you tried not bleeding? It is very popular.' },
  ],
  deaths: [
    { id: 'death1', text: 'Back again? I am starting to think you like it down here.' },
    { id: 'death2', text: 'You die more than I do. And I am dead.' },
  ],
  dark: [
    { id: 'dark1', text: 'Your torch is off. Bold choice. Wrong, but bold.' },
  ],
  dirtywater: [
    { id: 'water1', text: 'You drank pond water. With the things in it. On purpose.' },
  ],
  idle: [
    { id: 'idle1', text: 'Don’t mind me. I am just here to watch you make choices.' },
    { id: 'idle2', text: 'I was the best at hide and seek. Nobody ever found me. Ever.' },
    { id: 'idle3', text: 'The bell rang thirteen times the night I stopped counting.' },
  ],
}

export const NARRATOR_LINES: Record<string, string> = {
  'narrator-intro': 'Ashen Vale, nineteen twenty-seven. The bell rang thirteen times, and the town stopped being a town.',
  'narrator-guide': 'Someone left a manual here. Someone expected you.',
  'narrator-tape': 'Day eleven. The bell rang thirteen times. Morrow says he counted twelve. I counted thirteen. Morrow is not in camp this morning. His boots are.',
  'narrator-phone': 'Do not go to the chapel at night.',
}
