// Procedural pixel-art generation. Produces animated, outlined sprite sheets
// for the player (layered from the customisation options), every enemy,
// and static images for tiles, structures and props. All of it is placeholder
// art built to the same layouts final artwork would use.

import { T } from '../engine/grid'
import { Rng } from '../engine/math'
import { setImage } from './sprites'
import { buildEnemySheets } from './art-enemies'
import { buildPropsHD } from './art-props'
export { buildPlayerSheet } from './art-characters'

type Ctx = CanvasRenderingContext2D

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  return [c, ctx]
}

function R(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
}

export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16)
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * f)))
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * f)))
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * f)))
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`
}

/** One-pixel dark outline around everything opaque in a frame. Strong silhouettes. */
function outline(ctx: Ctx, x: number, y: number, w: number, h: number, color = [12, 10, 9]) {
  const img = ctx.getImageData(x, y, w, h)
  const d = img.data
  const src = new Uint8ClampedArray(d)
  const a = (px: number, py: number) => (px < 0 || py < 0 || px >= w || py >= h ? 0 : src[(py * w + px) * 4 + 3])
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const i = (py * w + px) * 4
      if (src[i + 3] > 0) continue
      if (a(px - 1, py) > 100 || a(px + 1, py) > 100 || a(px, py - 1) > 100 || a(px, py + 1) > 100) {
        d[i] = color[0]
        d[i + 1] = color[1]
        d[i + 2] = color[2]
        d[i + 3] = 235
      }
    }
  ctx.putImageData(img, x, y)
}

export const TILE_VARIANTS = 4

export function buildTiles() {
  const rng = new Rng(1927)
  const noisy = (ctx: Ctx, base: string, spread: number, density: number) => {
    R(ctx, 0, 0, 16, 16, base)
    for (let i = 0; i < 256 * density; i++) {
      const f = 1 + (rng.next() - 0.5) * spread
      R(ctx, rng.int(0, 15), rng.int(0, 15), 1, 1, shade(base, f))
    }
  }
  const make = (t: number, painter: (ctx: Ctx, v: number) => void) => {
    for (let v = 0; v < TILE_VARIANTS; v++) {
      const [c, ctx] = canvas(16, 16)
      painter(ctx, v)
      setImage(`tile_${t}_${v}`, c)
    }
  }
  make(T.ROCK, (ctx) => noisy(ctx, '#15130f', 0.5, 0.5))
  make(T.FWALL, (ctx, v) => {
    noisy(ctx, '#4c5249', 0.18, 0.4)
    R(ctx, 0, 0, 16, 2, '#5e6559')
    R(ctx, 0, 11, 16, 5, '#2c302a')
    R(ctx, 0, 11, 16, 1, '#1e211c')
    if (v === 1) R(ctx, 4, 3, 1, 8, '#3a2a1e') // rust streak
    if (v === 2) R(ctx, 9, 5, 3, 2, '#2a1a12')
  })
  make(T.FFLOOR, (ctx, v) => {
    noisy(ctx, '#6c6b5e', 0.12, 0.35)
    R(ctx, 0, 0, 16, 1, '#57564b')
    R(ctx, 0, 0, 1, 16, '#57564b')
    R(ctx, 8, 0, 1, 16, '#5d5c51')
    R(ctx, 0, 8, 16, 1, '#5d5c51')
    if (v === 3) {
      R(ctx, 3, 4, 4, 3, '#4e3a2a')
      R(ctx, 5, 6, 2, 2, '#3f2c20')
    }
  })
  make(T.DIRT, (ctx) => noisy(ctx, '#4a3f31', 0.25, 0.6))
  make(T.GRASS, (ctx, v) => {
    noisy(ctx, '#3f4630', 0.22, 0.5)
    for (let i = 0; i < 6; i++) R(ctx, rng.int(0, 15), rng.int(0, 13), 1, 2, v % 2 ? '#525a3c' : '#333a26')
  })
  make(T.BRICK, (ctx, v) => {
    R(ctx, 0, 0, 16, 16, '#5c3a2c')
    for (let row = 0; row < 4; row++) {
      R(ctx, 0, row * 4 + 3, 16, 1, '#2e1d16')
      const off = row % 2 ? 4 : 0
      for (let x = off; x < 16; x += 8) R(ctx, x, row * 4, 1, 3, '#2e1d16')
    }
    R(ctx, 0, 0, 16, 1, '#7a5040')
    R(ctx, 0, 12, 16, 4, '#3a241b')
    if (v === 1) R(ctx, 6, 5, 3, 3, '#2a3a26')
  })
  make(T.WOOD, (ctx, v) => {
    R(ctx, 0, 0, 16, 16, '#5a4330')
    for (let x = 0; x < 16; x += 4) R(ctx, x, 0, 1, 16, '#3e2e20')
    R(ctx, v * 4 + 1, (v * 5) % 16, 2, 1, '#3e2e20')
    for (let i = 0; i < 20; i++) R(ctx, rng.int(0, 15), rng.int(0, 15), 1, 1, '#66503a')
  })
  make(T.ROAD, (ctx) => {
    noisy(ctx, '#504c45', 0.2, 0.4)
    for (let y = 0; y < 16; y += 5) for (let x = (y % 2) * 3; x < 16; x += 6) R(ctx, x, y, 5, 1, '#3b3833')
  })
  make(T.WATER, (ctx, v) => {
    noisy(ctx, '#1d2a26', 0.15, 0.3)
    R(ctx, (v * 4) % 12, 5, 4, 1, '#36493f')
    R(ctx, (v * 7 + 3) % 12, 11, 3, 1, '#2e3f37')
  })
  make(T.TREE, (ctx) => {
    noisy(ctx, '#2b2e22', 0.25, 0.5)
    R(ctx, 6, 6, 4, 10, '#2a1f17')
    R(ctx, 6, 6, 1, 10, '#3a2c20')
  })
  make(T.STAIRS, (ctx) => {
    R(ctx, 0, 0, 16, 16, '#3a3833')
    for (let y = 0; y < 16; y += 3) {
      R(ctx, 0, y, 16, 1, '#5c5a52')
      R(ctx, 0, y + 2, 16, 1, '#1e1d1a')
    }
  })
  make(T.STONE, (ctx, v) => {
    noisy(ctx, '#5a5852', 0.15, 0.3)
    R(ctx, 0, 7, 16, 1, '#3e3d38')
    R(ctx, v % 2 ? 5 : 10, 0, 1, 7, '#3e3d38')
    R(ctx, v % 2 ? 11 : 4, 8, 1, 8, '#3e3d38')
  })
  make(T.FENCE, (ctx) => {
    noisy(ctx, '#3f4630', 0.2, 0.4)
    R(ctx, 0, 7, 16, 2, '#4a3a28')
    R(ctx, 2, 3, 2, 10, '#3a2c20')
    R(ctx, 11, 3, 2, 10, '#3a2c20')
  })
  make(T.RUBBLE, (ctx) => {
    noisy(ctx, '#4a4842', 0.3, 0.6)
    for (let i = 0; i < 5; i++) R(ctx, rng.int(0, 13), rng.int(0, 13), 3, 2, '#36342f')
  })
  make(T.CARPET, (ctx, v) => {
    noisy(ctx, '#4a2626', 0.15, 0.3)
    R(ctx, 0, 0, 16, 1, '#6a4a2a')
    R(ctx, 0, 15, 16, 1, '#6a4a2a')
    if (v % 2) R(ctx, 6, 6, 4, 4, '#5a3030')
  })
  make(T.GRAVE, (ctx) => {
    noisy(ctx, '#3f4630', 0.2, 0.4)
    R(ctx, 4, 2, 8, 11, '#77756d')
    R(ctx, 5, 1, 6, 1, '#77756d')
    R(ctx, 4, 12, 8, 1, '#4f4d47')
    R(ctx, 11, 2, 1, 10, '#5a5852')
    R(ctx, 7, 4, 2, 5, '#55534c')
    R(ctx, 6, 5, 4, 1, '#55534c')
  })

  make(T.SNOW, (ctx, v) => {
    noisy(ctx, '#c8ccd0', 0.08, 0.5)
    if (v === 1) R(ctx, 4, 6, 5, 1, '#aab0b6')
    if (v === 2) R(ctx, 9, 11, 3, 1, '#e4e8ec')
  })
  make(T.MUD, (ctx, v) => {
    noisy(ctx, '#3a3226', 0.25, 0.6)
    R(ctx, (v * 5) % 12, 6, 4, 2, '#2a2a22')
    R(ctx, (v * 3 + 7) % 12, 11, 3, 1, '#4a5246')
  })

  // Tree canopy drawn over entities for depth.
  for (let v = 0; v < 3; v++) {
    const [c, ctx] = canvas(28, 28)
    const cols = ['#20241a', '#2a2f20', '#1a1d15']
    for (let i = 0; i < 70; i++) {
      const a = rng.range(0, Math.PI * 2)
      const r = rng.range(0, 11)
      R(ctx, 14 + Math.cos(a) * r - 2, 12 + Math.sin(a) * r * 0.8 - 2, 4, 4, cols[i % 3])
    }
    // Dead branches poking out.
    for (let i = 0; i < 4; i++) R(ctx, rng.int(2, 24), rng.int(2, 20), 1, 3, '#3a2c20')
    outline(ctx, 0, 0, 28, 28, [8, 9, 6])
    setImage(`canopy_${v}`, c)
  }
}

let built = false
/** Generate all shared art once. Player sheets are rebuilt when appearance changes. */
export function buildAllArt() {
  if (built) return
  built = true
  buildTiles()
  buildEnemySheets()
  buildPropsHD()
}
