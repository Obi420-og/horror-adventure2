// Supporter packs and inventory upgrades: data only.
// What a pack grants is decided here; WHO owns a pack is decided only by the
// server (Stripe webhook → Upstash Redis), and the host verifies it before
// applying anything.

export type Tier = 'tier_5' | 'tier_10'

export interface SupporterTier {
  id: Tier
  name: string
  price: string
  /** Permanent max-health bonus. */
  hp: number
  /** Permanent extra pack slots. */
  slots: number
  torchTint: [number, number, number]
  aura: boolean
  perks: string[]
  /** Run-start kit, claimable once per world. */
  kit: [string, number][]
}

export const SUPPORTER: Record<Tier, SupporterTier> = {
  tier_5: {
    id: 'tier_5',
    name: 'Survivor’s Gratitude Pack',
    price: '$5',
    hp: 15,
    slots: 2,
    torchTint: [1, 0.78, 0.5],
    aura: false,
    perks: [
      'Weathered Duster outfit (exclusive)',
      'Amber torch tint',
      '+15 max health, every run',
      '+2 pack slots (supporter pouch), every run',
      'Care package once per world: reinforced club, 3 clean waters, 2 salves, 2 road flares',
    ],
    kit: [['w_club', 1], ['water_clean', 3], ['salve', 2], ['w_flare', 2]],
  },
  tier_10: {
    id: 'tier_10',
    name: 'Vanguard — Founder’s Arsenal Pack',
    price: '$10',
    hp: 30,
    slots: 4,
    torchTint: [0.78, 0.9, 1],
    aura: true,
    perks: [
      'Everything in the $5 pack',
      '+30 max health and +4 pack slots instead',
      'Founder’s Tactical Hatchet and its blueprint (ember trail, its own sound)',
      'Moonlight torch tint, founder aura, salute emote (T) and ★ badge',
      'Supply drop once per world: the hatchet, 5 clean waters, 2 medkits, 2 poultices, 2 flares, 2 tin rattles, wood, stone and scrap',
    ],
    kit: [['w_hatchet', 1], ['water_clean', 5], ['medkit', 2], ['poultice', 2], ['w_flare', 2], ['w_decoy', 2], ['wood', 20], ['stone', 12], ['scrap', 10]],
  },
}

/** Inventory upgrades: crafted at a workbench, kept permanently on your profile. */
export interface BagTier {
  level: number
  item: string
  name: string
  /** Extra pack slots over the base 24. */
  slots: number
  /** Extra hotbar slots over the base 6. */
  hotbar: number
  /** Extra carry weight over the base 40. */
  carry: number
}

export const BAGS: BagTier[] = [
  { level: 0, item: '', name: 'Bare shoulders', slots: 0, hotbar: 0, carry: 0 },
  { level: 1, item: 'bag_satchel', name: 'Torn Satchel', slots: 4, hotbar: 1, carry: 8 },
  { level: 2, item: 'bag_backpack', name: 'Reinforced Backpack', slots: 8, hotbar: 2, carry: 16 },
  { level: 3, item: 'bag_rig', name: 'Expedition Rig', slots: 12, hotbar: 3, carry: 24 },
]

export const BASE_SLOTS = 24
export const BASE_HOTBAR = 6
export const BASE_CARRY = 40
