// Weapon definitions. Combat code reads only these numbers; no weapon is special-cased in code.

export type DamageType = 'blunt' | 'edge' | 'ballistic' | 'fire' | 'spectral' | 'salt'

export interface WeaponDef {
  id: string
  kind: 'melee' | 'ranged' | 'thrown'
  damage: number
  heavyDamage?: number
  damageType: DamageType
  /** Melee reach or projectile range in world pixels. */
  range: number
  /** Melee arc in radians. */
  arc?: number
  /** Seconds between attacks. */
  cooldown: number
  staminaCost: number
  /** Melee durability; undefined means unbreakable. */
  durability?: number
  ammo?: string
  magazine?: number
  reloadTime?: number
  projectileSpeed?: number
  spread?: number
  pellets?: number
  /** Noise radius (world px) an attack makes. Enemies hear this. */
  noise: number
  knockback: number
  /** Animation used by the player animator. */
  anim: 'attack' | 'heavy' | 'shoot' | 'throw'
  /** Frame on which the hit is applied (animation event). */
  hitFrame: number
  /** Area effect for thrown weapons. */
  area?: { radius: number; duration: number; type: 'fire' | 'salt' | 'flare' | 'decoy' | 'noise' }
  /** Extra resource cost per use (e.g. soul lantern burns fragments). */
  fuel?: { item: string; perUse: number }
  sound: 'swing' | 'gunshot' | 'shotgun' | 'nail' | 'throw' | 'lantern' | 'founder'
}

