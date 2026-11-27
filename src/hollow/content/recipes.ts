// Crafting recipes and research. Recipes are unlocked by research, discovery, or by default.

export type Station = 'hand' | 'workbench' | 'medical' | 'ritual' | 'gunsmith' | 'cook' | 'purifier'

export const STATION_NAMES: Record<Station, string> = {
  hand: 'By hand',
  workbench: 'Workbench',
  medical: 'Medical Station',
  ritual: 'Ritual Circle',
  gunsmith: 'Gunsmith Bench',
  cook: 'Cookfire or Hearth',
  purifier: 'Water Purifier',
}

export interface RecipeDef {
  id: string
  out: string
  count: number
  inputs: Record<string, number>
  station: Station
  /** Research or discovery flag required. Absent = known from the start. */
  unlock?: string
  /** Only players with this verified supporter tier can craft it. */
  supporter?: 'tier_10'
  category: 'weapons' | 'ammo' | 'medical' | 'survival' | 'traps' | 'ritual' | 'food'
  time: number
}

export const RECIPES: RecipeDef[] = [
  // By hand
  { id: 'bandage', out: 'bandage', count: 2, inputs: { cloth: 2, alcohol: 1 }, station: 'hand', category: 'medical', time: 1 },
  { id: 'club', out: 'w_club', count: 1, inputs: { wood: 4, scrap: 3 }, station: 'hand', category: 'weapons', time: 2 },
  { id: 'molotov', out: 'w_molotov', count: 2, inputs: { glass: 2, fuel: 1, cloth: 1 }, station: 'hand', category: 'weapons', time: 1.5 },
  { id: 'kit_barricade', out: 'p_barricade', count: 1, inputs: { wood: 4 }, station: 'hand', category: 'survival', time: 1 },

  // Workbench
  { id: 'nails', out: 'ammo_nail', count: 20, inputs: { scrap: 2 }, station: 'workbench', category: 'ammo', time: 1 },
  { id: 'turret_belt', out: 'ammo_turret', count: 30, inputs: { scrap: 3, parts: 1 }, station: 'workbench', category: 'ammo', time: 1.5, unlock: 'r_turret' },
  { id: 'rounds', out: 'ammo_revolver', count: 6, inputs: { scrap: 2, parts: 1, fuel: 1 }, station: 'workbench', category: 'ammo', time: 2, unlock: 'r_ballistics' },
  { id: 'shells', out: 'ammo_shell', count: 4, inputs: { scrap: 2, cloth: 1, fuel: 1 }, station: 'workbench', category: 'ammo', time: 2, unlock: 'r_ballistics' },
  { id: 'nailgun', out: 'w_nailgun', count: 1, inputs: { scrap: 8, parts: 4, electronics: 2 }, station: 'workbench', category: 'weapons', time: 4 },
  { id: 'axe', out: 'w_axe', count: 1, inputs: { wood: 3, scrap: 6, parts: 1 }, station: 'workbench', category: 'weapons', time: 3 },
  { id: 'battery', out: 'battery', count: 1, inputs: { scrap: 1, electronics: 1, alcohol: 1 }, station: 'workbench', category: 'survival', time: 2 },
  { id: 'saltbomb', out: 'w_saltbomb', count: 2, inputs: { salt: 3, glass: 1, cloth: 1 }, station: 'workbench', category: 'weapons', time: 2, unlock: 'r_occult' },

  // Medical station
  { id: 'medkit', out: 'medkit', count: 1, inputs: { bandage: 2, alcohol: 2, cloth: 2 }, station: 'medical', category: 'medical', time: 3 },
  { id: 'tonic', out: 'tonic', count: 1, inputs: { alcohol: 1, salt: 1, glass: 1 }, station: 'medical', category: 'medical', time: 2 },
  { id: 'salts', out: 'smelling_salts', count: 1, inputs: { salt: 3, alcohol: 1, bone: 1 }, station: 'medical', category: 'medical', time: 3 },

  // Ritual circle
  { id: 'ritual_blade', out: 'w_ritual', count: 1, inputs: { bone: 4, scrap: 2, soul_fragment: 2 }, station: 'ritual', category: 'ritual', time: 4 },
  { id: 'soul_lantern', out: 'w_lantern', count: 1, inputs: { glass: 2, bone: 3, soul_fragment: 4, fuel: 1 }, station: 'ritual', category: 'ritual', time: 5, unlock: 'r_soul' },
  // By hand: field medicine and simple weapons
  { id: 'salve', out: 'salve', count: 2, inputs: { herbs: 3, cloth: 1 }, station: 'hand', category: 'medical', time: 1.2 },
  { id: 'rope', out: 'rope', count: 1, inputs: { cloth: 2 }, station: 'hand', category: 'survival', time: 0.8 },
  { id: 'rope_fibre', out: 'rope', count: 1, inputs: { herbs: 4 }, station: 'hand', category: 'survival', time: 1 },
  { id: 'bag_satchel', out: 'bag_satchel', count: 1, inputs: { leather: 2, cloth: 3, rope: 1 }, station: 'workbench', category: 'survival', time: 2 },
  { id: 'bag_backpack', out: 'bag_backpack', count: 1, inputs: { leather: 4, cloth: 4, rope: 2, scrap: 3 }, station: 'workbench', category: 'survival', time: 3 },
  { id: 'bag_rig', out: 'bag_rig', count: 1, inputs: { leather: 6, rope: 4, scrap: 6, parts: 2 }, station: 'workbench', category: 'survival', time: 4 },
  { id: 'founder_hatchet', out: 'w_hatchet', count: 1, inputs: { scrap: 6, wood: 3, rope: 1 }, station: 'workbench', category: 'weapons', time: 3, supporter: 'tier_10' },
  { id: 'poultice', out: 'poultice', count: 2, inputs: { herbs: 4, cloth: 2 }, station: 'hand', category: 'medical', time: 1.4 },
  { id: 'vigor_tonic', out: 'vigor_tonic', count: 1, inputs: { herbs: 2, alcohol: 1, gunpowder: 1 }, station: 'medical', category: 'medical', time: 1.6 },
  { id: 'flare', out: 'w_flare', count: 2, inputs: { fuel: 1, gunpowder: 1, cloth: 1 }, station: 'hand', category: 'weapons', time: 1.2 },
  { id: 'decoy', out: 'w_decoy', count: 1, inputs: { parts: 1, scrap: 2, glass: 1 }, station: 'workbench', category: 'weapons', time: 1.5 },
  { id: 'rocks', out: 'w_rock', count: 4, inputs: { stone: 2 }, station: 'hand', category: 'weapons', time: 0.6 },
  { id: 'boil_water', out: 'water_clean', count: 1, inputs: { water_dirty: 1 }, station: 'cook', category: 'survival', time: 1.2 },
  { id: 'purify_water', out: 'water_clean', count: 3, inputs: { water_dirty: 3 }, station: 'purifier', category: 'survival', time: 1.4 },
  { id: 'herbal_tea', out: 'herbal_tea', count: 1, inputs: { herbs: 2, water_clean: 1 }, station: 'cook', category: 'medical', time: 1.4 },
  { id: 'spear', out: 'w_spear', count: 1, inputs: { wood: 3, scrap: 2 }, station: 'hand', category: 'weapons', time: 2 },

  // Gunsmith bench: firearms and ammunition
  { id: 'g_pistol_ammo', out: 'ammo_pistol', count: 10, inputs: { scrap: 2, gunpowder: 1 }, station: 'gunsmith', category: 'ammo', time: 1.5 },
  { id: 'g_rev_ammo', out: 'ammo_revolver', count: 6, inputs: { scrap: 2, gunpowder: 1 }, station: 'gunsmith', category: 'ammo', time: 1.5 },
  { id: 'g_shells', out: 'ammo_shell', count: 5, inputs: { scrap: 1, cloth: 1, gunpowder: 2 }, station: 'gunsmith', category: 'ammo', time: 1.5 },
  { id: 'g_rifle_ammo', out: 'ammo_rifle', count: 5, inputs: { scrap: 2, gunpowder: 2 }, station: 'gunsmith', category: 'ammo', time: 2 },
  { id: 'g_powder', out: 'gunpowder', count: 2, inputs: { fuel: 1, salt: 1, stone: 1 }, station: 'gunsmith', category: 'ammo', time: 2 },
  { id: 'g_pistol', out: 'w_pistol', count: 1, inputs: { scrap: 8, parts: 4, wood: 1 }, station: 'gunsmith', category: 'weapons', time: 4 },
  { id: 'g_revolver', out: 'w_revolver', count: 1, inputs: { scrap: 10, parts: 5, wood: 2 }, station: 'gunsmith', category: 'weapons', time: 5 },
  { id: 'g_shotgun', out: 'w_shotgun', count: 1, inputs: { scrap: 12, parts: 6, wood: 4 }, station: 'gunsmith', category: 'weapons', time: 6 },
  { id: 'g_rifle', out: 'w_rifle', count: 1, inputs: { scrap: 14, parts: 8, wood: 5, electronics: 1 }, station: 'gunsmith', category: 'weapons', time: 8 },
  { id: 'g_machete', out: 'w_machete', count: 1, inputs: { scrap: 6, wood: 1 }, station: 'gunsmith', category: 'weapons', time: 3 },

  // Medical station: serious medicine
  { id: 'm_antiseptic', out: 'antiseptic', count: 2, inputs: { alcohol: 2, herbs: 2, glass: 1 }, station: 'medical', category: 'medical', time: 2 },
  { id: 'm_adrenaline', out: 'adrenaline', count: 1, inputs: { alcohol: 1, herbs: 3, electronics: 1, glass: 1 }, station: 'medical', category: 'medical', time: 3 },

  // Cookfire
  { id: 'c_meat', out: 'cooked_meat', count: 1, inputs: { raw_meat: 1 }, station: 'cook', category: 'food', time: 1 },
  { id: 'c_stew', out: 'stew', count: 2, inputs: { raw_meat: 2, herbs: 2, beans: 1 }, station: 'cook', category: 'food', time: 3 },
  { id: 'c_coffee', out: 'coffee', count: 1, inputs: { glass: 1, herbs: 1 }, station: 'cook', category: 'food', time: 2 },
]

