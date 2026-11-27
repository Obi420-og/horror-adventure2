// Character customisation options. The sprite generator layers these in order:
// legs → boots → torso/coat → scarf → backpack → arms → head (skin, scars, beard) → hair → glasses → mask/hat → marking.

export interface Appearance {
  name: string
  preset: string
  skin: number
  hairStyle: number
  hairColor: number
  beard: number
  glasses: number
  jacketStyle: number
  jacketColor: number
  trouserColor: number
  scarf: boolean
  mask: number
  hat: number
  backpack: boolean
  scar: number
  marking: number
}

export const SKIN_TONES = ['#f0d6bd', '#d9b391', '#b98a64', '#8d5f3e', '#5e3d27', '#c9c2b4']
export const HAIR_STYLES = ['Cropped', 'Parted', 'Long', 'Shaved', 'Tied back', 'Pinned bun', 'Braid']
export const HAIR_COLORS = ['#1c1714', '#3b2a1e', '#6b4a2b', '#a37a4a', '#8a8a82', '#d8d2c2', '#7a3424']
export const BEARDS = ['None', 'Stubble', 'Full beard', 'Moustache']
export const GLASSES = ['None', 'Round spectacles', 'Wire half-rims']
export const JACKET_STYLES = ['Work coat', 'Wool vest', 'Hooded parka', 'Orderly smock', 'Nurse cape', 'Army greatcoat', 'Weathered duster ★']
export const CLOTH_COLORS = ['#3d4a42', '#4a3b30', '#5b2a26', '#2f3640', '#6b6550', '#7d7a70', '#2a2624', '#a39a86']
export const MASKS = ['None', 'Gas mask', 'Cloth wrap', 'Porcelain half-mask']
export const HATS = ['None', 'Flat cap', 'Miner’s helmet', 'Hood', 'Nurse’s cap']
export const SCARS = ['None', 'Brow', 'Cheek', 'Stitched lip']
export const MARKINGS = ['The Eye (I)', 'The Door (II)', 'The Tongue (III)', 'The Crown (IV)']
export const MARKING_COLORS = ['#e0503a', '#b88ae8', '#e6c070', '#a8c49a']

export const DEFAULT_APPEARANCE: Appearance = {
  name: 'Tomas Reyes',
  preset: 'tomas',
  skin: 2,
  hairStyle: 1,
  hairColor: 1,
  beard: 2,
  glasses: 0,
  jacketStyle: 0,
  jacketColor: 0,
  trouserColor: 1,
  scarf: true,
  mask: 0,
  hat: 0,
  backpack: true,
  scar: 0,
  marking: 1,
}

/** Cosmetics unlocked by achievements. Locked options show the achievement that unlocks them. */
export const COSMETIC_UNLOCKS: { field: keyof Appearance; value: number; achievement: string }[] = [
  { field: 'mask', value: 3, achievement: 'possessed' },
  { field: 'hat', value: 2, achievement: 'power' },
  { field: 'jacketStyle', value: 3, achievement: 'silent' },
  // Supporter cosmetic (unlocked by a server-verified pack, cached locally).
  { field: 'jacketStyle', value: 6, achievement: 'tier_5' },
]
