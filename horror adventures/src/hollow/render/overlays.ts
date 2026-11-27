// Screen and world overlays: the crosshair (drawn exactly where shots go),
// hit markers, the throwable arc preview, lingering throwables, felled trees
// and the Ghost Girl.

import { T, TILE } from '../engine/grid'
import { AIM_H, clamp, dist } from '../engine/math'
import { WEAPONS } from '../content/weapons'
import type { Area, GhostGirl, Player, World } from '../sim/types'
import { getImage } from './sprites'
import { TILE_VARIANTS } from './spritegen'

export interface CrosshairState {
  /** Screen position in canvas pixels. */
  x: number
  y: number
  /** 0..1 how loose the aim is. */
  spread: number
  hostile: boolean
  interact: boolean
  melee: boolean
  hit: number
  kill: boolean
}

export function drawCrosshair(ctx: CanvasRenderingContext2D, c: CrosshairState, dpr: number) {
  const s = dpr
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.translate(Math.round(c.x) + 0.5, Math.round(c.y) + 0.5)
  const color = c.hostile ? '#e06a4a' : c.interact ? '#e7d38f' : '#e9e2d3'
  const gap = (c.melee ? 7 : 4 + c.spread * 16) * s
  const len = 6 * s
  ctx.lineWidth = 1.6 * s
  ctx.lineCap = 'round'
  // Dark outline first so it reads on any ground.
  for (const [col, w] of [['rgba(0,0,0,0.75)', 3.4 * s], [color, 1.6 * s]] as const) {
    ctx.strokeStyle = col
    ctx.lineWidth = w
    ctx.beginPath()
    if (c.melee) {
      // An open arc for melee: the swing covers an area, not a point.
      ctx.arc(0, 0, gap, -0.9, 0.9)
      ctx.moveTo(-gap * Math.cos(0.9), gap * Math.sin(0.9))
      ctx.arc(0, 0, gap, Math.PI - 0.9, Math.PI + 0.9)
    } else {
      ctx.moveTo(-gap - len, 0)
      ctx.lineTo(-gap, 0)
      ctx.moveTo(gap, 0)
      ctx.lineTo(gap + len, 0)
      ctx.moveTo(0, -gap - len)
      ctx.lineTo(0, -gap)
      ctx.moveTo(0, gap)
      ctx.lineTo(0, gap + len)
    }
    ctx.stroke()
  }
  // The exact point.
  ctx.fillStyle = color
  ctx.fillRect(-1 * s, -1 * s, 2 * s, 2 * s)
  // Hit marker: four short diagonal ticks.
  if (c.hit > 0) {
    const a = clamp(c.hit / 0.2, 0, 1)
    ctx.strokeStyle = c.kill ? `rgba(224,80,60,${a})` : `rgba(255,255,255,${a})`
    ctx.lineWidth = 2 * s
    const r0 = 5 * s
    const r1 = 11 * s
    ctx.beginPath()
    for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      ctx.moveTo(dx * r0, dy * r0)
      ctx.lineTo(dx * r1, dy * r1)
    }
    ctx.stroke()
  }
  ctx.restore()
}

