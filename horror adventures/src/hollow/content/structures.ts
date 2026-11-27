// Buildable structures. Each occupies one tile. Behaviour is chosen by `kind`
// and tuned by the numbers here, so new defences are mostly data.

export type StructureKind = 'wall' | 'door' | 'trap' | 'turret' | 'light' | 'station' | 'ward' | 'storage' | 'bed' | 'alarm' | 'hearth' | 'floor' | 'deco' | 'board' | 'water'

export interface StructureDef {
  id: string
  name: string
  desc: string
  kind: StructureKind
  hp: number
  cost: Record<string, number>
  /** Does it block movement? Doors block only when closed. */
  solid: boolean
  /** Light radius in px (0 = none). */
  light?: number
  lightColor?: string
  /** Sanity restored per second to players inside the light. */
  sanityAura?: number
  trap?: { damage: number; rearm: number; immobilize?: number; uses: number; area?: boolean }
  turret?: { range: number; damage: number; cooldown: number; ammo?: string; energy?: string; spectralOnly?: boolean }
  ward?: { radius: number; repel: 'supernatural' }
  /** Must be placed within this distance of the Hearth (px). */
  nearHearth?: number
  /** Crafting station id it provides. */
  station?: 'workbench' | 'medical' | 'ritual' | 'gunsmith' | 'cook' | 'purifier'
  /** Comfort it adds to the settlement (Sanity regeneration, NPC morale). */
  comfort?: number
  /** Storage slots for storage structures. */
  slots?: number
  /** Research unlock flag needed before it appears in the build menu. */
  unlock?: string
  color: string
}

