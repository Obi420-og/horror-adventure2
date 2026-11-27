// Hi-res illustrated monsters. Each is drawn per animation frame with a twitch
// in idle, a readable wind-up, and a collapse on death.

import { ENEMY_SPRITES, CHAR_SCALE } from '../content/animations'
import { maxFrames, rowCount, rowLayout } from '../engine/animation'
import { registerSheet } from './sprites'
import { canvas, ell, hgrad, limb, limb2, line, outline, poly, rect, rgrad, rr, shade, speckle, type Ctx } from './paint'

type Draw = (ctx: Ctx, ox: number, oy: number, anim: string, dir: 0 | 1 | 2, f: number, frames: number) => void

const stride = (anim: string, f: number, frames: number, amp: number) => (anim === 'move' || anim === 'retreat' ? Math.sin((f / frames) * Math.PI * 2) * amp : 0)
const dieK = (anim: string, f: number, frames: number) => (anim === 'death' ? f / Math.max(1, frames - 1) : 0)
const twitch = (anim: string, f: number) => (anim === 'idle' ? (f % 2 ? 0.8 : -0.5) : 0)

function collapse(ctx: Ctx, k: number, px: number, py: number, dirSign = 1) {
  if (k <= 0) return
  ctx.translate(px, py)
  ctx.rotate(dirSign * k * Math.PI * 0.48)
  ctx.translate(-px, -py)
}

