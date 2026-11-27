export type StatKey = 'resolve' | 'clarity' | 'mark'

export type StoryId = 'bell' | 'salt' | 'hush'

export type AreaId =
  | 'ward'
  | 'choir'
  | 'orchard'
  | 'tide'
  | 'ashfall'
  | 'saltHouse'
  | 'saltMarsh'
  | 'saltLight'
  | 'hushStation'
  | 'hushForest'
  | 'hushTower'

export type Phase = 'dusk' | 'night'

export type Stats = Record<StatKey, number>

export interface Requirement {
  flags?: string[]
  flagsAny?: string[]
  notFlags?: string[]
  items?: string[]
  itemsAny?: string[]
  notItems?: string[]
  minStats?: Partial<Stats>
  maxStats?: Partial<Stats>
  shards?: number
  lore?: string[]
}

export interface Effect {
  flags?: string[]
  unflags?: string[]
  items?: string[]
  removeItems?: string[]
  stats?: Partial<Stats>
  lore?: string[]
  ledger?: string
  toast?: string
}

export interface ConditionalText {
  req: Requirement
  text: string
}

export interface Choice {
  label: string
  sub?: string
  next: string
  req?: Requirement
  lockedHint?: string
  effects?: Effect
  sfx?: string
  tone?: 'mercy' | 'cruel' | 'truth' | 'risk' | 'neutral' | 'strange'
}

export type SceneKind = 'scene' | 'bell' | 'ending' | 'chase'

export interface ChaseOption {
  label: string
  correct?: boolean
}

export interface ChaseRound {
  prompt: string
  options: ChaseOption[]
}

export interface ChaseConfig {
  monster: string
  image: string
  intro: string
  seconds: number
  rounds: ChaseRound[]
  escape: string
  caught: string
  escapeEffects?: Effect
  caughtEffects?: Effect
}

export interface JumpscareConfig {
  image: string
  flag: string
  sound?: string
}

export interface EndingMeta {
  id: string
  numeral: string
  title: string
  subtitle: string
  image: string
  tone: 'dark' | 'warm' | 'strange'
  quote: string
}

export interface Scene {
  id: string
  kind: SceneKind
  area: AreaId
  phase?: Phase
  image: string
  music: string | null
  location: string
  chapter?: string
  tension?: number
  text: string[]
  conditional?: ConditionalText[]
  enter?: Effect
  choices?: Choice[]
  next?: string
  bell?: number
  ending?: EndingMeta
  chase?: ChaseConfig
  jumpscare?: JumpscareConfig
}

export interface LedgerEntry {
  id: string
  text: string
  scene: string
}

export interface GameState {
  storyId: StoryId
  sceneId: string
  stats: Stats
  flags: Record<string, boolean>
  items: string[]
  lore: string[]
  ledger: LedgerEntry[]
  entered: string[]
  startedAt: number
  updatedAt: number
  playTime: number
  endingId: string | null
}

export interface Settings {
  master: number
  music: number
  sfx: number
  muted: boolean
  jumpscares: boolean
  prose: 'brief' | 'full'
  textSize: 'normal' | 'large' | 'huge'
  reducedMotion: boolean
  highContrast: boolean
}

export const SHARDS = ['shardWard', 'shardChoir', 'shardOrchard', 'shardTide'] as const

export const ITEMS: Record<string, { name: string; description: string; icon?: string }> = {
  handbell: {
    name: 'Mara’s handbell',
    description: 'A small brass bell, green at the rim. It makes almost no sound unless you really mean it.',
  },
  boyKey: {
    name: 'Wet key',
    description: 'A small key on a loop of fishing line. It smells of river water and it is always cold.',
  },
  kellLedger: {
    name: 'Kell’s ledger',
    description: 'A doctor’s admission book, swollen with damp. Some pages have been torn out.',
  },
  drawing: {
    name: 'A child’s drawing',
    description: 'Two figures beneath a bell. One is holding the other’s hand. The crayon is still bright.',
  },
  shardWard: {
    name: 'First splinter',
    description: 'A shard of bronze, warm as a hand. One edge is curved like the lip of a bell.',
  },
  shardChoir: {
    name: 'Second splinter',
    description: 'Bronze, blackened by candle smoke. It hums when children sing.',
  },
  shardOrchard: {
    name: 'Third splinter',
    description: 'A bronze sliver pulled from a root. It smells of apples and iron.',
  },
  shardTide: {
    name: 'Fourth splinter',
    description: 'A shard Mara kept beneath her tongue. It is warm. It is still ringing, very quietly.',
  },
  hymnBook: {
    name: 'Hymn book',
    description: 'The pages are stuck together. The last hymn has no words, only breath marks.',
  },
  knife: {
    name: 'Boning knife',
    description: 'A short curved blade from the Voss kitchen. The handle is worn smooth by a thumb.',
  },
  oil: {
    name: 'Lamp oil',
    description: 'A tin of paraffin. The label shows an apple tree on fire.',
  },
  lantern: {
    name: 'Storm lantern',
    description: 'The glass is cracked but the flame holds. It makes the dark stand a little farther away.',
  },
  noose: {
    name: 'Absalom’s noose',
    description: 'A length of hemp from the scarecrow’s crossbar. It is tied in a shape you do not want to look at.',
  },
  ring: {
    name: 'Voss ring',
    description: 'A signet ring of black iron, worn on a finger that was never buried. It bears an apple and a bell.',
  },
  matches: {
    name: 'Box of matches',
    description: 'From the car. There are nine left. The box is damp at one corner.',
  },
  saltGlass: {
    name: 'Sea-glass token',
    description: 'A thumb of green glass with a name trapped inside it. It is warm, like something recently swallowed.',
  },
  ironPoker: {
    name: 'Iron poker',
    description: 'From the keeper’s hearth. Heavy, cold, and older than the house.',
  },
  radioTape: {
    name: 'Reel of tape',
    description: 'Labelled in shaking handwriting: DO NOT PLAY CHANNEL NINE AFTER 2:13.',
  },
  headset: {
    name: 'Station headset',
    description: 'The foam is rotten but the left ear still works. The right ear hears things that are not in the room.',
  },
  flare: {
    name: 'Red flare',
    description: 'A marine flare from the lighthouse locker. It burns for ninety seconds and makes the fog stand back.',
  },
  saltKey: {
    name: 'Salt-crusted key',
    description: 'The key to the lighthouse lamp room. Salt has grown into the teeth.',
  },
}

export const DEFAULT_SETTINGS: Settings = {
  master: 0.8,
  music: 0.7,
  sfx: 0.8,
  muted: false,
  jumpscares: true,
  prose: 'brief',
  textSize: 'normal',
  reducedMotion: false,
  highContrast: false,
}

export const SAVE_KEY = 'ashfall.save.v3'
export const SETTINGS_KEY = 'ashfall.settings.v1'
export const ENDINGS_KEY = 'ashfall.endings.v1'
