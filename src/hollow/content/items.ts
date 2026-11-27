// Item definitions. Everything the player can hold lives here.
// Adding an item is a data change: give it an id, a kind, and an icon colour.

export type Rarity = 'common' | 'uncommon' | 'rare' | 'relic'
export type ItemKind = 'resource' | 'weapon' | 'ammo' | 'consumable' | 'tool' | 'key' | 'relic' | 'placeable' | 'currency'

export interface ItemDef {
  id: string
  name: string
  desc: string
  kind: ItemKind
  rarity: Rarity
  stack: number
  weight: number
  /** Icon is drawn procedurally from a glyph and colour so it can be replaced by art later. */
  icon: { glyph: string; color: string }
  /** For consumables: what happens on use. */
  use?: { heal?: number; sanity?: number; stamina?: number; cleanse?: boolean; battery?: number; time?: number; hunger?: number; warmth?: number; stopBleed?: boolean; thirst?: number; /** Inventory upgrade level granted. */ bag?: number; /** Chance of sickness (dirty water). */ sick?: number; /** Item handed back after use (the empty bottle). */ returns?: string }
  /** For placeables: which structure it builds. */
  structure?: string
  /** Weapon id when kind === 'weapon'. */
  weapon?: string
  /** Trade value in scrip. Derived from rarity when absent. */
  value?: number
}

