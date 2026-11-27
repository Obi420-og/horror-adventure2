// Glue between the Canvas2D renderer and the WebGL presentation layer:
// graphics mode preference, the per-map tile texture, and the HD ground atlas.

import { T, TILE } from '../engine/grid'
import { STRUCTURES } from '../content/structures'
import type { World } from '../sim/types'
import { assetUrl } from '../../audio/AudioEngine'

export type GfxMode = 'hd' | 'classic'

export function loadGfxMode(): GfxMode {
  try {
    return localStorage.getItem('hollow.gfx') === 'classic' ? 'classic' : 'hd'
  } catch {
    return 'hd'
  }
}
export function saveGfxMode(m: GfxMode) {
  try {
    localStorage.setItem('hollow.gfx', m)
  } catch {
    /* ignore */
  }
}

/** Tile types painted by the GPU from the HD atlas (index into the atlas). */
export const HD_GROUND: Partial<Record<number, number>> = {
  [T.GRASS]: 0,
  [T.DIRT]: 1,
  [T.GRAVE]: 1,
  [T.MUD]: 2,
  [T.SNOW]: 3,
  [T.FFLOOR]: 4,
  [T.WOOD]: 5,
  [T.ROAD]: 6,
  [T.STONE]: 6,
  [T.WATER]: 7,
}
export const ATLAS_FILES = ['grass', 'dirt', 'mud', 'snow', 'tile', 'wood', 'cobble', 'water']

/** RGBA per tile: R type, G light occluder, B HD ground index + 1, A water. */
export function buildTileData(w: World, out?: Uint8Array): Uint8Array {
  const g = w.grid
  const data = out && out.length === g.w * g.h * 4 ? out : new Uint8Array(g.w * g.h * 4)
  const blocking = new Set<number>()
  for (const s of w.structures) {
    const def = STRUCTURES[s.def]
    if (!def) continue
    if (def.kind === 'wall' || (def.kind === 'door' && !s.open)) blocking.add(g.idx(s.tx, s.ty))
  }
  for (let ty = 0; ty < g.h; ty++)
    for (let tx = 0; tx < g.w; tx++) {
      const i = g.idx(tx, ty)
      const t = g.tiles[i]
      const hd = HD_GROUND[t]
      const o = i * 4
      data[o] = t
      data[o + 1] = g.opaque(tx, ty) || blocking.has(i) ? 255 : 0
      data[o + 2] = hd === undefined ? 0 : hd + 1
      data[o + 3] = t === T.WATER ? 255 : 0
    }
  return data
}

/** Load the eight painterly ground textures and pack them into one 4×2 atlas. */
export function loadAtlas(onReady: (atlas: HTMLCanvasElement) => void) {
  const CELL = 512
  const atlas = document.createElement('canvas')
  atlas.width = CELL * 4
  atlas.height = CELL * 2
  const ctx = atlas.getContext('2d')!
  let left = ATLAS_FILES.length
  let failed = false
  ATLAS_FILES.forEach((name, i) => {
    const img = new Image()
    img.onload = () => {
      ctx.drawImage(img, (i % 4) * CELL, Math.floor(i / 4) * CELL, CELL, CELL)
      if (--left === 0 && !failed) onReady(atlas)
    }
    img.onerror = () => {
      failed = true
      console.warn(`[hollow] missing HD texture ${name}; the HD ground stays off.`)
    }
    img.src = assetUrl(`assets/hd/ground-${name}.jpg`)
  })
}

export const isHdTile = (t: number) => HD_GROUND[t] !== undefined
export { TILE }
