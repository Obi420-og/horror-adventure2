// Simulation state. Plain data plus Animators; no DOM, no canvas.
// A future authoritative server runs exactly this state.

import type { Animator } from '../engine/animation'
import type { Grid } from '../engine/grid'
import type { Rng } from '../engine/math'
import type { EnemyDef } from '../content/enemies'
import type { Appearance } from '../content/appearance'
import type { QuestOffer } from '../content/economy'

export interface Stack {
  item: string
  count: number
  /** Melee durability remaining. */
  durability?: number
  /** Rounds loaded in a firearm. */
  loaded?: number
}

export const INV_SIZE = 24
export const HOTBAR_SIZE = 6

export type PlayerState = 'normal' | 'dodge' | 'attack' | 'reload' | 'use' | 'interact' | 'downed' | 'dead' | 'possessed' | 'absorb' | 'stunned' | 'hidden'

export interface Player {
  id: string
  name: string
  appearance: Appearance
  x: number
  y: number
  r: number
  facing: number
  vx: number
  vy: number
  hp: number
  maxHp: number
  stamina: number
  maxStamina: number
  sanity: number
  anim: Animator
  state: PlayerState
  stateT: number
  inv: (Stack | null)[]
  selected: number
  flashlight: { has: boolean; on: boolean; battery: number }
  cooldown: number
  heavyCharge: number
  reloadT: number
  useT: number
  useSlot: number
  interactT: number
  interactId: string | null
  dodgeDir: { x: number; y: number }
  iframes: number
  downedT: number
  respawnT: number
  possessedT: number
  stunT: number
  souls: string[]
  soul: string | null
  soulCd: number
  resonanceT: number
  xp: number
  level: number
  skillPoints: number
  skills: Record<string, number>
  spawn: { x: number; y: number }
  seen: string[]
  hurtT: number
  crouching: boolean
  sprinting: boolean
  aiming: boolean
  blocking: boolean
  /** Last noise radius made (for HUD). */
  noise: number
  pendingHeavy: boolean
  hunger: number
  warmth: number
  /** Seconds of bleeding left (0 = not bleeding). */
  bleeding: number
  /** Seconds since last damage (drives regeneration). */
  calmT: number
  scrip: number
  /** Where the player is hiding, and where they climbed in from. */
  hide: { x: number; y: number; fromX: number; fromY: number; label: string; watched: boolean } | null
  /** Seconds left slowed by an undertow. */
  slowT: number
  color: string
  /** Which local device or remote peer drives this player. */
  control: string
  throwAt: { x: number; y: number } | null
  /** Buffered presses (seconds left) so a click during a swing is not lost. */
  attackBuf: number
  interactBuf: number
  /** Where the crosshair is in the world (ground plane). */
  aim: { x: number; y: number }
  thirst: number
  /** Running tally of blunders the Ghost Girl likes to bring up. */
  mistakes: Record<string, number>
  /** Seconds before this player can be jump-scared again. */
  scareCd: number
  /** Inventory upgrade level (0 none, 1 satchel, 2 backpack, 3 rig). Saved on the profile. */
  bagTier: number
  hotbarSize: number
  /** Server-verified supporter perks. */
  perks: { tier: import('../content/supporter').Tier; uid: string } | null
  /** Seconds left on a salute emote. */
  emoteT: number
}

export type EnemyAI = 'hidden' | 'idle' | 'patrol' | 'investigate' | 'hunt' | 'windup' | 'attack' | 'search' | 'retreat' | 'stagger' | 'dead' | 'dormant'

export interface Enemy {
  id: number
  def: EnemyDef
  x: number
  y: number
  facing: number
  hp: number
  anim: Animator
  ai: EnemyAI
  aiT: number
  targetPlayer: string | null
  targetStructure: number | null
  lastKnown: { x: number; y: number } | null
  path: { x: number; y: number }[]
  pathT: number
  home: { x: number; y: number }
  wander: { x: number; y: number } | null
  cooldown: number
  stunT: number
  immobileT: number
  deadT: number
  fromWave: boolean
  lostT: number
  /** Boss timer. */
  specialT: number
  hitFlash: number
  burnT: number
  revealedT: number
  elite?: boolean
  bounty?: number
}