const I = (def: ItemDef) => def

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(
  [
    // Resources
    I({ id: 'wood', name: 'Splintered Wood', desc: 'Planks pried from houses that did not want to be left.', kind: 'resource', rarity: 'common', stack: 50, weight: 0.5, icon: { glyph: '≡', color: '#8a6a45' } }),
    I({ id: 'scrap', name: 'Scrap Metal', desc: 'Rusted offcuts. Still sharp where it matters.', kind: 'resource', rarity: 'common', stack: 50, weight: 0.6, icon: { glyph: '⌗', color: '#8d8f88' } }),
    I({ id: 'cloth', name: 'Cloth', desc: 'Torn linen. Some of it is monogrammed.', kind: 'resource', rarity: 'common', stack: 30, weight: 0.1, icon: { glyph: '∽', color: '#cfc6b0' } }),
    I({ id: 'alcohol', name: 'Surgical Alcohol', desc: 'For wounds, for fire, for courage.', kind: 'resource', rarity: 'common', stack: 10, weight: 0.4, icon: { glyph: '◊', color: '#9fb7b0' } }),
    I({ id: 'glass', name: 'Glass Bottle', desc: 'Empty. The label has been scratched off.', kind: 'resource', rarity: 'common', stack: 10, weight: 0.3, icon: { glyph: 'Ů', color: '#6f9e8f' } }),
    I({ id: 'fuel', name: 'Lamp Fuel', desc: 'Smells of 1927.', kind: 'resource', rarity: 'uncommon', stack: 10, weight: 0.5, icon: { glyph: '◍', color: '#b88c3a' } }),
    I({ id: 'parts', name: 'Mechanical Parts', desc: 'Springs, cogs, a tooth that is not a cog.', kind: 'resource', rarity: 'uncommon', stack: 20, weight: 0.4, icon: { glyph: '✲', color: '#a39a7a' } }),
    I({ id: 'electronics', name: 'Electronics', desc: 'Valves and copper. Hums faintly when held.', kind: 'resource', rarity: 'uncommon', stack: 20, weight: 0.3, icon: { glyph: 'Ω', color: '#7fa0a8' } }),
    I({ id: 'bone', name: 'Ancient Bone', desc: 'Older than the town. Older than the hill the town is on.', kind: 'resource', rarity: 'uncommon', stack: 20, weight: 0.3, icon: { glyph: '†', color: '#ddd3bb' } }),
    I({ id: 'salt', name: 'Consecrated Salt', desc: 'They lined every threshold with it. It was not enough.', kind: 'resource', rarity: 'uncommon', stack: 20, weight: 0.2, icon: { glyph: '∴', color: '#ecebe4' } }),
    I({ id: 'soul_fragment', name: 'Soul Fragment', desc: 'A splinter of something that used to be someone.', kind: 'resource', rarity: 'rare', stack: 20, weight: 0, icon: { glyph: '✧', color: '#a77bd1' } }),
    I({ id: 'stone', name: 'Quarry Stone', desc: 'Grey stone veined with something like rust.', kind: 'resource', rarity: 'common', stack: 50, weight: 0.8, icon: { glyph: '◆', color: '#77756d' } }),

    // Currency and story
    I({ id: 'scrip', name: 'Company Scrip', desc: 'Ashen Vale Mining Co. scrip. Worthless anywhere else. Here, it buys bullets.', kind: 'currency', rarity: 'common', stack: 9999, weight: 0, icon: { glyph: '¤', color: '#d8c070' }, value: 1 }),
    I({ id: 'splinter_1', name: 'Splinter of the Bell — Bronze', desc: 'Taken from the Bellman. Warm. It hums in time with your pulse.', kind: 'key', rarity: 'relic', stack: 1, weight: 0.5, icon: { glyph: '◭', color: '#c69a58' } }),
    I({ id: 'splinter_2', name: 'Splinter of the Bell — Static', desc: 'Pried from the Listener at Relay 9. It crackles with voices.', kind: 'key', rarity: 'relic', stack: 1, weight: 0.5, icon: { glyph: '◭', color: '#9fb7c8' } }),
    I({ id: 'splinter_3', name: 'Splinter of the Bell — Root', desc: 'Cut from the Harvestman. Something is still growing in it.', kind: 'key', rarity: 'relic', stack: 1, weight: 0.5, icon: { glyph: '◭', color: '#91a08b' } }),
    I({ id: 'splinter_4', name: 'Splinter of the Bell — Salt', desc: 'Given up by the Salt Wife. It is always wet.', kind: 'key', rarity: 'relic', stack: 1, weight: 0.5, icon: { glyph: '◭', color: '#e8e6dc' } }),
    I({ id: 'herbs', name: 'Grave Herbs', desc: 'Yarrow and something greyer. Grows best near the dead.', kind: 'resource', rarity: 'common', stack: 30, weight: 0.05, icon: { glyph: '♣', color: '#7a9a6a' } }),
    I({ id: 'gunpowder', name: 'Black Powder', desc: 'From the mine stores. Keep it dry and keep it away from the fire.', kind: 'resource', rarity: 'uncommon', stack: 40, weight: 0.1, icon: { glyph: '∷', color: '#3a3a36' }, value: 6 }),
    I({ id: 'ammo_rifle', name: '.30 Rifle Rounds', desc: 'Long brass for a long gun.', kind: 'ammo', rarity: 'uncommon', stack: 30, weight: 0.06, icon: { glyph: '⁞', color: '#b89a5a' }, value: 6 }),
    I({ id: 'w_rifle', name: 'Hunting Rifle', desc: 'Bolt action. Slow, quiet for its size, devastating.', kind: 'weapon', rarity: 'rare', stack: 1, weight: 3.6, icon: { glyph: '—', color: '#7a5a3a' }, weapon: 'rifle', value: 260 }),
    I({ id: 'w_machete', name: 'Machete', desc: 'Forged at the gunsmith bench from a mine saw.', kind: 'weapon', rarity: 'uncommon', stack: 1, weight: 1.4, icon: { glyph: '∕', color: '#c9c5ba' }, weapon: 'machete', value: 90 }),
    I({ id: 'w_spear', name: 'Rail Spear', desc: 'A sharpened rail spike on a pole. Keeps things at a distance.', kind: 'weapon', rarity: 'common', stack: 1, weight: 2.2, icon: { glyph: '↑', color: '#8a8a82' }, weapon: 'spear', value: 50 }),
    I({ id: 'salve', name: 'Herbal Salve', desc: 'Herbs ground into tallow. Soothes the skin and the nerves.', kind: 'consumable', rarity: 'common', stack: 8, weight: 0.1, icon: { glyph: '◒', color: '#8aa070' }, use: { heal: 18, sanity: 6, time: 1.2 } }),
    I({ id: 'antiseptic', name: 'Antiseptic', desc: 'Stops bleeding instantly. Hurts like the devil.', kind: 'consumable', rarity: 'uncommon', stack: 5, weight: 0.2, icon: { glyph: '✚', color: '#c0d8d0' }, use: { heal: 10, stopBleed: true, time: 0.7 } }),
    I({ id: 'adrenaline', name: 'Adrenaline Shot', desc: 'Field medicine. Full stamina, a burst of health, a racing heart.', kind: 'consumable', rarity: 'rare', stack: 3, weight: 0.1, icon: { glyph: '↯', color: '#d07040' }, use: { heal: 40, stamina: 100, sanity: -3, time: 0.5 } }),
    I({ id: 'water_dirty', name: 'Murky Water', desc: 'Pond water in a bottle. Things are swimming in it. Boil it first, if you can.', kind: 'consumable', rarity: 'common', stack: 6, weight: 0.5, icon: { glyph: '◖', color: '#6a7a5a' }, use: { thirst: 28, sick: 0.45, time: 1, returns: 'glass' }, value: 1 }),
    I({ id: 'water_clean', name: 'Clean Water', desc: 'Boiled and cooled. It tastes of the bottle and nothing else, which is perfect.', kind: 'consumable', rarity: 'common', stack: 6, weight: 0.5, icon: { glyph: '◖', color: '#7ab0c8' }, use: { thirst: 50, stamina: 15, time: 1, returns: 'glass' }, value: 6 }),
    I({ id: 'herbal_tea', name: 'Yarrow Tea', desc: 'Grave herbs steeped in boiled water. Warm, bitter, steadying.', kind: 'consumable', rarity: 'common', stack: 4, weight: 0.5, icon: { glyph: '☕', color: '#8aa070' }, use: { thirst: 35, sanity: 10, warmth: 12, heal: 6, time: 1.2, returns: 'glass' }, value: 10 }),
    I({ id: 'vigor_tonic', name: 'Vigor Tonic', desc: 'Herbs, alcohol and black powder (do not ask). Your legs stop arguing with you.', kind: 'consumable', rarity: 'uncommon', stack: 4, weight: 0.2, icon: { glyph: 'ϟ', color: '#d0a040' }, use: { stamina: 100, thirst: -5, sanity: 3, time: 0.6 }, value: 16 }),
    I({ id: 'poultice', name: 'Herb Poultice', desc: 'Packed herbs bound in cloth. Slow, but it closes wounds and cleans them.', kind: 'consumable', rarity: 'common', stack: 6, weight: 0.1, icon: { glyph: '✚', color: '#7a9a6a' }, use: { heal: 30, stopBleed: true, time: 2 }, value: 9 }),
    I({ id: 'guide', name: 'Field Survival Guide', desc: 'A dog-eared Ashen Vale Works safety manual, annotated in three different hands. Press V to read it.', kind: 'key', rarity: 'rare', stack: 1, weight: 0.2, icon: { glyph: '▤', color: '#c6a268' } }),
    I({ id: 'stew', name: 'Hearth Stew', desc: 'Meat, herbs, beans. The best thing you have eaten in decades.', kind: 'consumable', rarity: 'uncommon', stack: 5, weight: 0.5, icon: { glyph: '◓', color: '#a06a3a' }, use: { hunger: 70, warmth: 30, heal: 15, sanity: 8, time: 1.6 } }),

    // Ammunition
    I({ id: 'ammo_revolver', name: '.38 Rounds', desc: 'Brass rounds wrapped in a parish newsletter.', kind: 'ammo', rarity: 'uncommon', stack: 36, weight: 0.05, icon: { glyph: '⁝', color: '#c6a268' } }),
    I({ id: 'ammo_shell', name: 'Shotgun Shells', desc: 'Red paper hulls, swollen with damp.', kind: 'ammo', rarity: 'uncommon', stack: 24, weight: 0.08, icon: { glyph: '▮', color: '#b45a3f' } }),
    I({ id: 'ammo_nail', name: 'Nail Strip', desc: 'Forty nails glued to a paper spine.', kind: 'ammo', rarity: 'common', stack: 80, weight: 0.02, icon: { glyph: '⫶', color: '#9a9a92' } }),
    I({ id: 'ammo_turret', name: 'Turret Belt', desc: 'Hand-loaded scrap rounds for an automated turret.', kind: 'ammo', rarity: 'uncommon', stack: 120, weight: 0.02, icon: { glyph: '⋮', color: '#c09060' } }),
    I({ id: 'battery', name: 'Battery Cell', desc: 'A wet cell. It keeps the dark at arm’s length for a while.', kind: 'consumable', rarity: 'common', stack: 6, weight: 0.3, icon: { glyph: '▣', color: '#d8c56a' }, use: { battery: 100, time: 0.8 } }),

    // Consumables
    I({ id: 'bandage', name: 'Improvised Bandage', desc: 'Cloth soaked in alcohol. It stings, which is a good sign.', kind: 'consumable', rarity: 'common', stack: 8, weight: 0.1, icon: { glyph: '✚', color: '#e7ddc8' }, use: { heal: 25, time: 1.6, stopBleed: true } }),
    I({ id: 'medkit', name: 'Field Medkit', desc: 'An army kit. Somebody wrote “DON’T” on the morphine.', kind: 'consumable', rarity: 'uncommon', stack: 3, weight: 0.6, icon: { glyph: '✙', color: '#b45a3f' }, use: { heal: 70, time: 2.6, stopBleed: true } }),
    I({ id: 'tonic', name: 'Laudanum Tonic', desc: 'Quiets the whispering. Briefly.', kind: 'consumable', rarity: 'uncommon', stack: 5, weight: 0.2, icon: { glyph: 'ð', color: '#91a08b' }, use: { sanity: 30, time: 1.2 } }),
    I({ id: 'smelling_salts', name: 'Smelling Salts', desc: 'Drags a mind back into its body. Cleanses possession.', kind: 'consumable', rarity: 'rare', stack: 3, weight: 0.1, icon: { glyph: '✺', color: '#e8e2d0' }, use: { sanity: 20, cleanse: true, time: 0.6 } }),
    I({ id: 'ration', name: 'Tinned Ration', desc: 'Dated 1926. Hard biscuit and salt pork. It fills you.', kind: 'consumable', rarity: 'common', stack: 6, weight: 0.4, icon: { glyph: '◘', color: '#9e8d6a' }, use: { stamina: 100, heal: 8, hunger: 40, time: 1.4 } }),
    I({ id: 'beans', name: 'Tinned Beans', desc: 'Cold, but the label still has a smiling cowboy on it.', kind: 'consumable', rarity: 'common', stack: 6, weight: 0.4, icon: { glyph: '◙', color: '#b0703a' }, use: { hunger: 35, stamina: 30, time: 1.4 } }),
    I({ id: 'jerky', name: 'Jerky', desc: 'Salted, dried, probably beef.', kind: 'consumable', rarity: 'common', stack: 10, weight: 0.1, icon: { glyph: '≈', color: '#7a4a2a' }, use: { hunger: 18, time: 0.8 } }),
    I({ id: 'raw_meat', name: 'Raw Meat', desc: 'From something that was mostly an animal. Cook it at a fire before you eat it.', kind: 'consumable', rarity: 'common', stack: 10, weight: 0.3, icon: { glyph: '♥', color: '#9a2a2a' }, use: { hunger: 10, sanity: -4, time: 1.2 } }),
    I({ id: 'cooked_meat', name: 'Cooked Meat', desc: 'Charred over the Hearth. Warm all the way down.', kind: 'consumable', rarity: 'common', stack: 10, weight: 0.3, icon: { glyph: '♨', color: '#a0602a' }, use: { hunger: 45, warmth: 15, heal: 6, time: 1.4 } }),
    I({ id: 'coffee', name: 'Thermos of Coffee', desc: 'Still hot. Nobody knows how.', kind: 'consumable', rarity: 'uncommon', stack: 3, weight: 0.5, icon: { glyph: '☕', color: '#6a4a30' }, use: { warmth: 40, stamina: 60, sanity: 4, time: 1.2 } }),

    // Keys and quest items
    I({ id: 'flashlight', name: 'Signal Torch', desc: 'A heavy torch stamped ASHEN VALE WORKS. Press F.', kind: 'tool', rarity: 'common', stack: 1, weight: 1, icon: { glyph: '☼', color: '#e6d48f' } }),
    I({ id: 'fuse', name: 'Ceramic Fuse', desc: 'Rated for the facility generator.', kind: 'key', rarity: 'uncommon', stack: 1, weight: 0.2, icon: { glyph: '⊟', color: '#c6a268' } }),
    I({ id: 'keycard_b', name: 'Ward B Pass', desc: 'A brass pass. The photograph has no face.', kind: 'key', rarity: 'uncommon', stack: 1, weight: 0, icon: { glyph: '▭', color: '#c6a268' } }),
    I({ id: 'chapel_key', name: 'Chapel Key', desc: 'Iron, cold, and heavier than it should be.', kind: 'key', rarity: 'rare', stack: 1, weight: 0.2, icon: { glyph: '⚷', color: '#a9a39a' } }),

    // Weapons (each links to a weapon definition)
    I({ id: 'w_pipe', name: 'Rusted Pipe', desc: 'Cheap, reliable, loud.', kind: 'weapon', rarity: 'common', stack: 1, weight: 2, icon: { glyph: '/', color: '#8d6f5a' }, weapon: 'pipe' }),
    I({ id: 'w_axe', name: 'Fire Axe', desc: 'Heavy. Slow. Final.', kind: 'weapon', rarity: 'uncommon', stack: 1, weight: 3.5, icon: { glyph: 'ᚩ', color: '#b45a3f' }, weapon: 'axe' }),
    I({ id: 'w_cleaver', name: 'Butcher’s Cleaver', desc: 'Fast and short.', kind: 'weapon', rarity: 'common', stack: 1, weight: 1.2, icon: { glyph: '⊿', color: '#b9b5aa' }, weapon: 'cleaver' }),
    I({ id: 'w_club', name: 'Reinforced Club', desc: 'Wood bound with scrap. Crafted, not found.', kind: 'weapon', rarity: 'common', stack: 1, weight: 2.4, icon: { glyph: '!', color: '#8a6a45' }, weapon: 'club' }),
    I({ id: 'w_ritual', name: 'Ritual Blade', desc: 'Bone hilt. It cuts things that are not there.', kind: 'weapon', rarity: 'rare', stack: 1, weight: 0.8, icon: { glyph: '✝', color: '#a77bd1' }, weapon: 'ritual' }),
    I({ id: 'ammo_pistol', name: '.32 Rounds', desc: 'Pistol ammunition in a waxed paper box.', kind: 'ammo', rarity: 'common', stack: 48, weight: 0.04, icon: { glyph: '⁚', color: '#d0b070' } }),
    I({ id: 'w_pistol', name: 'Service Pistol', desc: 'A dependable handgun. Eight rounds, quick to reload.', kind: 'weapon', rarity: 'common', stack: 1, weight: 0.9, icon: { glyph: '¬', color: '#9a9a92' }, weapon: 'pistol' }),
    I({ id: 'w_revolver', name: 'Revolver', desc: 'Six rounds. Make each one an argument.', kind: 'weapon', rarity: 'uncommon', stack: 1, weight: 1.1, icon: { glyph: '⌐', color: '#c6a268' }, weapon: 'revolver' }),
    I({ id: 'w_shotgun', name: 'Coach Gun', desc: 'Two barrels, close quarters.', kind: 'weapon', rarity: 'rare', stack: 1, weight: 3.2, icon: { glyph: '═', color: '#b45a3f' }, weapon: 'shotgun' }),
    I({ id: 'w_nailgun', name: 'Nail Gun', desc: 'Pneumatic, improvised, oddly comforting.', kind: 'weapon', rarity: 'uncommon', stack: 1, weight: 2.2, icon: { glyph: '⊏', color: '#9a9a92' }, weapon: 'nailgun' }),
    I({ id: 'w_molotov', name: 'Molotov', desc: 'Glass, fuel, cloth. Throw and step back.', kind: 'weapon', rarity: 'common', stack: 5, weight: 0.6, icon: { glyph: '♨', color: '#e08a3c' }, weapon: 'molotov' }),
    I({ id: 'w_saltbomb', name: 'Salt Bomb', desc: 'Bursts into consecrated salt. Spectres hate it.', kind: 'weapon', rarity: 'uncommon', stack: 5, weight: 0.4, icon: { glyph: '✳', color: '#ecebe4' }, weapon: 'saltbomb' }),
    I({ id: 'w_hatchet', name: 'Founder’s Tactical Hatchet', desc: 'Blued steel, a hickory haft wrapped in signal-red cord. It rings when it bites, and leaves embers in the air. Fells trees like an axe.', kind: 'weapon', rarity: 'relic', stack: 1, weight: 1.3, icon: { glyph: '⚒', color: '#e0a040' }, weapon: 'hatchet', value: 0 }),
    I({ id: 'leather', name: 'Rough Hide', desc: 'Scraped from something that was nearly a dog. Tough, and it will hold a stitch.', kind: 'resource', rarity: 'common', stack: 20, weight: 0.3, icon: { glyph: '▱', color: '#8a5a3a' }, value: 4 }),
    I({ id: 'rope', name: 'Rope', desc: 'Twisted cloth and fibre. Holds packs together and, occasionally, people.', kind: 'resource', rarity: 'common', stack: 20, weight: 0.2, icon: { glyph: '§', color: '#b8a070' }, value: 3 }),
    I({ id: 'bag_satchel', name: 'Torn Satchel', desc: 'Inventory upgrade: +4 pack slots, a 7th hotbar slot and more carry weight. Use it to strap it on — kept for every future run.', kind: 'consumable', rarity: 'uncommon', stack: 1, weight: 0.5, icon: { glyph: '◩', color: '#a07a50' }, use: { bag: 1, time: 1.2 }, value: 40 }),
    I({ id: 'bag_backpack', name: 'Reinforced Backpack', desc: 'Inventory upgrade: +8 pack slots, 8 hotbar slots. Needs the Torn Satchel first. Kept for every future run.', kind: 'consumable', rarity: 'rare', stack: 1, weight: 0.8, icon: { glyph: '◪', color: '#7a6a4a' }, use: { bag: 2, time: 1.4 }, value: 90 }),
    I({ id: 'bag_rig', name: 'Expedition Rig', desc: 'Inventory upgrade: +12 pack slots, 9 hotbar slots, the most carry weight. Needs the Backpack first. Kept for every future run.', kind: 'consumable', rarity: 'relic', stack: 1, weight: 1, icon: { glyph: '▦', color: '#c6a268' }, use: { bag: 3, time: 1.6 }, value: 160 }),
    I({ id: 'w_rock', name: 'Throwing Stone', desc: 'A fist-sized stone. Throw it somewhere you are not, and listen to them go and look.', kind: 'weapon', rarity: 'common', stack: 12, weight: 0.3, icon: { glyph: '●', color: '#8a877d' }, weapon: 'rock', value: 1 }),
    I({ id: 'w_flare', name: 'Road Flare', desc: 'Burns red for twenty seconds. Most of them will not walk into it. Most.', kind: 'weapon', rarity: 'uncommon', stack: 6, weight: 0.3, icon: { glyph: '¡', color: '#e0503a' }, weapon: 'flare', value: 18 }),
    I({ id: 'w_decoy', name: 'Tin Rattle', desc: 'A clockwork toy that rattles and chimes after it lands. It sounds like someone hiding badly.', kind: 'weapon', rarity: 'uncommon', stack: 4, weight: 0.4, icon: { glyph: '♪', color: '#c9b070' }, weapon: 'decoy', value: 22 }),
    I({ id: 'w_lantern', name: 'Soul Lantern', desc: 'Burns soul fragments. Spectral things scream in its light.', kind: 'weapon', rarity: 'relic', stack: 1, weight: 1.4, icon: { glyph: '♁', color: '#a77bd1' }, weapon: 'lantern' }),

    // Placeables are produced by recipes and spent by building.
    I({ id: 'p_barricade', name: 'Barricade Kit', desc: 'Place a wooden barricade.', kind: 'placeable', rarity: 'common', stack: 10, weight: 1, icon: { glyph: '#', color: '#8a6a45' }, structure: 'barricade' }),
  ].map((item) => [item.id, item]),
)

export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#cec7b8',
  uncommon: '#91a08b',
  rare: '#c6a268',
  relic: '#a77bd1',
}

const RARITY_VALUE: Record<Rarity, number> = { common: 4, uncommon: 12, rare: 40, relic: 120 }
const KIND_MULT: Partial<Record<ItemKind, number>> = { weapon: 6, consumable: 2.2, ammo: 0.8, resource: 1, tool: 3 }

/** Value of one unit in scrip. */
export function itemValue(id: string): number {
  const def = ITEMS[id]
  if (!def) return 0
  if (def.value !== undefined) return def.value
  if (def.kind === 'key' || def.kind === 'relic') return 0
  return Math.max(1, Math.round(RARITY_VALUE[def.rarity] * (KIND_MULT[def.kind] ?? 1)))
}

export function itemDef(id: string): ItemDef {
  const def = ITEMS[id]
  if (!def) throw new Error(`Unknown item ${id}`)
  return def
}