export const STRUCTURES: Record<string, StructureDef> = {
  hearth: { id: 'hearth', name: 'The Hearth', desc: 'The settlement’s fire. If it goes out, the dark comes in.', kind: 'hearth', hp: 600, cost: {}, solid: true, light: 150, lightColor: '255,170,90', sanityAura: 2.5, color: '#e08a3c' },
  barricade: { id: 'barricade', name: 'Wooden Barricade', desc: 'Basic obstruction. Things will chew through it.', kind: 'wall', hp: 120, cost: { wood: 4 }, solid: true, color: '#7a5b3a' },
  wall: { id: 'wall', name: 'Reinforced Wall', desc: 'Planks backed with scrap plate.', kind: 'wall', hp: 320, cost: { wood: 4, scrap: 4 }, solid: true, unlock: 'r_reinforce', color: '#6d6a62' },
  stonewall: { id: 'stonewall', name: 'Quarry Wall', desc: 'Mortared stone. Slow to build, slow to fall.', kind: 'wall', hp: 520, cost: { stone: 8, scrap: 2 }, solid: true, unlock: 'r_reinforce', color: '#5f5d57' },
  gate: { id: 'gate', name: 'Iron Gate', desc: 'A controlled entrance. Press E to open or close.', kind: 'door', hp: 360, cost: { scrap: 8, parts: 2 }, solid: true, color: '#55534d' },
  spikes: { id: 'spikes', name: 'Spike Trap', desc: 'Damages anything that crosses it. Spares the living, mostly.', kind: 'trap', hp: 80, cost: { scrap: 3, parts: 1 }, solid: false, trap: { damage: 18, rearm: 1.2, uses: 25, area: false }, color: '#8d8f88' },
  beartrap: { id: 'beartrap', name: 'Bear Trap', desc: 'Holds smaller things in place for a few seconds.', kind: 'trap', hp: 60, cost: { scrap: 4, parts: 1 }, solid: false, trap: { damage: 25, rearm: 4, immobilize: 3, uses: 8 }, color: '#7e7a70' },
  flametrap: { id: 'flametrap', name: 'Flame Trap', desc: 'Vents fuel through a pilot light.', kind: 'trap', hp: 90, cost: { scrap: 4, fuel: 2, parts: 1 }, solid: false, trap: { damage: 30, rearm: 3, uses: 10, area: true }, unlock: 'r_fire', color: '#b45a3f' },
  turret: { id: 'turret', name: 'Automated Turret', desc: 'Targets hostile entities. Feed it Turret Belts.', kind: 'turret', hp: 200, cost: { electronics: 2, scrap: 6, ammo_turret: 30 }, solid: true, turret: { range: 190, damage: 12, cooldown: 0.4, ammo: 'ammo_turret' }, unlock: 'r_turret', color: '#4f5550' },
  soulturret: { id: 'soulturret', name: 'Soul Turret', desc: 'Burns soul fragments. Effective only against spectral things — and devastating to them.', kind: 'turret', hp: 180, cost: { bone: 4, electronics: 2, soul_fragment: 2 }, solid: true, turret: { range: 170, damage: 30, cooldown: 0.9, energy: 'soul_fragment', spectralOnly: true }, unlock: 'r_soul', color: '#5a3f70' },
  floodlight: { id: 'floodlight', name: 'Floodlight', desc: 'Illuminates hostile areas. Light steadies the mind.', kind: 'light', hp: 90, cost: { electronics: 1, scrap: 3, glass: 1 }, solid: true, light: 170, lightColor: '235,230,190', sanityAura: 1.2, color: '#c9c3a0' },
  brazier: { id: 'brazier', name: 'Brazier', desc: 'A fire in a bucket. Cheap light.', kind: 'light', hp: 70, cost: { scrap: 2, wood: 3 }, solid: true, light: 110, lightColor: '255,150,80', sanityAura: 0.8, color: '#a55a2a' },
  workbench: { id: 'workbench', name: 'Workbench', desc: 'Unlocks advanced crafting and research.', kind: 'station', hp: 150, cost: { wood: 6, scrap: 2 }, solid: true, station: 'workbench', color: '#7a5b3a' },
  medstation: { id: 'medstation', name: 'Medical Station', desc: 'Craft medicine. Rest beside it to heal slowly.', kind: 'station', hp: 120, cost: { wood: 4, cloth: 4, alcohol: 2 }, solid: true, station: 'medical', unlock: 'r_medicine', color: '#d8d0c0' },
  ritualcircle: { id: 'ritualcircle', name: 'Ritual Circle', desc: 'Chalk, bone, salt. For work that should not be done.', kind: 'station', hp: 100, cost: { bone: 4, salt: 4 }, solid: false, station: 'ritual', unlock: 'r_occult', color: '#6f4f8a' },
  ward: { id: 'ward', name: 'Ritual Ward', desc: 'Repels supernatural entities from its radius. They will test it.', kind: 'ward', hp: 140, cost: { bone: 2, soul_fragment: 1, salt: 2 }, solid: true, ward: { radius: 70, repel: 'supernatural' }, light: 60, lightColor: '170,120,220', unlock: 'r_occult', color: '#8b6bb0' },
  gunsmith: { id: 'gunsmith', name: 'Gunsmith Bench', desc: 'Vise, files and a powder scale. Craft firearms and ammunition.', kind: 'station', hp: 160, cost: { wood: 6, scrap: 8, parts: 2 }, solid: true, station: 'gunsmith', color: '#5a4a3a' },
  cookfire: { id: 'cookfire', name: 'Cookfire', desc: 'A spit and a pot. Cook meat, stew and coffee. Warms you.', kind: 'station', hp: 80, cost: { stone: 4, wood: 3 }, solid: false, station: 'cook', light: 70, lightColor: '255,150,80', sanityAura: 0.6, comfort: 4, color: '#a05a2a' },
  purifier: { id: 'purifier', name: 'Water Purifier', desc: 'Charcoal, sand and a still. Turns three murky bottles into clean ones at once.', kind: 'station', hp: 110, cost: { wood: 4, stone: 4, glass: 2 }, solid: true, station: 'purifier', comfort: 1, color: '#6a8a9a' },
  raincatcher: { id: 'raincatcher', name: 'Rain Collector', desc: 'A tarp and a barrel. Fills slowly with clean water, faster in a storm. Bring an empty bottle.', kind: 'water', hp: 90, cost: { wood: 4, cloth: 3, scrap: 1 }, solid: true, comfort: 1, color: '#5a7a8a' },
  stockpile: { id: 'stockpile', name: 'Stockpile', desc: 'Shared storage. Helpers bring what they gather here.', kind: 'storage', hp: 140, cost: { wood: 10 }, solid: true, slots: 32, color: '#6b4b2a' },
  questboard: { id: 'questboard', name: 'Notice Board', desc: 'Requests from the living, and sometimes from the others.', kind: 'board', hp: 100, cost: { wood: 5 }, solid: true, color: '#7a5b3a' },
  fence: { id: 'fence', name: 'Picket Fence', desc: 'Low and cheap. Slows things more than it stops them.', kind: 'wall', hp: 60, cost: { wood: 2 }, solid: true, color: '#8a6a45' },
  floor_wood: { id: 'floor_wood', name: 'Plank Floor', desc: 'Something to stand on that is not ash.', kind: 'floor', hp: 999, cost: { wood: 1 }, solid: false, comfort: 0.5, color: '#6e5236' },
  floor_stone: { id: 'floor_stone', name: 'Flagstone Floor', desc: 'Laid stone. Solid underfoot.', kind: 'floor', hp: 999, cost: { stone: 1 }, solid: false, comfort: 0.5, color: '#6a6862' },
  floor_rug: { id: 'floor_rug', name: 'Rug', desc: 'A rug from somebody’s parlour. It almost feels like home.', kind: 'floor', hp: 999, cost: { cloth: 3 }, solid: false, comfort: 2, color: '#6a2a26' },
  deco_table: { id: 'deco_table', name: 'Table', desc: 'A place to eat together.', kind: 'deco', hp: 60, cost: { wood: 4 }, solid: true, comfort: 3, color: '#5e4632' },
  deco_chair: { id: 'deco_chair', name: 'Chair', desc: 'Sit. Rest. Listen.', kind: 'deco', hp: 40, cost: { wood: 2 }, solid: false, comfort: 1.5, color: '#6e5236' },
  deco_shelf: { id: 'deco_shelf', name: 'Bookshelf', desc: 'Books, jars, photographs of strangers.', kind: 'deco', hp: 60, cost: { wood: 5, cloth: 1 }, solid: true, comfort: 3, color: '#4a3424' },
  deco_lantern: { id: 'deco_lantern', name: 'Lantern Post', desc: 'A small, steady light.', kind: 'light', hp: 50, cost: { wood: 2, glass: 1, fuel: 1 }, solid: true, light: 90, lightColor: '255,210,140', sanityAura: 0.6, comfort: 2, color: '#c9a060' },
  deco_banner: { id: 'deco_banner', name: 'Settlement Banner', desc: 'Your colours, raised against the dark.', kind: 'deco', hp: 50, cost: { cloth: 4, wood: 2 }, solid: true, comfort: 4, color: '#8a2a24' },
  deco_planter: { id: 'deco_planter', name: 'Planter', desc: 'Something green that is not trying to kill you. Grows herbs.', kind: 'deco', hp: 40, cost: { wood: 2, stone: 2 }, solid: true, comfort: 3, color: '#4a6a3a' },
  deco_candles: { id: 'deco_candles', name: 'Vigil Candles', desc: 'For the names the voice has already read.', kind: 'deco', hp: 20, cost: { cloth: 1, fuel: 1 }, solid: false, light: 40, lightColor: '255,200,120', sanityAura: 0.4, comfort: 2, color: '#e8e0cc' },
  deco_trophy: { id: 'deco_trophy', name: 'Bell Trophy', desc: 'A shard of the Bellman’s bell, mounted. Proof that they die.', kind: 'deco', hp: 80, cost: { scrap: 4, bone: 4 }, solid: true, comfort: 8, unlock: 'boss_dead', color: '#c69a58' },
  chest: { id: 'chest', name: 'Storage Chest', desc: 'Shared storage. Contents survive your death.', kind: 'storage', hp: 100, cost: { wood: 6 }, solid: true, color: '#6b4b2a' },
  bedroll: { id: 'bedroll', name: 'Bedroll', desc: 'Sleep through the grey hours to restore Sanity. Sets your waking point.', kind: 'bed', hp: 50, cost: { cloth: 5, wood: 2 }, solid: false, color: '#7d6a55' },
  alarm: { id: 'alarm', name: 'Alarm Bell', desc: 'Rings when something hostile comes near. You will hear it from anywhere.', kind: 'alarm', hp: 60, cost: { scrap: 3, parts: 1 }, solid: true, color: '#a08a50' },
}

