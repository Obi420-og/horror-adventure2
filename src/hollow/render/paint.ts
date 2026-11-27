// Shared drawing helpers for the illustrated, hi-res procedural art.

export type Ctx = CanvasRenderingContext2D

export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingEnabled = true
  return [c, ctx]
}

export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16)
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * f)))
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * f)))
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * f)))
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`
}

export function mix(a: string, b: string, t: number): string {
  const na = parseInt(a.slice(1), 16)
  const nb = parseInt(b.slice(1), 16)
  const ch = (s: number) => Math.round(((na >> s) & 255) * (1 - t) + ((nb >> s) & 255) * t)
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`
}

export function ell(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, color: string | CanvasGradient, rot = 0) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2)
  ctx.fill()
}

export function rect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string | CanvasGradient) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

export function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, color: string | CanvasGradient) {
  ctx.fillStyle = color
  ctx.beginPath()
  const rad = Math.min(r, w / 2, h / 2)
  ctx.moveTo(x + rad, y)
  ctx.arcTo(x + w, y, x + w, y + h, rad)
  ctx.arcTo(x + w, y + h, x, y + h, rad)
  ctx.arcTo(x, y + h, x, y, rad)
  ctx.arcTo(x, y, x + w, y, rad)
  ctx.closePath()
  ctx.fill()
}

export function poly(ctx: Ctx, pts: number[], color: string | CanvasGradient) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
  ctx.closePath()
  ctx.fill()
}

/** A rounded limb segment. */
export function limb(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, w: number, color: string) {
  ctx.strokeStyle = color
  ctx.lineWidth = w
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}

/** A two-segment limb with shading: dark underlay then a lighter core offset toward the light. */
export function limb2(ctx: Ctx, a: [number, number], b: [number, number], c: [number, number], w: number, color: string) {
  const dark = shade(color, 0.62)
  limb(ctx, a[0], a[1], b[0], b[1], w, dark)
  limb(ctx, b[0], b[1], c[0], c[1], w * 0.92, dark)
  limb(ctx, a[0] - 0.5, a[1], b[0] - 0.5, b[1], w * 0.62, color)
  limb(ctx, b[0] - 0.5, b[1], c[0] - 0.5, c[1], w * 0.56, color)
}

export function line(ctx: Ctx, pts: number[], w: number, color: string) {
  ctx.strokeStyle = color
  ctx.lineWidth = w
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
  ctx.stroke()
}

/** Vertical gradient helper. */
export function vgrad(ctx: Ctx, y0: number, y1: number, top: string, bottom: string): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  g.addColorStop(0, top)
  g.addColorStop(1, bottom)
  return g
}

/** Horizontal gradient — light from the left, shadow on the right. */
export function hgrad(ctx: Ctx, x0: number, x1: number, color: string, light = 1.18, dark = 0.6): CanvasGradient {
  const g = ctx.createLinearGradient(x0, 0, x1, 0)
  g.addColorStop(0, shade(color, light))
  g.addColorStop(0.45, color)
  g.addColorStop(1, shade(color, dark))
  return g
}

export function rgrad(ctx: Ctx, cx: number, cy: number, r: number, inner: string, outer: string): CanvasGradient {
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r)
  g.addColorStop(0, inner)
  g.addColorStop(1, outer)
  return g
}

/** Sprinkle dark speckles (grime, blood) inside a box. */
export function speckle(ctx: Ctx, x: number, y: number, w: number, h: number, n: number, color: string, seed = 1, size = 1) {
  let s = seed * 9301 + 49297
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  ctx.fillStyle = color
  for (let i = 0; i < n; i++) ctx.fillRect(x + r() * w, y + r() * h, size, size)
}

/** One-pixel dark outline around everything opaque: strong, readable silhouettes. */
export function outline(ctx: Ctx, x: number, y: number, w: number, h: number, color = [10, 8, 8], alpha = 225) {
  const img = ctx.getImageData(x, y, w, h)
  const d = img.data
  const src = new Uint8ClampedArray(d)
  const a = (px: number, py: number) => (px < 0 || py < 0 || px >= w || py >= h ? 0 : src[(py * w + px) * 4 + 3])
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const i = (py * w + px) * 4
      if (src[i + 3] > 60) continue
      if (a(px - 1, py) > 130 || a(px + 1, py) > 130 || a(px, py - 1) > 130 || a(px, py + 1) > 130) {
        d[i] = color[0]
        d[i + 1] = color[1]
        d[i + 2] = color[2]
        d[i + 3] = alpha
      }
    }
  ctx.putImageData(img, x, y)
}