export interface Phantom {
  id: number
  sprite: string
  x: number
  y: number
  facing: number
  life: number
  anim: Animator
  speed: number
  /** A watcher: stands still and vanishes when approached or lit. */
  still?: boolean
}

export interface Npc {
  id: number
  name: string
  appearance: import('../content/appearance').Appearance
  x: number
  y: number
  facing: number
  anim: Animator
  job: 'idle' | 'wood' | 'scrap' | 'stone' | 'herbs' | 'guard' | 'vendor'
  vendor?: string
  state: 'idle' | 'toGather' | 'gathering' | 'toStock' | 'flee' | 'guard' | 'follow' | 'down' | 'waiting'
  target: { x: number; y: number } | null
  nodeId: number | null
  carry: Stack[]
  timer: number
  hp: number
  path: { x: number; y: number }[]
  pathT: number
  recruited: boolean
  followId: string | null
  cooldown: number
}

export interface Property {
  id: number
  name: string
  group: string
  price: number
  rent: [number, number, number, number]
  level: number
  owner: string | null
  /** Interior bounds in tiles. */
  box: [number, number, number, number]
  deed: { x: number; y: number }
  /** Landmarks must be reclaimed (their boss defeated) before they can be bought. */
  locked?: string
}

export interface ActiveQuest extends QuestOffer {
  owner: string
  progress: number
  base: number
}

export interface Decor {
  x: number
  y: number
  kind: string
  flip: boolean
}

export interface Decal {
  x: number
  y: number
  kind: string
  rot: number
  scale: number
  text?: string
}

export interface GhostGirl {
  x: number
  y: number
  /** Who she came to haunt. */
  target: string
  t: number
  dur: number
  line: string
  fading: boolean
}

export interface Structure {
  id: number
  def: string
  tx: number
  ty: number
  hp: number
  maxHp: number
  open: boolean
  cooldown: number
  ammo: number
  uses: number
  aim: number
  store: (Stack | null)[]
  lit: boolean
  alarmT: number
}

export type ContainerKind = 'locker' | 'crate' | 'cabinet' | 'desk' | 'corpse' | 'bed' | 'cart'

export interface Container {
  id: number
  kind: ContainerKind
  x: number
  y: number
  items: Stack[]
  searched: boolean
}

export interface Pickup {
  id: number
  x: number
  y: number
  stack: Stack
  t: number
}

export type NodeKind = 'deadtree' | 'scrap' | 'stone' | 'fence' | 'bones' | 'herb'

export interface ResourceNode {
  id: number
  kind: NodeKind
  x: number
  y: number
  left: number
  max: number
}

export interface Door {
  id: number
  tx: number
  ty: number
  open: boolean
  /** Item id or `flag:name` needed to open. */
  lock: string | null
  vertical: boolean
}

export type SpecialKind = 'generator' | 'note' | 'shrine' | 'remains' | 'stairs' | 'radio' | 'deed' | 'bell' | 'well' | 'guide' | 'egg'

export interface Special {
  id: number
  kind: SpecialKind
  x: number
  y: number
  data: string
  done: boolean
}

export interface Projectile {
  x: number
  y: number
  vx: number
  vy: number
  damage: number
  type: import('../content/weapons').DamageType
  owner: 'player' | 'turret' | 'enemy'
  ownerId: string
  life: number
  knockback: number
  thrown?: { weapon: string; tx: number; ty: number }
  spectralOnly?: boolean
  turretId?: number
}

export interface Area {
  x: number
  y: number
  r: number
  type: 'fire' | 'salt' | 'flare' | 'decoy' | 'noise'
  t: number
  dur: number
  owner: string
}

export interface Noise {
  x: number
  y: number
  radius: number
  fromPlayer: string | null
  old?: boolean
}

