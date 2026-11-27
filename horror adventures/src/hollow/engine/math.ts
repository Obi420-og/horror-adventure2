/** Height (world px) of the aim line above the ground: guns are held at chest height. */
export const AIM_H = 7

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(bx - ax, by - ay)
export const dist2 = (ax: number, ay: number, bx: number, by: number) => (bx - ax) ** 2 + (by - ay) ** 2

export function angleDiff(a: number, b: number): number {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return d
}

/** 0 = down, 1 = side, 2 = up. `flip` is true when facing left. */
export function facingToDir(angle: number): { dir: 0 | 1 | 2; flip: boolean } {
  const a = Math.atan2(Math.sin(angle), Math.cos(angle))
  if (a > Math.PI * 0.25 && a < Math.PI * 0.75) return { dir: 0, flip: false }
  if (a < -Math.PI * 0.25 && a > -Math.PI * 0.75) return { dir: 2, flip: false }
  return { dir: 1, flip: Math.abs(a) > Math.PI / 2 }
}

/** Small deterministic RNG (mulberry32) so worlds and loot can be reproduced from a seed. */
export class Rng {
  private s: number
  constructor(seed: number) {
    this.s = seed >>> 0 || 1
  }
  next(): number {
    let t = (this.s += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  range(lo: number, hi: number): number {
    return lo + this.next() * (hi - lo)
  }
  int(lo: number, hi: number): number {
    return Math.floor(this.range(lo, hi + 1))
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)]
  }
  chance(p: number): boolean {
    return this.next() < p
  }
  get state(): number {
    return this.s
  }
}
