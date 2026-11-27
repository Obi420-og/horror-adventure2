// Set dressing: furniture, wreckage, bodies, lamps, graves and effigies (decor),
// plus floor marks painted into the ground — blood, drag trails, handprints,
// writing, occult circles, scorch marks (decals). Purely visual, but placed with
// intent: every trail leads somewhere.

import { T, TILE, Zone } from '../engine/grid'
import type { Rng } from '../engine/math'
import type { World } from './types'

export function decorate(w: World, rng: Rng) {
  const g = w.grid
  const decor = (tx: number, ty: number, kind: string, jitter = 3) => {
    w.decor.push({ x: tx * TILE + 8 + rng.range(-jitter, jitter), y: ty * TILE + 8 + rng.range(-jitter, jitter), kind, flip: rng.chance(0.5) })
  }
  const decal = (x: number, y: number, kind: string, scale = 1, text?: string) => {
    w.decals.push({ x, y, kind, rot: rng.range(0, Math.PI * 2), scale, text })
  }
  const at = (tx: number, ty: number) => ({ x: tx * TILE + 8, y: ty * TILE + 8 })
  const trail = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6)
    for (let i = 0; i <= n; i++) {
      const k = i / n
      decal(x0 + (x1 - x0) * k + rng.range(-2, 2), y0 + (y1 - y0) * k + rng.range(-2, 2), 'drag', rng.range(0.7, 1.1))
    }
  }
  const floor = (tx: number, ty: number) => {
    const t = g.get(tx, ty)
    return t === T.FFLOOR || t === T.WOOD || t === T.CARPET || t === T.STONE
  }

  // ——— The facility ———
  decor(10, 93, 'gurney', 1)
  decor(14, 94, 'gurney', 1)
  decal(at(11, 93).x, at(11, 93).y, 'pool', 1.6)
  decal(at(12, 95).x, at(12, 95).y, 'drain', 1)
  trail(at(12, 92).x, at(12, 92).y, at(12, 86).x, at(12, 86).y)
  decal(at(11, 89).x, at(11, 89).y - 6, 'handprint', 1)
  decal(at(14, 89).x, at(14, 89).y - 6, 'handprint', 1)
  decal(at(22, 92).x, at(22, 92).y, 'writing', 1, 'IT REMEMBERS')
  decor(20, 91, 'wheelchair')
  decor(27, 95, 'filecab', 1)
  decor(26, 89, 'body', 2)
  decal(at(26, 89).x, at(26, 89).y + 2, 'pool', 1.4)
  for (let i = 0; i < 4; i++) decor(39 + i * 2, 89, 'filecab', 0)
  for (let i = 0; i < 9; i++) decal(at(rng.int(38, 47), rng.int(90, 97)).x, at(38, 90).y + rng.range(0, 110), 'papers', rng.range(0.8, 1.3))
  decal(at(43, 93).x, at(43, 93).y, 'glass', 1.2)
  decor(14, 72, 'wheelchair')
  decal(at(18, 70).x, at(18, 70).y, 'pool', 1.2)
  decal(at(31, 72).x, at(31, 72).y, 'writing', 1, "DON'T RUN")
  trail(at(36, 76).x, at(36, 76).y, at(28, 70).x, at(28, 70).y)
  decor(35, 75, 'gurney', 2)
  decor(39, 70, 'body', 2)
  decal(at(39, 70).x, at(39, 70).y + 3, 'pool', 1.6)
  for (let i = 0; i < 3; i++) decor(10 + i * 3, 61, 'barrel', 1)
  decor(17, 54, 'pipes', 0)
  decal(at(13, 59).x, at(13, 59).y, 'oil', 1.6)
  decal(at(25, 64).x, at(25, 64).y, 'symbol', 1.4)
  // Hanging lamps along the halls (they light when the power returns, and flicker).
  for (const [lx, ly] of [[12, 85], [20, 85], [30, 85], [40, 85], [25, 78], [25, 70], [25, 62], [25, 55], [12, 92], [23, 92], [42, 93], [17, 71], [36, 70], [14, 57]] as [number, number][]) decor(lx, ly, 'lamp', 0)
  for (let i = 0; i < 18; i++) {
    const tx = rng.int(9, 47)
    const ty = rng.int(53, 97)
    if (g.get(tx, ty) === T.FFLOOR) decal(at(tx, ty).x, at(tx, ty).y, rng.pick(['puddle', 'papers', 'crack', 'smear']), rng.range(0.7, 1.3))
  }

  // ——— Pumphouse & expedition camp ———
  decor(28, 44, 'pipes', 0)
  decal(at(25, 44).x, at(25, 44).y, 'oil', 1.2)
  for (let y = 64; y <= 68; y++) for (let x = 95; x <= 101; x++) if (g.get(x, y) === T.TREE) g.set(x, y, T.DIRT)
  decor(97, 65, 'truck', 0)
  decor(100, 67, 'tent', 0)
  decor(95, 67, 'crate_stack', 1)
  decal(at(99, 66).x, at(99, 66).y, 'scorch', 1.4)
  w.markers.camp = at(97, 66)

  // ——— Ashen Vale streets ———
  for (let x = 34; x <= 118; x += 9) {
    decor(x, 42, 'lamppost', 0)
    if (x % 2 === 0) decor(x + 3, 26, 'lamppost', 0)
  }
  decor(66, 44, 'car', 0)
  decor(104, 25, 'cart', 0)
  decor(86, 44, 'cart', 0)
  decor(79, 46, 'sign', 0)
  decor(61, 23, 'well', 0)
  for (let i = 0; i < 26; i++) {
    const tx = rng.int(40, 118)
    const ty = rng.int(6, 46)
    const t = g.get(tx, ty)
    if ((t === T.GRASS || t === T.DIRT) && g.zone(tx, ty) === Zone.SURFACE) decor(tx, ty, rng.pick(['barrel', 'crate_stack', 'laundry', 'debris', 'debris', 'bush']))
  }
  trail(at(70, 44).x, at(70, 44).y, at(73, 40).x, at(73, 40).y)
  decal(at(70, 44).x, at(70, 44).y, 'pool', 1.3)
  decal(at(90, 24).x, at(90, 24).y, 'writing', 1, 'COUNT THEM')

  // House interiors: furniture, toppled and otherwise.
  for (let ty = 6; ty < 42; ty++)
    for (let tx = 44; tx < 119; tx++) {
      if (g.zone(tx, ty) !== Zone.INTERIOR || !floor(tx, ty)) continue
      if (w.containers.some((c) => Math.abs(c.x - (tx * TILE + 8)) < 10 && Math.abs(c.y - (ty * TILE + 8)) < 10)) continue
      const wallAbove = g.get(tx, ty - 1) === T.BRICK
      const r = rng.next()
      if (wallAbove && r < 0.18) decor(tx, ty, rng.pick(['shelf', 'fireplace', 'clock', 'shelf']), 0)
      else if (r < 0.06) decor(tx, ty, rng.pick(['table', 'chair', 'chair_down', 'bedframe']), 1)
      else if (r < 0.1) decal(tx * TILE + 8, ty * TILE + 8, rng.pick(['rug', 'smear', 'papers']), rng.range(0.9, 1.4))
    }

  // ——— Graveyard and chapel ———
  for (let i = 0; i < 6; i++) decor(rng.int(84, 96), rng.int(18, 22), rng.pick(['cross', 'candles']))
  decor(88, 7, 'pew', 0)
  decor(92, 7, 'pew', 0)
  decor(88, 10, 'pew', 0)
  decor(92, 10, 'pew', 0)
  decor(90, 6, 'candles', 0)
  decal(at(90, 12).x, at(90, 12).y, 'circle', 2.2)
  decal(at(90, 9).x, at(90, 9).y, 'pool', 2)

  // ——— The Rotwood: effigies and the hanged ———
  for (let i = 0; i < 60; i++) {
    const tx = rng.int(100, 136)
    const ty = rng.int(48, 104)
    const t = g.get(tx, ty)
    if (t === T.DIRT || t === T.GRASS) {
      const near = g.get(tx, ty - 1) === T.TREE
      decor(tx, ty, near && rng.chance(0.25) ? 'hanged' : rng.pick(['effigy', 'stump', 'bones', 'mushrooms', 'rock', 'bush']))
    }
  }
  decor(126, 80, 'candles', 0)
  decor(130, 84, 'effigy', 0)
  decal(at(128, 82).x, at(128, 82).y + 10, 'circle', 1.8)

  // ——— Settlement and wilds ———
  decor(77, 75, 'log', 1)
  decor(83, 76, 'log', 1)
  decor(84, 68, 'crate_stack', 1)
  for (let i = 0; i < 70; i++) {
    const tx = rng.int(30, 112)
    const ty = rng.int(46, 106)
    const t = g.get(tx, ty)
    if ((t === T.GRASS || t === T.DIRT) && g.zone(tx, ty) === Zone.SURFACE) decor(tx, ty, rng.pick(['bush', 'bush', 'rock', 'stump', 'debris', 'bones']))
  }
  for (let i = 0; i < 14; i++) decal(at(rng.int(32, 110), rng.int(46, 104)).x, at(32, 46).y + rng.range(0, 900), rng.pick(['puddle', 'scorch', 'pool']), rng.range(0.8, 1.5))
}