/** Dotted arc from the player to where a thrown item will land (world space). */
export function drawThrowArc(ctx: CanvasRenderingContext2D, p: Player, weaponId: string, aimX: number, aimY: number, t: number) {
  const wpn = WEAPONS[weaponId]
  if (!wpn) return
  const gx = aimX
  const gy = aimY + AIM_H
  const d = Math.min(wpn.range, dist(p.x, p.y, gx, gy))
  const a = Math.atan2(gy - p.y, gx - p.x)
  const tx = p.x + Math.cos(a) * d
  const ty = p.y + Math.sin(a) * d
  const peak = 8 + d * 0.22
  ctx.save()
  ctx.fillStyle = 'rgba(233,226,211,0.75)'
  const n = Math.max(6, Math.floor(d / 7))
  for (let i = 1; i <= n; i++) {
    const k = (i - (t * 2) % 1) / n
    if (k <= 0) continue
    const x = p.x + (tx - p.x) * k
    const y = p.y - AIM_H + (ty - p.y + AIM_H) * k - Math.sin(k * Math.PI) * peak
    ctx.globalAlpha = 0.35 + 0.5 * k
    ctx.beginPath()
    ctx.arc(x, y, 0.8, 0, Math.PI * 2)
    ctx.fill()
  }
  const r = wpn.area?.radius ?? 6
  ctx.globalAlpha = 0.8
  ctx.strokeStyle = wpn.area?.type === 'fire' ? '#e08a3c' : wpn.area?.type === 'flare' ? '#e0503a' : '#e9e2d3'
  ctx.lineWidth = 0.6
  ctx.setLineDash([2, 2])
  ctx.beginPath()
  ctx.ellipse(tx, ty, Math.min(r, 40), Math.min(r, 40) * 0.55, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.restore()
}

/** Burning flares and chiming rattles on the ground. */
export function drawThrowableArea(ctx: CanvasRenderingContext2D, a: Area, time: number) {
  const fade = 1 - a.t / a.dur
  if (a.type === 'flare') {
    ctx.fillStyle = `rgba(220,50,30,${0.12 * fade})`
    ctx.beginPath()
    ctx.ellipse(a.x, a.y, a.r * 0.8, a.r * 0.45, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#4a1a14'
    ctx.fillRect(a.x - 2, a.y - 1, 4, 1.4)
    ctx.fillStyle = `rgba(255,${120 + Math.random() * 80},90,1)`
    ctx.beginPath()
    ctx.arc(a.x + 2, a.y - 1, 1.2 + Math.random() * 0.6, 0, Math.PI * 2)
    ctx.fill()
  } else if (a.type === 'decoy') {
    const bounce = Math.abs(Math.sin(time * 18)) * 1.2 * fade
    ctx.fillStyle = 'rgba(0,0,0,0.35)'
    ctx.beginPath()
    ctx.ellipse(a.x, a.y + 1, 3, 1, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#c9b070'
    ctx.fillRect(a.x - 2, a.y - 3 - bounce, 4, 3)
    ctx.fillStyle = '#7a6a3a'
    ctx.fillRect(a.x - 0.5, a.y - 5 - bounce, 1, 2)
    if (Math.floor(time * 4) % 2 === 0) {
      ctx.strokeStyle = `rgba(233,226,211,${0.5 * fade})`
      ctx.lineWidth = 0.4
      ctx.beginPath()
      ctx.arc(a.x, a.y - 3, 5 + ((time * 10) % 6), -2.4, -0.7)
      ctx.stroke()
    }
  } else if (a.type === 'noise' && a.t < 0.3) {
    ctx.strokeStyle = `rgba(233,226,211,${(0.3 - a.t) * 2})`
    ctx.lineWidth = 0.5
    ctx.beginPath()
    ctx.ellipse(a.x, a.y, 4 + a.t * 60, 2 + a.t * 30, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
}

/** Paint stumps over felled tree tiles on the cached ground canvas. */
export function paintFelled(ground: HTMLCanvasElement, w: World, from: number, hd = false) {
  const g = ground.getContext('2d')!
  for (let i = from; i < w.felled.length; i++) {
    const idx = w.felled[i]
    const tx = idx % w.grid.w
    const ty = Math.floor(idx / w.grid.w)
    const img = getImage(`tile_${T.GRASS}_${(tx * 7 + ty * 13) % TILE_VARIANTS}`)
    // HD mode: the GPU paints the grass, so just open a hole for it.
    if (hd) g.clearRect(tx * TILE, ty * TILE, TILE, TILE)
    else if (img) g.drawImage(img, tx * TILE, ty * TILE)
    const x = tx * TILE + 8
    const y = ty * TILE + 10
    g.fillStyle = 'rgba(0,0,0,0.35)'
    g.beginPath()
    g.ellipse(x, y + 2, 5, 2, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#4a3420'
    g.fillRect(x - 3.5, y - 3, 7, 4)
    g.fillStyle = '#9a7a52'
    g.beginPath()
    g.ellipse(x, y - 3, 3.5, 1.4, 0, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = '#7a5a36'
    g.lineWidth = 0.4
    g.beginPath()
    g.ellipse(x, y - 3, 1.8, 0.7, 0, 0, Math.PI * 2)
    g.stroke()
  }
}

/** The Ghost Girl: pale, translucent, flickering, dissolving into static. */
export function drawGhost(ctx: CanvasRenderingContext2D, g: GhostGirl, faceX: number, time: number) {
  const fadeIn = clamp(g.t / 0.6, 0, 1)
  const fadeOut = g.fading ? clamp((g.dur - g.t) / 0.9, 0, 1) : 1
  const flicker = Math.random() < 0.06 ? 0.25 : 1
  const a = 0.62 * fadeIn * fadeOut * flicker
  if (a <= 0.01) return
  const x = g.x
  const y = g.y + Math.sin(time * 2) * 0.8 - 1
  const flip = faceX < x ? -1 : 1
  ctx.save()
  ctx.globalAlpha = a
  // Glow.
  const grad = ctx.createRadialGradient(x, y - 9, 0, x, y - 9, 16)
  grad.addColorStop(0, 'rgba(170,200,230,0.35)')
  grad.addColorStop(1, 'rgba(170,200,230,0)')
  ctx.fillStyle = grad
  ctx.fillRect(x - 16, y - 25, 32, 32)
  // Dress (fades out toward the hem: no feet).
  const dress = ctx.createLinearGradient(0, y - 11, 0, y + 1)
  dress.addColorStop(0, '#c8d6e4')
  dress.addColorStop(1, 'rgba(200,214,228,0)')
  ctx.fillStyle = dress
  ctx.beginPath()
  ctx.moveTo(x - 2.5, y - 11)
  ctx.lineTo(x + 2.5, y - 11)
  ctx.lineTo(x + 4.5, y + 1)
  ctx.lineTo(x - 4.5, y + 1)
  ctx.closePath()
  ctx.fill()
  // Crossed arms.
  ctx.fillStyle = '#dfe8f0'
  ctx.fillRect(x - 3, y - 8.5, 6, 1.4)
  // Head and long dark hair.
  ctx.fillStyle = '#1e2430'
  ctx.beginPath()
  ctx.ellipse(x, y - 13.5, 3.2, 3.6, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillRect(x - 3.2, y - 13.5, 6.4, 5)
  ctx.fillStyle = '#e8eef4'
  ctx.beginPath()
  ctx.ellipse(x + flip * 0.6, y - 13.2, 2.1, 2.5, 0, 0, Math.PI * 2)
  ctx.fill()
  // Unimpressed eyes.
  ctx.fillStyle = '#10141c'
  ctx.fillRect(x + flip * 0.6 - 1.3, y - 13.6, 0.9, 0.5)
  ctx.fillRect(x + flip * 0.6 + 0.4, y - 13.9, 0.9, 0.5)
  // Static scanlines when fading.
  if (g.fading || Math.random() < 0.1) {
    ctx.globalAlpha = a * 0.8
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#7a8aa0'
      ctx.fillRect(x - 6 + Math.random() * 12, y - 18 + Math.random() * 20, 2 + Math.random() * 4, 0.4)
    }
  }
  ctx.restore()
}