export const BUILD_CATEGORIES: { id: string; name: string; items: string[] }[] = [
  { id: 'defence', name: 'Defence', items: ['barricade', 'fence', 'wall', 'stonewall', 'gate', 'spikes', 'beartrap', 'flametrap', 'turret', 'soulturret', 'ward', 'alarm'] },
  { id: 'stations', name: 'Stations', items: ['workbench', 'gunsmith', 'medstation', 'cookfire', 'purifier', 'raincatcher', 'ritualcircle', 'stockpile', 'chest', 'questboard', 'bedroll'] },
  { id: 'light', name: 'Light', items: ['brazier', 'floodlight', 'deco_lantern', 'deco_candles'] },
  { id: 'home', name: 'Home', items: ['floor_wood', 'floor_stone', 'floor_rug', 'deco_table', 'deco_chair', 'deco_shelf', 'deco_banner', 'deco_planter', 'deco_trophy'] },
]
export const BUILD_ORDER = BUILD_CATEGORIES.flatMap((c) => c.items)

/** Hearth upgrade tiers: light radius, health, comfort and what it costs to reach. */
export const HEARTH_LEVELS = [
  { name: 'Ember Hearth', light: 150, hp: 600, radius: 220, cost: {} as Record<string, number> },
  { name: 'Stone Hearth', light: 190, hp: 900, radius: 280, cost: { stone: 15, scrap: 6, wood: 10 } },
  { name: 'Great Hearth', light: 240, hp: 1300, radius: 340, cost: { stone: 30, scrap: 14, bone: 6, soul_fragment: 2 } },
]
