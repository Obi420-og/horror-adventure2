// Story: the intro, radio transmissions, inner monologue, the Witness's voice,
// and the scripted scares placed through Chapter I.

export interface IntroSlide {
  image: string
  lines: string[]
}

export const INTRO: IntroSlide[] = [
  {
    image: 'assets/hollow/intro-1.jpg',
    lines: ['March 1927.', 'At thirteen minutes past seven, every soul in Ashen Vale stopped what they were doing and looked up.', 'By morning the town was gone from every map, every ledger, every memory but one.'],
  },
  {
    image: 'assets/hollow/intro-2.jpg',
    lines: ['Decades later, a signal began beneath the valley. A voice reading names.', 'Three expeditions went in to find it. Their trucks came back empty, radios still playing.'],
  },
  {
    image: 'assets/hollow/intro-3.jpg',
    lines: ['You wake in Cold Room 3, under the town.', 'You do not remember arriving. Someone has carved a piece of a symbol into your arm.', 'It is still bleeding. It is still warm.'],
  },
  {
    image: 'assets/hollow/intro-4.jpg',
    lines: ['Ashen Vale is not a town. It is a lid.', 'Something under it has started to remember itself — and it remembers you.', 'Find light. Keep the fire burning. Do not trust what you see when the dark gets in.'],
  },
]

export interface RadioDef {
  id: string
  title: string
  lines: string[]
}

export const RADIOS: Record<string, RadioDef> = {
  radio_facility: {
    id: 'radio_facility', title: 'Intercom, Sub-Level 2',
    lines: ['…attention all staff. Cold Room 3 is occupied.', '…repeat, Cold Room 3 is occupied. It was empty at the last count.', '…do not open it. Do not let it count you.'],
  },
  radio_pump: {
    id: 'radio_pump', title: 'Pumphouse wireless',
    lines: ['…this is Survey Team Three, does anyone copy…', '…the town is there. The maps were wrong. The town is there and the lights are on…', '…Reyes walked into the trees an hour ago. He keeps calling us from the other side of them.'],
  },
  radio_camp: {
    id: 'radio_camp', title: 'Expedition truck radio',
    lines: ['…Adler, Brandt, Coombs, Dunmore, Ellery…', '…the voice reads the names of the town in order. It has reached the M’s.', '…if your name is next, keep the fire lit. It cannot read you in the light.'],
  },
  radio_relay: {
    id: 'radio_relay', title: 'Relay 9 console',
    lines: ['…this is Relay 9, transmitting on the dead frequency…', '…it broadcasts what you think. Stop thinking. Stop thinking. Stop—', '…the second piece is in its ears. It took the bell to hear the town better.'],
  },
  radio_chapel: {
    id: 'radio_chapel', title: 'A voice in the bell tower',
    lines: ['…you came back.', '…you always come back. Every time, a different face. Every time, the same piece of me.', '…ring the bell, and I will remember the rest of you.'],
  },
}

/** Lines the survivor thinks, triggered by events. `{wake}` uses the preset's own line. */
export const MONOLOGUE: Record<string, string[]> = {
  wake: ['{wake}'],
  dark: ['I can feel the dark leaning on me. I need light.', 'Every time I blink the room is a little closer.'],
  torch: ['Light. Thank God. Nobody else is going to.'],
  first_body: ['They were trying to get out. They were very close.'],
  ward_b: ['Something is humming a lullaby in there. Don’t run. Don’t breathe fast.'],
  power: ['The lights came on in the wrong order. Like something waking up stretching.'],
  surface: ['The sky is wrong. It’s watching. I swear it blinked.'],
  hearth: ['A fire. A circle. Something like safety. I need wood to keep it.'],
  dusk: ['The ash is falling heavier. They’ll come for the fire soon.'],
  night: ['Here they come. Keep the Hearth burning. Keep breathing.'],
  dawn: ['Grey again. Everything I built is still standing. Mostly.'],
  hungry: ['My stomach is cramping. I need to eat something.'],
  starving: ['I’m starving. My hands are shaking.'],
  cold: ['It’s so cold. I need to get to a fire.'],
  freezing: ['I can’t feel my fingers. A fire, any fire.'],
  bleeding: ['I’m bleeding badly. A bandage — now.'],
  uneasy: ['Did someone just say my name?', 'There are more footsteps than there are of me.'],
  disturbed: ['That wasn’t there before. Was it?', 'I keep seeing them at the edge of the light.'],
  delirium: ['The walls are breathing. The walls are breathing.', 'Stop looking at me. STOP LOOKING AT ME.'],
  chapel: ['The bell is ringing by itself. Every toll feels like a hand on my chest.'],
  boss_dead: ['It’s quiet. The kind of quiet that’s listening.'],
}

/** The First Witness speaks rarely, and only when the mind is open. */
export const WITNESS: string[] = [
  'you came back.',
  'I remember your hands.',
  'count them. count them all.',
  'the fire is very small.',
  'there is a door in you. I made it.',
  'they are all still here. listen.',
  'you were in the census. page four.',
]

export interface ScareDef {
  id: string
  /** Tile position and trigger radius in tiles. */
  tx: number
  ty: number
  r: number
  image: string
  sound: 'scare' | 'stinger'
  caption?: string
  /** Spawn an enemy right after the scare, a few tiles away. */
  spawn?: { kind: string; dx: number; dy: number }
  /** Only after this world flag is set. */
  after?: string
}

export const SCARES: ScareDef[] = [
  { id: 'scare_corridor', tx: 34, ty: 85, r: 2, image: 'assets/hollow/scare-child.jpg', sound: 'scare', caption: 'count me', after: 'ev_got_flashlight' },
  { id: 'scare_wardb', tx: 30, ty: 70, r: 2, image: 'assets/hollow/scare-nurse.jpg', sound: 'scare' },
  { id: 'scare_generator', tx: 12, ty: 56, r: 3, image: 'assets/hollow/scare-stalker.jpg', sound: 'stinger', after: 'power', spawn: { kind: 'stalker', dx: -2, dy: 3 } },
  { id: 'scare_road', tx: 70, ty: 44, r: 2, image: 'assets/hollow/scare-stray.jpg', sound: 'scare', spawn: { kind: 'stray', dx: 4, dy: -2 }, after: 'ev_surface' },
  { id: 'scare_chapel', tx: 90, ty: 14, r: 2, image: 'assets/hollow/scare-bellman.jpg', sound: 'scare' },
]
