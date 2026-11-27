import { ITEMS, itemDef } from '../content/items'
import { WEAPONS } from '../content/weapons'
import { INV_SIZE, type Player, type Stack } from './types'

export const CARRY_LIMIT = 40

export function makeStack(item: string, count = 1): Stack {
  const def = itemDef(item)
  const stack: Stack = { item, count }
  if (def.weapon) {
    const w = WEAPONS[def.weapon]
    if (w.durability) stack.durability = w.durability
    if (w.magazine) stack.loaded = 0
  }
  return stack
}

export function countItem(inv: (Stack | null)[], item: string): number {
  let n = 0
  for (const s of inv) if (s && s.item === item) n += s.count
  return n
}

export function hasItems(inv: (Stack | null)[], cost: Record<string, number>): boolean {
  return Object.entries(cost).every(([item, n]) => countItem(inv, item) >= n)
}

export function removeItem(inv: (Stack | null)[], item: string, n: number): boolean {
  if (countItem(inv, item) < n) return false
  // Take from the back so hotbar stacks are spent last.
  for (let i = inv.length - 1; i >= 0 && n > 0; i--) {
    const s = inv[i]
    if (!s || s.item !== item) continue
    const take = Math.min(n, s.count)
    s.count -= take
    n -= take
    if (s.count <= 0) inv[i] = null
  }
  return true
}

export function removeItems(inv: (Stack | null)[], cost: Record<string, number>): boolean {
  if (!hasItems(inv, cost)) return false
  for (const [item, n] of Object.entries(cost)) removeItem(inv, item, n)
  return true
}

/** Add a stack; returns what did not fit (count 0 if all fit). */
export function addStack(inv: (Stack | null)[], stack: Stack): number {
  const def = ITEMS[stack.item]
  if (!def) return 0
  let left = stack.count
  if (def.stack > 1) {
    for (const s of inv) {
      if (s && s.item === stack.item && s.count < def.stack) {
        const put = Math.min(def.stack - s.count, left)
        s.count += put
        left -= put
        if (left <= 0) return 0
      }
    }
  }
  for (let i = 0; i < inv.length && left > 0; i++) {
    if (!inv[i]) {
      const put = Math.min(def.stack, left)
      inv[i] = { ...stack, count: put }
      left -= put
    }
  }
  return left
}

export function addItem(inv: (Stack | null)[], item: string, n = 1): number {
  const def = ITEMS[item]
  if (!def) return n
  if (def.stack === 1) {
    let left = n
    for (let k = 0; k < n; k++) if (addStack(inv, makeStack(item, 1)) === 0) left--
    return left
  }
  return addStack(inv, { item, count: n })
}

export function carriedWeight(inv: (Stack | null)[]): number {
  let w = 0
  for (const s of inv) if (s) w += (ITEMS[s.item]?.weight ?? 0) * s.count
  return w
}

/** Move or merge between two slots of (possibly different) inventories. */
export function moveSlot(from: (Stack | null)[], fi: number, to: (Stack | null)[], ti: number) {
  const a = from[fi]
  if (!a) return
  const b = to[ti]
  if (from === to && fi === ti) return
  if (b && b.item === a.item) {
    const def = ITEMS[a.item]
    if (def && def.stack > 1) {
      const put = Math.min(def.stack - b.count, a.count)
      b.count += put
      a.count -= put
      if (a.count <= 0) from[fi] = null
      return
    }
  }
  from[fi] = b
  to[ti] = a
}

export function emptyInventory(size = INV_SIZE): (Stack | null)[] {
  return Array.from({ length: size }, () => null)
}

export function selectedStack(p: Player): Stack | null {
  return p.inv[p.selected] ?? null
}

export function selectedWeaponId(p: Player): string {
  const s = selectedStack(p)
  if (!s) return 'fists'
  const def = ITEMS[s.item]
  return def?.weapon ?? 'fists'
}