const DRAW: Record<string, Draw> = {
  rat(ctx, ox, oy, anim, dir, f, frames) {
    const s = stride(anim, f, frames, 1.6)
    const k = dieK(anim, f, frames)
    const lunge = anim === 'attack' && f === 1 ? 3 : anim === 'windup' ? -1 : 0
    const fur = '#4e4239'
    ctx.save()
    collapse(ctx, k, ox + 15, oy + 18)
    if (dir === 1) {
      line(ctx, [ox + 6, oy + 14, ox + 2, oy + 12, ox + 1, oy + 16], 1.2, '#b88a80')
      ell(ctx, ox + 14, oy + 13, 8, 4.6, hgrad(ctx, ox + 6, ox + 22, fur, 1.2, 0.6))
      speckle(ctx, ox + 8, oy + 9, 12, 6, 14, '#2e2620', f + 3)
      ell(ctx, ox + 22 + lunge, oy + 12, 4.4, 3.4, '#d6cbbf') // the hollow, human-ish face
      ell(ctx, ox + 24 + lunge, oy + 11.3, 1, 1, '#ff3a26')
      ell(ctx, ox + 25.8 + lunge, oy + 13, 1.4, 0.9, '#2a0e0e')
      if (anim === 'attack') for (let i = 0; i < 3; i++) rect(ctx, ox + 25 + lunge + i * 0.8, oy + 13.6, 0.5, 1.2, '#efe8dc')
      ell(ctx, ox + 19, oy + 9.6, 1.6, 1.8, '#c48a80')
      for (const [lx, ph] of [[10, s], [18, -s]] as [number, number][]) line(ctx, [ox + lx, oy + 16, ox + lx + ph, oy + 19], 1.3, '#3a302a')
    } else {
      const face = dir === 0
      line(ctx, [ox + 15, oy + (face ? 4 : 18), ox + 13, oy + (face ? 1 : 21)], 1.2, '#b88a80')
      ell(ctx, ox + 15, oy + 11, 5.4, 7, hgrad(ctx, ox + 9, ox + 21, fur, 1.2, 0.6))
      speckle(ctx, ox + 11, oy + 5, 8, 12, 12, '#2e2620', f + 5)
      if (face) {
        ell(ctx, ox + 15, oy + 17 + lunge, 4, 3.2, '#d6cbbf')
        ell(ctx, ox + 13.5, oy + 16.5 + lunge, 0.9, 0.9, '#ff3a26')
        ell(ctx, ox + 16.5, oy + 16.5 + lunge, 0.9, 0.9, '#ff3a26')
        ell(ctx, ox + 15, oy + 19 + lunge, 1.6, 0.9, '#2a0e0e')
      }
      line(ctx, [ox + 9, oy + 10 + s, ox + 7, oy + 13 + s], 1.3, '#3a302a')
      line(ctx, [ox + 21, oy + 10 - s, ox + 23, oy + 13 - s], 1.3, '#3a302a')
    }
    ctx.restore()
  },

  hands(ctx, ox, oy, anim, dir, f, frames) {
    const pale = '#d2c8b7'
    const k = dieK(anim, f, frames)
    if (anim === 'hidden') {
      for (const [x, y] of [[8, 18], [11, 19], [21, 18], [24, 19]]) line(ctx, [ox + x, oy + y, ox + x + 1, oy + y + 2], 1.2, 'rgba(160,150,135,0.5)')
      return
    }
    const s = stride(anim, f, frames, 1.4)
    const rise = anim === 'windup' ? -3 : anim === 'attack' && f === 2 ? 3 : 0
    const hand = (x: number, y: number, mirror: number, phase: number) => {
      ctx.save()
      ctx.translate(x, y + k * 3)
      ctx.scale(mirror, 1)
      ell(ctx, 0, 0, 5, 3.6, hgrad(ctx, -5, 5, pale))
      for (let i = 0; i < 4; i++) {
        const fx = -3.4 + i * 2.2
        const bend = Math.sin(phase + i) * 1.2
        limb(ctx, fx, -2.5, fx + bend * 0.4, -6 - (i === 1 || i === 2 ? 1 : 0), 1.6, shade(pale, 0.92))
        limb(ctx, fx + bend * 0.4, -6 - (i === 1 || i === 2 ? 1 : 0), fx + bend, -8.4 + Math.abs(bend), 1.3, shade(pale, 0.85))
        ell(ctx, fx + bend, -8.6 + Math.abs(bend), 0.6, 0.5, '#6a5a50')
      }
      limb(ctx, 4.4, -0.5, 7, -2.5, 1.7, shade(pale, 0.9))
      ell(ctx, -0.4, 3.6, 3.2, 1.6, '#7a1414')
      ell(ctx, -0.4, 3.9, 1.6, 0.8, '#d8c6b0')
      speckle(ctx, -4, -2, 8, 5, 6, 'rgba(90,20,20,0.6)', phase * 10 + 1)
      ctx.restore()
    }
    hand(ox + 9 + s, oy + 15 + rise + (dir === 2 ? 1 : 0), 1, f * 0.8)
    hand(ox + 23 - s, oy + 16 - rise / 2, -1, f * 0.8 + 2)
  },

  stray(ctx, ox, oy, anim, dir, f, frames) {
    const fur = '#3a322b'
    const flesh = '#caa092'
    const s = stride(anim, f, frames, 2.6)
    const k = dieK(anim, f, frames)
    const lunge = anim === 'attack' ? [0, 3, 6, 2][f] ?? 0 : 0
    const crouch = anim === 'windup' ? 2 : 0
    const open = anim === 'windup' || anim === 'attack'
    ctx.save()
    collapse(ctx, k, ox + 23, oy + 30)
    if (dir === 1) {
      const y = 14 + crouch
      // legs behind
      for (const [lx, ph] of [[13, -s], [30, s]] as [number, number][]) limb2(ctx, [ox + lx + lunge, oy + y + 5], [ox + lx + lunge + ph * 0.5, oy + y + 11], [ox + lx + lunge + ph, oy + 32], 2.6, shade(fur, 0.7))
      // tail
      line(ctx, [ox + 9 + lunge, oy + y + 1, ox + 4, oy + y - 2 + (f % 2), ox + 2, oy + y + 2], 1.8, fur)
      // body: ribs showing
      ell(ctx, ox + 21 + lunge, oy + y + 3, 12, 6.2, hgrad(ctx, ox + 9, ox + 33, fur, 1.25, 0.55))
      for (let i = 0; i < 4; i++) line(ctx, [ox + 17 + lunge + i * 2.4, oy + y, ox + 16.5 + lunge + i * 2.4, oy + y + 5], 0.8, '#5c4c3e')
      ell(ctx, ox + 16 + lunge, oy + y + 6, 3, 1.2, '#7a2a24')
      speckle(ctx, ox + 11 + lunge, oy + y - 2, 20, 9, 22, '#221c17', f + 7)
      // smooth faceless head; it opens vertically
      ell(ctx, ox + 35 + lunge, oy + y - 1, 6, 5.4, hgrad(ctx, ox + 29, ox + 41, flesh))
      if (open) {
        poly(ctx, [ox + 38 + lunge, oy + y - 6, ox + 41 + lunge, oy + y - 1, ox + 38 + lunge, oy + y + 4, ox + 36.5 + lunge, oy + y - 1], '#4a0808')
        for (let i = 0; i < 5; i++) rect(ctx, ox + 37.4 + lunge + (i % 2) * 1.6, oy + y - 4.5 + i * 1.8, 1, 0.6, '#f2ebdc')
      } else line(ctx, [ox + 38 + lunge, oy + y - 4, ox + 38.5 + lunge, oy + y + 2], 0.6, '#8a5a50')
      ell(ctx, ox + 31 + lunge, oy + y - 5, 1.6, 2.4, shade(flesh, 0.8))
      // front legs
      for (const [lx, ph] of [[16, s], [33, -s]] as [number, number][]) limb2(ctx, [ox + lx + lunge, oy + y + 5], [ox + lx + lunge + ph * 0.5, oy + y + 11], [ox + lx + lunge + ph, oy + 32], 2.8, fur)
    } else {
      const face = dir === 0
      const ly = face ? lunge : -lunge
      for (const [lx, ph] of [[14, s], [32, -s]] as [number, number][]) limb2(ctx, [ox + lx, oy + 14], [ox + lx - 1, oy + 22], [ox + lx + ph * 0.3, oy + 32], 2.8, shade(fur, 0.8))
      ell(ctx, ox + 23, oy + 17 + crouch, 9, 11, hgrad(ctx, ox + 14, ox + 32, fur, 1.2, 0.55))
      speckle(ctx, ox + 16, oy + 8, 14, 18, 20, '#221c17', f + 2)
      for (let i = 0; i < 3; i++) line(ctx, [ox + 18, oy + 14 + i * 3, ox + 28, oy + 14 + i * 3], 0.7, '#5c4c3e')
      if (face) {
        ell(ctx, ox + 23, oy + 26 + ly + crouch, 6.4, 5.6, hgrad(ctx, ox + 17, ox + 29, flesh))
        if (open) {
          ell(ctx, ox + 23, oy + 26 + ly + crouch, 1.8, 4.6, '#4a0808')
          for (let i = 0; i < 4; i++) rect(ctx, ox + 22 + (i % 2) * 1.4, oy + 23 + ly + crouch + i * 1.8, 0.8, 0.6, '#f2ebdc')
        } else line(ctx, [ox + 23, oy + 23 + ly, ox + 23, oy + 29 + ly], 0.6, '#8a5a50')
      } else ell(ctx, ox + 23, oy + 8, 5, 4, shade(fur, 0.8))
    }
    ctx.restore()
  },

  child(ctx, ox, oy, anim, dir, f, frames) {
    const gown = '#dcd6c8'
    const hair = '#0c0a09'
    const k = dieK(anim, f, frames)
    const float = anim === 'idle' || anim === 'move' ? Math.sin((f / frames) * Math.PI * 2) * 1.2 : 0
    const reach = anim === 'attack' || anim === 'windup'
    const y0 = 8 - float
    ctx.save()
    collapse(ctx, k, ox + 14, oy + 40)
    // Faint spectral trail.
    ell(ctx, ox + 14, oy + 41, 6, 2, 'rgba(180,200,220,0.25)')
    // Gown, ragged hem.
    poly(ctx, [ox + 9, oy + y0 + 11, ox + 19, oy + y0 + 11, ox + 21, oy + y0 + 31, ox + 18, oy + y0 + 29, ox + 15.5, oy + y0 + 32, ox + 12.5, oy + y0 + 29, ox + 10, oy + y0 + 32, ox + 7, oy + y0 + 31], hgrad(ctx, ox + 7, ox + 21, gown, 1.1, 0.65))
    ell(ctx, ox + 16, oy + y0 + 22, 2, 3, 'rgba(70,90,90,0.25)')
    line(ctx, [ox + 11, oy + y0 + 32, ox + 11, oy + y0 + 35], 1.4, '#cfd4d6')
    line(ctx, [ox + 17, oy + y0 + 32, ox + 17, oy + y0 + 35], 1.4, '#cfd4d6')
    // Arms: dangling, or reaching too far.
    if (reach) {
      const ax = dir === 1 ? 1 : 0
      limb(ctx, ox + 10, oy + y0 + 13, ox + (ax ? 22 : 4), oy + y0 + 18, 1.8, '#e2e6e6')
      limb(ctx, ox + 18, oy + y0 + 13, ox + (ax ? 26 : 24), oy + y0 + 17, 1.8, '#d2d6d6')
      for (let i = 0; i < 3; i++) line(ctx, [ox + (ax ? 26 : 24), oy + y0 + 17, ox + (ax ? 28 : 26) , oy + y0 + 15 + i * 1.6], 0.6, '#d2d6d6')
    } else {
      limb(ctx, ox + 9, oy + y0 + 13, ox + 8, oy + y0 + 25, 1.8, '#e2e6e6')
      limb(ctx, ox + 19, oy + y0 + 13, ox + 20, oy + y0 + 25, 1.8, '#d2d6d6')
    }
    // Head and the hair that hides it.
    ell(ctx, ox + 14, oy + y0 + 5, 5.4, 6, '#ebe8e2')
    ell(ctx, ox + 14, oy + y0 + 2, 6.2, 5, hair)
    if (dir !== 2) {
      poly(ctx, [ox + 8, oy + y0 + 1, ox + 11, oy + y0 + 1, ox + 11, oy + y0 + 20, ox + 8.5, oy + y0 + 22], hair)
      poly(ctx, [ox + 17, oy + y0 + 1, ox + 20, oy + y0 + 1, ox + 19.5, oy + y0 + 22, ox + 17, oy + y0 + 20], hair)
      poly(ctx, [ox + 11, oy + y0 + 2, ox + 15, oy + y0 + 2, ox + 14, oy + y0 + 12, ox + 12, oy + y0 + 14], hair)
      ell(ctx, ox + 15.8, oy + y0 + 5, 1.2, 1.1, '#f6fbff')
      ell(ctx, ox + 15.8, oy + y0 + 5, 0.5, 0.5, '#6a7a88')
      if (reach) ell(ctx, ox + 15.5, oy + y0 + 9, 1.4, 2, '#050505')
    } else rr(ctx, ox + 8, oy + y0, 12, 20, 4, hair)
    ctx.restore()
  },

  nurse(ctx, ox, oy, anim, dir, f, frames) {
    const white = '#c8c0ae'
    const stain = '#6a2620'
    const s = stride(anim, f, frames, 1.4)
    const k = dieK(anim, f, frames)
    const raise = anim === 'windup' ? 1 : anim === 'attack' ? [1, 1, 0.5, 0, 0][f] ?? 0 : 0
    const hunch = anim === 'retreat' ? 3 : 1
    const jerk = twitch(anim, f)
    const y0 = 6 + hunch
    ctx.save()
    collapse(ctx, k, ox + 19, oy + 66)
    // Crooked legs.
    limb2(ctx, [ox + 16, oy + 44], [ox + 15 - s, oy + 55], [ox + 16 - s, oy + 66], 3.4, '#8c826f')
    limb2(ctx, [ox + 22, oy + 44], [ox + 24 + s, oy + 54], [ox + 22 + s, oy + 66], 3.4, '#7a705e')
    rr(ctx, ox + 13 - s, oy + 64, 6, 3, 1, '#2a2420')
    rr(ctx, ox + 20 + s, oy + 64, 6, 3, 1, '#2a2420')
    // Uniform.
    poly(ctx, [ox + 12, oy + y0 + 14, ox + 26, oy + y0 + 14, ox + 29, oy + y0 + 40, ox + 9, oy + y0 + 40], hgrad(ctx, ox + 9, ox + 29, white, 1.1, 0.6))
    rect(ctx, ox + 14, oy + y0 + 22, 10, 16, '#ddd5c4')
    ell(ctx, ox + 17, oy + y0 + 28, 4, 5, stain)
    ell(ctx, ox + 22, oy + y0 + 35, 3, 2.5, stain)
    speckle(ctx, ox + 11, oy + y0 + 16, 16, 22, 30, '#6a2620', 4)
    // Long arms; one with the scalpel.
    if (raise > 0.5) {
      limb2(ctx, [ox + 26, oy + y0 + 16], [ox + 31, oy + y0 + 8], [ox + 30, oy + y0 - 2], 3, white)
      ell(ctx, ox + 30, oy + y0 - 2.5, 1.8, 1.8, '#ddd3c0')
      line(ctx, [ox + 30, oy + y0 - 3, ox + 31, oy + y0 - 10], 1.3, '#e8f0f0')
    } else {
      limb2(ctx, [ox + 26, oy + y0 + 16], [ox + 29, oy + y0 + 28], [ox + 29, oy + y0 + 40], 3, shade(white, 0.9))
      line(ctx, [ox + 29, oy + y0 + 40, ox + 30, oy + y0 + 46], 1.2, '#e8f0f0')
    }
    limb2(ctx, [ox + 12, oy + y0 + 16], [ox + 9, oy + y0 + 28], [ox + 9 + jerk, oy + y0 + 41], 3, white)
    for (let i = 0; i < 4; i++) line(ctx, [ox + 9 + jerk, oy + y0 + 41, ox + 8 + i * 0.8 + jerk, oy + y0 + 44], 0.6, '#ddd3c0')
    // Bandaged head, sewn eyes, blood tears.
    const hx = ox + 19 + (dir === 1 ? 2 : 0) + jerk
    const hy = oy + y0 + 6
    ell(ctx, hx, hy, 6, 7, hgrad(ctx, hx - 6, hx + 6, '#d6ccb8'))
    for (let i = 0; i < 5; i++) line(ctx, [hx - 6, hy - 5 + i * 2.6, hx + 6, hy - 4 + i * 2.6], 0.7, '#a89c86')
    if (dir === 0) {
      for (const sx of [-2.4, 2.4]) {
        line(ctx, [hx + sx - 1.4, hy, hx + sx + 1.4, hy], 0.8, '#1a0606')
        for (let i = -1; i <= 1; i++) line(ctx, [hx + sx + i, hy - 0.8, hx + sx + i, hy + 0.8], 0.4, '#1a0606')
        line(ctx, [hx + sx, hy + 1, hx + sx + 0.2, hy + 5], 0.7, '#7a1010')
      }
      line(ctx, [hx - 2, hy + 4.4, hx + 2, hy + 4.4], 0.6, '#3a1010')
    } else if (dir === 1) line(ctx, [hx + 3, hy, hx + 5, hy], 0.8, '#1a0606')
    // Cap.
    rr(ctx, hx - 4, hy - 10, 8, 4, 1, white)
    rect(ctx, hx - 0.5, hy - 9.6, 1, 3, '#a8261e')
    rect(ctx, hx - 1.5, hy - 8.6, 3, 1, '#a8261e')
    ctx.restore()
  },

  stalker(ctx, ox, oy, anim, dir, f, frames) {
    const ash = '#3e3b38'
    const s = stride(anim, f, frames, 2.4)
    const k = dieK(anim, f, frames)
    const strike = anim === 'attack' ? [0, 3, 6, 1][f] ?? 0 : 0
    const jerk = twitch(anim, f)
    const y0 = 8 + (anim === 'windup' ? 2 : 0)
    ctx.save()
    collapse(ctx, k, ox + 19, oy + 60)
    limb2(ctx, [ox + 16, oy + 40], [ox + 14 - s, oy + 50], [ox + 15 - s, oy + 61], 3.6, shade(ash, 0.8))
    limb2(ctx, [ox + 22, oy + 40], [ox + 25 + s, oy + 50], [ox + 23 + s, oy + 61], 3.6, ash)
    // Gaunt torso with ember cracks.
    poly(ctx, [ox + 11, oy + y0 + 10, ox + 27, oy + y0 + 10, ox + 24, oy + y0 + 34, ox + 14, oy + y0 + 34], hgrad(ctx, ox + 11, ox + 27, ash, 1.3, 0.55))
    for (let i = 0; i < 4; i++) line(ctx, [ox + 14, oy + y0 + 15 + i * 4, ox + 24, oy + y0 + 15 + i * 4], 0.8, '#2a2826')
    line(ctx, [ox + 17, oy + y0 + 13, ox + 19, oy + y0 + 20, ox + 18, oy + y0 + 26, ox + 21, oy + y0 + 31], 1, '#ff8a3c')
    line(ctx, [ox + 22, oy + y0 + 14, ox + 21, oy + y0 + 19], 0.8, '#ffb050')
    ell(ctx, ox + 19, oy + y0 + 22, 2.4, 2.4, 'rgba(255,120,40,0.35)')
    // Claws.
    const reachX = dir === 1 ? strike : 0
    limb2(ctx, [ox + 11, oy + y0 + 12], [ox + 7, oy + y0 + 24 - strike], [ox + 8 + jerk, oy + y0 + 36 - strike], 3, shade(ash, 0.85))
    limb2(ctx, [ox + 27, oy + y0 + 12], [ox + 31 + reachX, oy + y0 + 24 - strike], [ox + 30 + reachX, oy + y0 + 36 - strike], 3, ash)
    for (let i = 0; i < 3; i++) {
      line(ctx, [ox + 30 + reachX, oy + y0 + 36 - strike, ox + 29 + reachX + i * 1.6, oy + y0 + 41 - strike], 0.9, '#e0d6c4')
      line(ctx, [ox + 8 + jerk, oy + y0 + 36 - strike, ox + 7 + i * 1.6 + jerk, oy + y0 + 41 - strike], 0.9, '#d0c6b4')
    }
    // Hunched head, mouth splitting.
    const hx = ox + 19 + (dir === 1 ? 3 : 0) + jerk
    const hy = oy + y0 + 4
    ell(ctx, hx, hy, 5.6, 6.4, hgrad(ctx, hx - 6, hx + 6, shade(ash, 1.1)))
    if (dir !== 2) {
      const eyes = dir === 0 ? [-2.5, 2.5] : [3]
      for (const ex of eyes) {
        ell(ctx, hx + ex, hy - 1, 1.3, 1, '#ffd070')
        ell(ctx, hx + ex, hy - 1, 2.6, 2, 'rgba(255,140,40,0.35)')
      }
      const open = anim === 'windup' || anim === 'attack'
      poly(ctx, [hx - 2.5 + (dir === 1 ? 2 : 0), hy + 2.5, hx + 2.5 + (dir === 1 ? 2 : 0), hy + 2.5, hx + (dir === 1 ? 2 : 0), hy + (open ? 7 : 4)], '#1a0604')
      if (open) for (let i = 0; i < 3; i++) rect(ctx, hx - 1.5 + i * 1.3 + (dir === 1 ? 2 : 0), hy + 2.6, 0.6, 1.2, '#e8dcc8')
    }
    for (let i = 0; i < 3; i++) line(ctx, [hx - 4 + i * 4, hy - 6, hx - 5 + i * 4, hy - 9], 0.8, '#2a2826')
    ctx.restore()
  },

  bellman(ctx, ox, oy, anim, dir, f, frames) {
    const robe = '#34261f'
    const bronze = '#8a6a3a'
    const s = stride(anim, f, frames, 2)
    const k = dieK(anim, f, frames)
    const swing = anim === 'toll' ? Math.sin((f / frames) * Math.PI * 2) * 5 : 0
    const raise = anim === 'windup' ? 12 : anim === 'attack' ? [12, 12, 4, -4, 0][f] ?? 0 : 0
    const y0 = 12
    ctx.save()
    collapse(ctx, k, ox + 38, oy + 94)
    // Robe, frayed, with a rope belt.
    poly(ctx, [ox + 22, oy + y0 + 24, ox + 54, oy + y0 + 24, ox + 62, oy + 94, ox + 14, oy + 94], hgrad(ctx, ox + 14, ox + 62, robe, 1.3, 0.5))
    for (let i = 0; i < 7; i++) poly(ctx, [ox + 14 + i * 7, oy + 94, ox + 18 + i * 7, oy + 98 + (i % 2) * 2, ox + 21 + i * 7, oy + 94], shade(robe, 0.8))
    for (let i = 0; i < 5; i++) line(ctx, [ox + 26 + i * 6, oy + y0 + 30, ox + 22 + i * 7.5, oy + 92], 0.8, shade(robe, 0.7))
    line(ctx, [ox + 22, oy + y0 + 42, ox + 54, oy + y0 + 42], 2, '#8a7a5a')
    line(ctx, [ox + 32, oy + y0 + 42, ox + 30, oy + y0 + 56], 1.4, '#8a7a5a')
    speckle(ctx, ox + 18, oy + y0 + 40, 40, 40, 40, 'rgba(100,20,20,0.6)', 9, 1.5)
    rr(ctx, ox + 24 + s, oy + 92, 10, 5, 2, '#1a120e')
    rr(ctx, ox + 42 - s, oy + 92, 10, 5, 2, '#1a120e')
    // Arms: chain in one, hammer in the other.
    limb2(ctx, [ox + 22, oy + y0 + 28], [ox + 14, oy + y0 + 44], [ox + 15, oy + y0 + 58], 7, shade(robe, 1.1))
    for (let i = 0; i < 6; i++) ell(ctx, ox + 15 + (i % 2), oy + y0 + 60 + i * 3.4, 1.6, 2, '#6a6a66')
    limb2(ctx, [ox + 54, oy + y0 + 28], [ox + 62, oy + y0 + 42 - raise], [ox + 60, oy + y0 + 56 - raise * 1.4], 7, robe)
    line(ctx, [ox + 60, oy + y0 + 56 - raise * 1.4, ox + 60, oy + y0 + 36 - raise * 1.4], 3, '#5a4a3a')
    rr(ctx, ox + 54, oy + y0 + 28 - raise * 1.4, 12, 8, 1.5, hgrad(ctx, ox + 54, ox + 66, '#55524c'))
    // The bell.
    const bx = ox + 38 + swing
    const by = oy + y0
    ctx.save()
    ctx.translate(bx, by + 4)
    ctx.rotate(swing * 0.04)
    rr(ctx, -5, -12, 10, 5, 2, shade(bronze, 0.7))
    poly(ctx, [-9, -7, 9, -7, 12, 8, 16, 18, -16, 18, -12, 8], rgrad(ctx, 0, 2, 20, '#c69a58', shade(bronze, 0.55)))
    rr(ctx, -17, 16, 34, 4, 2, shade(bronze, 0.8))
    line(ctx, [-6, -5, -9, 12], 1.4, 'rgba(255,230,170,0.5)')
    line(ctx, [4, -6, 6, 4, 3, 11], 0.8, '#3a2a14') // crack
    if (dir !== 2) {
      ell(ctx, 0, 18, 13, 3.6, '#0a0604')
      for (let i = 0; i < 5; i++) {
        const fx = -8 + i * 4
        line(ctx, [fx, 18, fx + Math.sin(f + i) * 1.5, 23 + (i % 2) * 2], 1.3, '#d8ccb8')
      }
      ell(ctx, 0, 20, 2.2, 2.6, '#6a5030')
    }
    ctx.restore()
    ctx.restore()
  },
}

