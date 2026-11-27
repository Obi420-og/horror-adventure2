// Global tuning knobs. One place to make the nightmare gentler or crueller.

export const DIFFICULTY = {
  /** Multiplier on all damage the player takes. */
  damageTaken: 0.6,
  /** Multiplier on all passive Sanity drain (darkness, auras, night). */
  sanityDrain: 0.65,
  /** Night waves: spawns = base + growth × day. */
  waveBase: 3,
  waveGrowth: 2,
  /** Hunger lost per second (100 → 0 in about 16 minutes). */
  hungerPerSecond: 0.105,
  /** Chance that a heavy hit (12+ damage) opens a bleeding wound. */
  bleedChance: 0.3,
  /** Health lost per second while bleeding. */
  bleedPerSecond: 1.2,
  /** Seconds a downed player has before dying. */
  downedTime: 25,
}
