// Sprite sheet registry and drawing.
//
// A sheet is an image laid out according to an AnimationSet (see engine/animation).
// Sheets are generated procedurally at startup, but any sheet can be replaced by a
// hand-drawn PNG with `registerSheetUrl` using the same layout — no gameplay code changes.

import { rowLayout, type AnimationSet } from '../engine/animation'

export interface SpriteSheet {
  id: string
  image: CanvasImageSource
  frameW: number
  frameH: number
  originX: number
  originY: number
  rows: Record<string, number>
  directional: Record<string, boolean>
  /** Source pixels per world unit. Hi-res art uses >1. */
  scale: number
}

const sheets = new Map<string, SpriteSheet>()

export function registerSheet(id: string, image: CanvasImageSource, frame: { w: number; h: number; originX: number; originY: number }, set: AnimationSet, scale = 1) {
  const directional: Record<string, boolean> = {}
  for (const [k, d] of Object.entries(set.animations)) directional[k] = d.directional
  sheets.set(id, { id, image, frameW: frame.w, frameH: frame.h, originX: frame.originX, originY: frame.originY, rows: rowLayout(set), directional, scale })
}

/** Replace a generated sheet with artwork. The PNG must follow the AnimationSet layout. */
export function registerSheetUrl(id: string, url: string, frame: { w: number; h: number; originX: number; originY: number }, set: AnimationSet, scale = 1): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      registerSheet(id, img, frame, set, scale)
      resolve()
    }
    img.onerror = () => reject(new Error(`Could not load sprite sheet ${url}`))
    img.src = url
  })
}

export function getSheet(id: string): SpriteSheet | undefined {
  return sheets.get(id)
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  sheetId: string,
  anim: string,
  frame: number,
  dir: 0 | 1 | 2,
  flip: boolean,
  x: number,
  y: number,
) {
  const s = sheets.get(sheetId)
  if (!s) return
  const base = s.rows[anim]
  if (base === undefined) return
  const row = base + (s.directional[anim] ? dir : 0)
  const sx = frame * s.frameW
  const sy = row * s.frameH
  const k = s.scale
  const dw = s.frameW / k
  const dh = s.frameH / k
  const dx = x - s.originX / k
  const dy = y - s.originY / k
  if (flip) {
    ctx.save()
    ctx.translate(x * 2, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(s.image, sx, sy, s.frameW, s.frameH, dx, dy, dw, dh)
    ctx.restore()
  } else {
    ctx.drawImage(s.image, sx, sy, s.frameW, s.frameH, dx, dy, dw, dh)
  }
}

/** Simple named static images (tiles, props, icons). */
const images = new Map<string, HTMLCanvasElement>()
const imageScale = new Map<string, number>()
export function setImage(id: string, c: HTMLCanvasElement, scale = 1) {
  images.set(id, c)
  imageScale.set(id, scale)
}
export function getImage(id: string): HTMLCanvasElement | undefined {
  return images.get(id)
}
export function getImageScale(id: string): number {
  return imageScale.get(id) ?? 1
}
/** World-space size of a static image. */
export function imageSize(id: string): { w: number; h: number } {
  const img = images.get(id)
  const k = imageScale.get(id) ?? 1
  return img ? { w: img.width / k, h: img.height / k } : { w: 0, h: 0 }
}
/** Draw a static image anchored at (ax, ay) of its box — by default bottom-centre on the point. */
export function drawProp(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, ax = 0.5, ay = 1, flip = false): boolean {
  const img = images.get(id)
  if (!img) return false
  const k = imageScale.get(id) ?? 1
  const w = img.width / k
  const h = img.height / k
  if (flip) {
    ctx.save()
    ctx.translate(x * 2, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(img, x - w * ax, y - h * ay, w, h)
    ctx.restore()
  } else ctx.drawImage(img, x - w * ax, y - h * ay, w, h)
  return true
}