// ——— The three bosses from the old stories ———
Object.assign(DRAW, {
  listener(ctx: Ctx, ox: number, oy: number, anim: string, dir: 0 | 1 | 2, f: number, frames: number) {
    const skin = '#c8c6be'
    const s = stride(anim, f, frames, 1.6)
    const k = dieK(anim, f, frames)
    const scream = anim === 'toll' ? Math.sin((f / frames) * Math.PI) : 0
    const raise = anim === 'windup' ? 6 : anim === 'attack' ? [6, 6, 2, -2, 0][f] ?? 0 : 0
    ctx.save()
    collapse(ctx, k, ox + 30, oy + 86)
    // Stilt legs.
    limb2(ctx, [ox + 26, oy + 56], [ox + 23 - s, oy + 72], [ox + 25 - s, oy + 87], 3.4, '#9a988f')
    limb2(ctx, [ox + 34, oy + 56], [ox + 37 + s, oy + 72], [ox + 35 + s, oy + 87], 3.4, '#8a887f')
    // Long hospital gown, stained with static-burn.
    poly(ctx, [ox + 21, oy + 30, ox + 39, oy + 30, ox + 42, oy + 60, ox + 18, oy + 60], hgrad(ctx, ox + 18, ox + 42, '#6a7078', 1.2, 0.55))
    for (let i = 0; i < 4; i++) line(ctx, [ox + 22 + i * 4, oy + 32, ox + 21 + i * 5, oy + 58], 0.6, '#4a5058')
    ell(ctx, ox + 28, oy + 46, 4, 3, 'rgba(30,30,40,0.6)')
    // Arms that end in cupped hands held to where ears should be.
    limb2(ctx, [ox + 21, oy + 32], [ox + 14, oy + 22 - raise], [ox + 19, oy + 12 - raise], 3, skin)
    limb2(ctx, [ox + 39, oy + 32], [ox + 46, oy + 22 - raise], [ox + 41, oy + 12 - raise], 3, shade(skin, 0.9))
    // The head: almost all ear. Ear trumpets of skin fan out of the skull.
    const hx = ox + 30 + (dir === 1 ? 2 : 0)
    const hy = oy + 18 - scream * 2
    ell(ctx, hx, hy, 6, 8, hgrad(ctx, hx - 6, hx + 6, skin))
    for (const sx of [-1, 1]) {
      ctx.save()
      ctx.translate(hx + sx * 5, hy - 2)
      ctx.rotate(sx * (0.5 + scream * 0.3))
      poly(ctx, [0, -3, sx * 12, -9, sx * 14, 6, 0, 4], hgrad(ctx, -14, 14, '#d8c8bc', 1.1, 0.6))
      ell(ctx, sx * 9, -1, 3, 5, '#5a3a3a')
      ell(ctx, sx * 9, -1, 1.6, 3, '#2a1414')
      ctx.restore()
    }
    // Antenna wire grown through the skull.
    line(ctx, [hx, hy - 8, hx + 1, hy - 18, hx - 2, hy - 24], 0.8, '#8a8a82')
    ell(ctx, hx - 2, hy - 24, 1.2, 1.2, scream > 0.2 ? '#ff4030' : '#7a2a24')
    if (dir !== 2) {
      // No eyes; a mouth that opens to the chest when it broadcasts.
      ell(ctx, hx, hy + 3 + scream * 3, 2.4 + scream * 2.4, 1 + scream * 5, '#0c0606')
      for (let i = 0; i < 4; i++) line(ctx, [hx - 2 + i * 1.3, hy + 2, hx - 2 + i * 1.3, hy + 3 + scream], 0.4, '#d8d0c0')
    }
    ctx.restore()
  },

  harvestman(ctx: Ctx, ox: number, oy: number, anim: string, dir: 0 | 1 | 2, f: number, frames: number) {
    const straw = '#b0904a'
    const coat = '#3a3020'
    const s = stride(anim, f, frames, 1.8)
    const k = dieK(anim, f, frames)
    const sweep = anim === 'toll' ? Math.sin((f / frames) * Math.PI * 2) : anim === 'attack' ? [-1, -1, 0.6, 1, 0.5][f] ?? 0 : anim === 'windup' ? -1 : 0
    ctx.save()
    collapse(ctx, k, ox + 34, oy + 90)
    // Pole legs wrapped in burlap.
    limb2(ctx, [ox + 30, oy + 60], [ox + 28 - s, oy + 76], [ox + 30 - s, oy + 91], 4, '#5a4a30')
    limb2(ctx, [ox + 38, oy + 60], [ox + 40 + s, oy + 76], [ox + 38 + s, oy + 91], 4, '#4a3a24')
    // Tattered greatcoat over a body of straw.
    poly(ctx, [ox + 22, oy + 30, ox + 46, oy + 30, ox + 52, oy + 68, ox + 16, oy + 68], hgrad(ctx, ox + 16, ox + 52, coat, 1.3, 0.5))
    for (let i = 0; i < 7; i++) poly(ctx, [ox + 16 + i * 5, oy + 68, ox + 18 + i * 5, oy + 74 + (i % 2) * 3, ox + 21 + i * 5, oy + 68], shade(coat, 0.8))
    for (let i = 0; i < 9; i++) line(ctx, [ox + 26 + i * 2, oy + 34, ox + 24 + i * 2.4, oy + 40], 0.6, straw)
    line(ctx, [ox + 20, oy + 48, ox + 48, oy + 48], 1.6, '#6a5a3a')
    // Arms on a crossbeam, one holding the scythe.
    line(ctx, [ox + 10, oy + 32, ox + 58, oy + 32], 2.4, '#4a3824')
    for (const x of [10, 58]) for (let i = 0; i < 4; i++) line(ctx, [ox + x, oy + 32, ox + x + (x < 30 ? -2 : 2) + i, oy + 38 + i], 0.6, straw)
    ctx.save()
    ctx.translate(ox + 56, oy + 34)
    ctx.rotate(-0.9 + sweep * 1.3)
    line(ctx, [0, 0, 0, -40], 1.6, '#5a4632')
    poly(ctx, [0, -40, 22, -44, 30, -36, 4, -38], hgrad(ctx, 0, 30, '#b8b4a8'))
    ctx.restore()
    // Sack head with stitched grin and two ember eyes.
    const hx = ox + 34 + (dir === 1 ? 2 : 0)
    const hy = oy + 20
    ell(ctx, hx, hy, 9, 10, hgrad(ctx, hx - 9, hx + 9, '#9a7a4a'))
    line(ctx, [hx - 8, hy + 6, hx + 8, hy + 6], 1.4, '#5a4020')
    poly(ctx, [hx - 12, hy - 6, hx + 12, hy - 6, hx + 6, hy - 18, hx - 6, hy - 18], '#3a3020')
    ell(ctx, hx, hy - 6, 13, 2.4, '#2a2418')
    if (dir !== 2) {
      for (const sx of dir === 0 ? [-3.6, 3.6] : [4]) {
        ell(ctx, hx + sx, hy - 1, 1.8, 1.6, '#ffb040')
        ell(ctx, hx + sx, hy - 1, 3.2, 2.8, 'rgba(255,140,40,0.35)')
      }
      line(ctx, [hx - 5, hy + 3, hx - 2, hy + 4.5, hx + 2, hy + 4.5, hx + 5, hy + 3], 0.8, '#1a0e06')
      for (let i = -2; i <= 2; i++) line(ctx, [hx + i * 1.8, hy + 2.6, hx + i * 1.8, hy + 5.4], 0.5, '#1a0e06')
    }
    ctx.restore()
  },

  saltwife(ctx: Ctx, ox: number, oy: number, anim: string, dir: 0 | 1 | 2, f: number, frames: number) {
    const dress = '#4a5a5a'
    const skin = '#c8d0cc'
    const k = dieK(anim, f, frames)
    const float = Math.sin((f / Math.max(1, frames)) * Math.PI * 2) * 1.5
    const wail = anim === 'toll' ? Math.sin((f / frames) * Math.PI) : 0
    const reach = anim === 'windup' || anim === 'attack'
    const y0 = oy + 10 - float
    ctx.save()
    collapse(ctx, k, ox + 28, oy + 80)
    // Drowned wedding dress, trailing water and kelp.
    poly(ctx, [ox + 20, y0 + 26, ox + 36, y0 + 26, ox + 46, y0 + 68, ox + 10, y0 + 68], hgrad(ctx, ox + 10, ox + 46, dress, 1.25, 0.5))
    for (let i = 0; i < 6; i++) line(ctx, [ox + 13 + i * 6, y0 + 66, ox + 12 + i * 6 + (i % 2 ? 2 : -2), y0 + 74], 1.2, '#2a4a3a')
    for (let i = 0; i < 4; i++) line(ctx, [ox + 18 + i * 5, y0 + 30, ox + 16 + i * 6, y0 + 64], 0.6, 'rgba(200,230,230,0.35)')
    speckle(ctx, ox + 14, y0 + 30, 28, 36, 30, 'rgba(230,236,226,0.5)', 5)
    ell(ctx, ox + 28, oy + 80, 14, 3, 'rgba(120,170,180,0.3)')
    // Arms: bone-white, too long, salt-crusted.
    const ax = reach ? (dir === 1 ? 14 : 0) : 0
    limb2(ctx, [ox + 20, y0 + 28], [ox + 13 + ax, y0 + 40 - (reach ? 8 : 0)], [ox + 12 + ax * 1.6, y0 + 52 - (reach ? 16 : 0)], 2.6, skin)
    limb2(ctx, [ox + 36, y0 + 28], [ox + 43 + ax, y0 + 40 - (reach ? 8 : 0)], [ox + 44 + ax * 1.6, y0 + 52 - (reach ? 16 : 0)], 2.6, shade(skin, 0.9))
    // Her face is many faces: the sea gave them back to her.
    const hx = ox + 28 + (dir === 1 ? 2 : 0)
    const hy = y0 + 14
    ell(ctx, hx, hy, 7, 9, hgrad(ctx, hx - 7, hx + 7, skin))
    // Long wet hair and a veil of kelp.
    poly(ctx, [hx - 8, hy - 6, hx + 8, hy - 6, hx + 11, hy + 26, hx + 4, hy + 22, hx, hy + 28, hx - 4, hy + 22, hx - 11, hy + 26], dir === 2 ? '#1a2a26' : 'rgba(26,42,38,0.92)')
    if (dir !== 2) {
      ell(ctx, hx, hy + 1, 5, 7, hgrad(ctx, hx - 5, hx + 5, skin))
      for (const [ex, ey] of [[-2.4, -1], [2.4, -1], [0, -4.5], [-1.5, 2.8]] as [number, number][]) {
        ell(ctx, hx + ex, hy + ey, 1.1, 0.9, '#0e1a1a')
        ell(ctx, hx + ex, hy + ey, 0.4, 0.4, '#d8f4ff')
      }
      ell(ctx, hx, hy + 5 + wail * 2, 1.4 + wail * 1.6, 0.8 + wail * 3.4, '#0a1212')
    }
    // Salt crown.
    for (let i = 0; i < 5; i++) poly(ctx, [hx - 6 + i * 3, hy - 7, hx - 4.6 + i * 3, hy - 12 - (i % 2) * 3, hx - 3 + i * 3, hy - 7], '#f0eee6')
    ctx.restore()
  },
} as Record<string, Draw>)

export function buildEnemySheets() {
  for (const [id, spec] of Object.entries(ENEMY_SPRITES)) {
    const draw = DRAW[id]
    if (!draw) continue
    const set = spec.anims
    const F = spec.frame
    const [c, ctx] = canvas(maxFrames(set) * F.w, rowCount(set) * F.h)
    const layout = rowLayout(set)
    for (const [name, def] of Object.entries(set.animations)) {
      const dirs: (0 | 1 | 2)[] = def.directional ? [0, 1, 2] : [0]
      for (const dir of dirs)
        for (let f = 0; f < def.frames; f++) {
          const ox = f * F.w
          const oy = (layout[name] + (def.directional ? dir : 0)) * F.h
          ctx.save()
          ctx.beginPath()
          ctx.rect(ox, oy, F.w, F.h)
          ctx.clip()
          draw(ctx, ox, oy, name, dir, f, def.frames)
          ctx.restore()
          outline(ctx, ox, oy, F.w, F.h)
        }
    }
    registerSheet(`enemy_${id}`, c, F, set, CHAR_SCALE)
  }
}