export const WEAPONS: Record<string, WeaponDef> = {
  fists: { id: 'fists', kind: 'melee', damage: 6, damageType: 'blunt', range: 20, arc: 1.3, cooldown: 0.34, staminaCost: 6, noise: 40, knockback: 40, anim: 'attack', hitFrame: 2, sound: 'swing' },
  pipe: { id: 'pipe', kind: 'melee', damage: 16, heavyDamage: 32, damageType: 'blunt', range: 28, arc: 1.6, cooldown: 0.44, staminaCost: 9, durability: 90, noise: 90, knockback: 90, anim: 'attack', hitFrame: 2, sound: 'swing' },
  axe: { id: 'axe', kind: 'melee', damage: 30, heavyDamage: 62, damageType: 'edge', range: 30, arc: 1.4, cooldown: 0.78, staminaCost: 18, durability: 120, noise: 80, knockback: 140, anim: 'heavy', hitFrame: 4, sound: 'swing' },
  cleaver: { id: 'cleaver', kind: 'melee', damage: 13, heavyDamage: 24, damageType: 'edge', range: 22, arc: 1.5, cooldown: 0.27, staminaCost: 6, durability: 70, noise: 50, knockback: 40, anim: 'attack', hitFrame: 2, sound: 'swing' },
  club: { id: 'club', kind: 'melee', damage: 20, heavyDamage: 40, damageType: 'blunt', range: 28, arc: 1.6, cooldown: 0.5, staminaCost: 10, durability: 140, noise: 90, knockback: 110, anim: 'attack', hitFrame: 2, sound: 'swing' },
  ritual: { id: 'ritual', kind: 'melee', damage: 18, heavyDamage: 34, damageType: 'spectral', range: 24, arc: 1.7, cooldown: 0.33, staminaCost: 7, durability: 200, noise: 30, knockback: 60, anim: 'attack', hitFrame: 2, sound: 'swing' },
  rifle: { id: 'rifle', kind: 'ranged', damage: 70, damageType: 'ballistic', range: 460, cooldown: 1.1, staminaCost: 0, ammo: 'ammo_rifle', magazine: 5, reloadTime: 2.4, projectileSpeed: 1200, spread: 0.015, noise: 380, knockback: 160, anim: 'shoot', hitFrame: 0, sound: 'gunshot' },
  machete: { id: 'machete', kind: 'melee', damage: 22, heavyDamage: 44, damageType: 'edge', range: 28, arc: 1.8, cooldown: 0.35, staminaCost: 8, durability: 180, noise: 50, knockback: 70, anim: 'attack', hitFrame: 2, sound: 'swing' },
  spear: { id: 'spear', kind: 'melee', damage: 19, heavyDamage: 36, damageType: 'edge', range: 40, arc: 0.8, cooldown: 0.5, staminaCost: 9, durability: 120, noise: 40, knockback: 120, anim: 'attack', hitFrame: 2, sound: 'swing' },
  pistol: { id: 'pistol', kind: 'ranged', damage: 26, damageType: 'ballistic', range: 300, cooldown: 0.28, staminaCost: 0, ammo: 'ammo_pistol', magazine: 8, reloadTime: 1.3, projectileSpeed: 900, spread: 0.05, noise: 320, knockback: 90, anim: 'shoot', hitFrame: 0, sound: 'gunshot' },
  revolver: { id: 'revolver', kind: 'ranged', damage: 34, damageType: 'ballistic', range: 340, cooldown: 0.42, staminaCost: 0, ammo: 'ammo_revolver', magazine: 6, reloadTime: 1.9, projectileSpeed: 900, spread: 0.06, noise: 420, knockback: 120, anim: 'shoot', hitFrame: 0, sound: 'gunshot' },
  shotgun: { id: 'shotgun', kind: 'ranged', damage: 13, damageType: 'ballistic', range: 170, cooldown: 0.75, staminaCost: 0, ammo: 'ammo_shell', magazine: 2, reloadTime: 2.2, projectileSpeed: 700, spread: 0.32, pellets: 7, noise: 520, knockback: 70, anim: 'shoot', hitFrame: 0, sound: 'shotgun' },
  nailgun: { id: 'nailgun', kind: 'ranged', damage: 11, damageType: 'ballistic', range: 210, cooldown: 0.16, staminaCost: 0, ammo: 'ammo_nail', magazine: 20, reloadTime: 1.5, projectileSpeed: 620, spread: 0.12, noise: 160, knockback: 20, anim: 'shoot', hitFrame: 0, sound: 'nail' },
  molotov: { id: 'molotov', kind: 'thrown', damage: 10, damageType: 'fire', range: 150, cooldown: 0.9, staminaCost: 6, noise: 200, knockback: 0, anim: 'throw', hitFrame: 2, projectileSpeed: 260, area: { radius: 34, duration: 6, type: 'fire' }, sound: 'throw' },
  saltbomb: { id: 'saltbomb', kind: 'thrown', damage: 30, damageType: 'salt', range: 140, cooldown: 0.9, staminaCost: 6, noise: 120, knockback: 120, anim: 'throw', hitFrame: 2, projectileSpeed: 260, area: { radius: 46, duration: 1.2, type: 'salt' }, sound: 'throw' },
  // Supporter weapon: machete-class damage (not stronger), better durability, fells trees like an axe.
  hatchet: { id: 'hatchet', kind: 'melee', damage: 21, heavyDamage: 42, damageType: 'edge', range: 28, arc: 1.6, cooldown: 0.36, staminaCost: 8, durability: 260, noise: 55, knockback: 80, anim: 'attack', hitFrame: 2, sound: 'founder' },
  rock: { id: 'rock', kind: 'thrown', damage: 7, damageType: 'blunt', range: 180, cooldown: 0.45, staminaCost: 3, noise: 40, knockback: 30, anim: 'throw', hitFrame: 2, projectileSpeed: 300, area: { radius: 10, duration: 0.3, type: 'noise' }, sound: 'throw' },
  flare: { id: 'flare', kind: 'thrown', damage: 0, damageType: 'fire', range: 170, cooldown: 0.7, staminaCost: 3, noise: 60, knockback: 0, anim: 'throw', hitFrame: 2, projectileSpeed: 240, area: { radius: 80, duration: 22, type: 'flare' }, sound: 'throw' },
  decoy: { id: 'decoy', kind: 'thrown', damage: 0, damageType: 'blunt', range: 170, cooldown: 0.7, staminaCost: 3, noise: 40, knockback: 0, anim: 'throw', hitFrame: 2, projectileSpeed: 240, area: { radius: 12, duration: 9, type: 'decoy' }, sound: 'throw' },
  lantern: { id: 'lantern', kind: 'ranged', damage: 26, damageType: 'spectral', range: 120, cooldown: 0.5, staminaCost: 0, projectileSpeed: 300, spread: 0.2, pellets: 3, noise: 20, knockback: 30, anim: 'shoot', hitFrame: 0, fuel: { item: 'soul_fragment', perUse: 1 }, sound: 'lantern' },
}