export type SimEvent =
  | { type: 'sound'; name: string; x: number; y: number; vol?: number; rate?: number; hallucination?: boolean }
  | { type: 'synth'; name: string; x: number; y: number; vol?: number; material?: string }
  | { type: 'toast'; text: string; sub?: string }
  | { type: 'achievement'; id: string }
  | { type: 'quest'; title: string }
  | { type: 'lore'; id: string }
  | { type: 'hit'; x: number; y: number; color: string; amount: number; by?: string }
  | { type: 'chips'; x: number; y: number; color: string; n?: number }
  | { type: 'felled'; idx: number }
  | { type: 'vocal'; voice: string; mood: 'idle' | 'alert' | 'stalk' | 'hurt' | 'mimic' | 'death'; x: number; y: number }
  | { type: 'scream'; intensity: number }
  | { type: 'ghost'; line: string; x: number; y: number; clip?: string }
  | { type: 'bestiary'; id: string }
  | { type: 'guide'; chapter?: string }
  | { type: 'narrate'; line: string; clip?: string }
  | { type: 'milestone'; kind: string }
  | { type: 'blood'; x: number; y: number; amount: number }
  | { type: 'spark'; x: number; y: number }
  | { type: 'muzzle'; x: number; y: number; angle: number }
  | { type: 'shake'; amount: number }
  | { type: 'flash'; color: string; amount: number }
  | { type: 'chapter'; id: string }
  | { type: 'levelup'; level: number }
  | { type: 'music'; track: string }
  | { type: 'open'; panel: 'chest' | 'craft'; id?: number }
  | { type: 'scare' }
  | { type: 'jumpscare'; image: string; sound: string }
  | { type: 'caption'; text: string; who: 'self' | 'witness' | 'radio'; dur?: number }
  | { type: 'lights'; on: boolean }
  | { type: 'event'; name: string; text: string }
  | { type: 'ending'; id: string }
  | { type: 'shop'; vendor: string }
  | { type: 'board' }
  | { type: 'deed'; id: number }
  | { type: 'npcmenu'; id: number }

export type Phase = 'day' | 'dusk' | 'night'

export interface World {
  seed: number
  time: number
  grid: Grid
  rng: Rng
  players: Player[]
  enemies: Enemy[]
  phantoms: Phantom[]
  structures: Structure[]
  containers: Container[]
  pickups: Pickup[]
  nodes: ResourceNode[]
  doors: Door[]
  specials: Special[]
  projectiles: Projectile[]
  areas: Area[]
  noises: Noise[]
  events: SimEvent[]
  clock: { day: number; t: number; phase: Phase; running: boolean }
  wave: { active: boolean; toSpawn: number; spawnT: number; size: number }
  flags: Record<string, boolean>
  quest: { chapter: string; step: number }
  stats: Record<string, number>
  achievements: string[]
  lore: string[]
  research: string[]
  markers: Record<string, { x: number; y: number }>
  nextId: number
  hearth: { x: number; y: number; id: number }
  /** Where enemies that spawn at night appear. */
  waveSpawns: { x: number; y: number }[]
  /** Spots used to top up surface wanderers each dawn. */
  wildSpawns: { x: number; y: number; kind: string }[]
  bossId: number | null
  difficulty: import('../content/presets').Difficulty
  decor: Decor[]
  decals: Decal[]
  horror: { t: number; lightsOutT: number; scareCd?: number; tension?: number }
  /** Tile indices of trees that have been cut down (persistent). */
  felled: number[]
  /** Monsters the survivors have met (bestiary unlocks). */
  bestiary: string[]
  /** The Ghost Girl, when she is around. */
  ghost: GhostGirl | null
  ghostT: number
  npcs: Npc[]
  properties: Property[]
  vendorStock: Record<string, { item: string; price: number; qty: number }[]>
  quests: { offers: import('../content/economy').QuestOffer[]; active: ActiveQuest[] }
  event: { id: string; name: string; t: number; dur: number; x?: number; y?: number; data?: number } | null
  eventT: number
  hearthLevel: number
  base: { name: string; banner: string }
  finale: { active: boolean; t: number; dur: number } | null
  ending: string | null
}