export interface ResearchDef {
  id: string
  name: string
  desc: string
  cost: Record<string, number>
  requires?: string[]
}

/** Research is done at the workbench and unlocks structures and recipes. */
export const RESEARCH: ResearchDef[] = [
  { id: 'r_reinforce', name: 'Load-Bearing Habits', desc: 'Reinforced and quarry walls.', cost: { scrap: 6, wood: 6 } },
  { id: 'r_medicine', name: 'Field Medicine', desc: 'Medical Station, medkits, tonics, smelling salts.', cost: { cloth: 4, alcohol: 3 } },
  { id: 'r_ballistics', name: 'Hand-Loading', desc: 'Craft revolver rounds and shotgun shells.', cost: { scrap: 6, parts: 3, fuel: 1 } },
  { id: 'r_turret', name: 'Valve Logic', desc: 'Automated Turrets and turret belts.', cost: { electronics: 3, parts: 3 }, requires: ['r_reinforce'] },
  { id: 'r_fire', name: 'Controlled Burning', desc: 'Flame Traps.', cost: { fuel: 3, scrap: 4 } },
  { id: 'r_occult', name: 'Salt and Bone', desc: 'Ritual Circle, Ritual Ward, Salt Bombs.', cost: { bone: 3, salt: 3 } },
  { id: 'r_soul', name: 'The Second Fire', desc: 'Soul Turret and Soul Lantern. Requires an absorbed soul.', cost: { soul_fragment: 3, bone: 2 }, requires: ['r_occult', 'soul_any'] },
]
