// Hi-res illustrated survivor sprites, built on a small skeleton so every
// animation state bends the same body. Layers: legs → boots → coat → scarf →
// backpack → arms → head (skin, face, beard, scars) → hair → glasses → mask/hat.

import { PLAYER_ANIMS, PLAYER_FRAME, CHAR_SCALE } from '../content/animations'
import { CLOTH_COLORS, HAIR_COLORS, MARKING_COLORS, SKIN_TONES, type Appearance } from '../content/appearance'
import { maxFrames, rowCount, rowLayout } from '../engine/animation'
import { registerSheet } from './sprites'
import { canvas, ell, hgrad, limb, limb2, line, outline, poly, rect, rr, shade, type Ctx } from './paint'

interface Pose {
  bob: number
  legL: number
  legR: number
  arm: number
  reach: number
  crouch: number
  lie: number
  tilt: number
  armsUp: number
  glow: boolean
}

export function poseFor(anim: string, f: number, frames: number): Pose {
  const p: Pose = { bob: 0, legL: 0, legR: 0, arm: 0, reach: 0, crouch: 0, lie: 0, tilt: 0, armsUp: 0, glow: false }
  const ph = (f / frames) * Math.PI * 2
  switch (anim) {
    case 'idle':
      p.bob = f === 2 ? 0.8 : 0
      p.arm = f === 2 ? 0.3 : 0
      break
    case 'walk':
      p.legL = Math.sin(ph) * 2.2
      p.legR = -p.legL
      p.arm = -p.legL
      p.bob = Math.abs(Math.sin(ph)) < 0.5 ? 1 : 0
      break
    case 'run':
      p.legL = Math.sin(ph) * 3.4
      p.legR = -p.legL
      p.arm = -p.legL * 1.2
      p.bob = Math.abs(Math.sin(ph)) < 0.5 ? 1.5 : 0
      p.tilt = 1.5
      break
    case 'crouch':
      p.crouch = 4
      p.legL = Math.sin(ph) * 1.2
      p.legR = -p.legL
      p.tilt = 1
      break
    case 'dodge':
      p.crouch = [3, 7, 7, 3][f] ?? 3
      p.tilt = 2
      p.legL = [1, 2.5, -2.5, 0][f] ?? 0
      p.legR = -p.legL
      break
    case 'attack':
      p.reach = [0, 0.3, 1, 0.8, 0.3][f] ?? 0
      p.arm = [-2, -1, 2, 2, 1][f] ?? 0
      p.tilt = f === 2 ? 1.5 : 0
      break
    case 'heavy':
      p.armsUp = [0.4, 0.8, 1, 1, 0, 0][f] ?? 0
      p.reach = [0, 0, 0, 0, 1, 0.6][f] ?? 0
      p.tilt = f >= 4 ? 2.5 : -1
      p.crouch = f === 4 ? 2 : 0
      break
    case 'shoot':
    case 'aim':
      p.reach = 1
      p.tilt = anim === 'shoot' && f === 0 ? -1 : 0.5
      break
    case 'throw':
      p.arm = [-2, -2, 2, 1][f] ?? 0
      p.reach = [0, 0, 1, 0.5][f] ?? 0
      p.armsUp = [0.6, 0.8, 0, 0][f] ?? 0
      break
    case 'block':
      p.reach = 0.7
      p.armsUp = 0.3
      p.crouch = 1.5
      break
    case 'reload':
    case 'interact':
    case 'use':
      p.reach = 0.55
      p.arm = f % 2 ? 1 : -1
      p.crouch = anim === 'interact' ? 2 : 0
      break
    case 'hurt':
      p.tilt = -2
      p.bob = 1
      break
    case 'downed':
      p.lie = 1
      p.legL = f
      break
    case 'death':
      p.lie = f >= 3 ? 1 : f >= 2 ? 0.55 : 0
      p.crouch = [0, 3, 6, 0, 0][f] ?? 0
      p.tilt = f === 0 ? -2 : 0
      break
    case 'possessed':
      p.tilt = [1.5, -1.5, 2.5, -2.5][f] ?? 0
      p.glow = true
      p.arm = f % 2 ? 2.5 : -2.5
      p.bob = f % 2
      break
    case 'absorb':
      p.armsUp = 1
      p.glow = true
      p.bob = f % 2 ? -1 : 0
      break
  }
  return p
}

interface Look {
  skin: string
  hair: string
  hairStyle: number
  beard: number
  glasses: number
  coat: string
  style: number
  shirt: string
  trousers: string
  boots: string
  scarf: boolean
  mask: number
  hat: number
  backpack: boolean
  scar: number
  mark: string
}

function lookFrom(a: Appearance): Look {
  const coat = CLOTH_COLORS[a.jacketColor] ?? CLOTH_COLORS[0]
  return {
    skin: SKIN_TONES[a.skin] ?? SKIN_TONES[0],
    hair: HAIR_COLORS[a.hairColor] ?? HAIR_COLORS[0],
    hairStyle: a.hairStyle,
    beard: a.beard ?? 0,
    glasses: a.glasses ?? 0,
    coat: a.jacketStyle === 3 ? '#cdc6b4' : a.jacketStyle === 6 ? '#5b4632' : coat,
    style: a.jacketStyle,
    shirt: a.jacketStyle === 4 ? '#e2dccd' : '#b9b09a',
    trousers: CLOTH_COLORS[a.trouserColor] ?? CLOTH_COLORS[6],
    boots: '#2a1f17',
    scarf: Boolean(a.scarf),
    mask: a.mask,
    hat: a.hat,
    backpack: a.backpack,
    scar: a.scar,
    mark: MARKING_COLORS[a.marking] ?? MARKING_COLORS[0],
  }
}

type Pt = [number, number]

/** Draw one survivor frame. Frame is 48×56, feet at (24, 52). */
function drawSurvivor(ctx: Ctx, ox: number, oy: number, dir: 0 | 1 | 2, p: Pose, L: Look) {
  if (p.lie > 0) {
    // Lying down: draw the standing body rotated about the hips.
    ctx.save()
    const px = ox + 24
    const py = oy + 40
    ctx.translate(px, py + p.lie * 6)
    ctx.rotate(-Math.PI / 2 * p.lie)
    ctx.translate(-px, -py)
    drawSurvivor(ctx, ox, oy, 0, { ...p, lie: 0, crouch: 0, armsUp: 0, reach: 0, arm: p.legL ? 1 : 0, legL: 0, legR: 0 }, L)
    ctx.restore()
    if (p.lie >= 1) ell(ctx, ox + 20, oy + 50, 9, 2.5, 'rgba(90,10,10,0.75)')
    return
  }
  const X = (n: number) => ox + n
  const Y = (n: number) => oy + n
  const cr = p.crouch
  const lean = p.tilt
  const hipY = 35 + cr * 1.2 + p.bob
  const shY = 23 + cr + p.bob
  const headY = 13 + cr + p.bob
  const footY = 51

  if (dir === 1) {
    // ——— Side view, facing right ———
    const hip: Pt = [X(24), Y(hipY)]
    const legPts = (phase: number): [Pt, Pt, Pt] => {
      const fx = 24 + phase * 3.2
      const lift = phase < 0 ? Math.min(2.5, -phase) : 0
      const foot: Pt = [X(fx), Y(footY - lift)]
      const knee: Pt = [X((24 + fx) / 2 + 2 + cr * 0.4), Y((hipY + footY) / 2 - cr * 0.3)]
      return [hip, knee, foot]
    }
    const back = legPts(-p.legL)
    const front = legPts(p.legL)
    limb2(ctx, back[0], back[1], back[2], 6, shade(L.trousers, 0.75))
    boot(ctx, back[2], true, L.boots, 0.75)
    limb2(ctx, front[0], front[1], front[2], 6, L.trousers)
    boot(ctx, front[2], true, L.boots, 1)
    // back arm
    const sh: Pt = [X(23 + lean), Y(shY + 1)]
    const backHand: Pt = p.reach > 0.4 ? [X(33 + lean), Y(shY + 7)] : [X(23 + lean - p.arm * 3), Y(shY + 13)]
    const backElbow: Pt = [(sh[0] + backHand[0]) / 2 - 1, (sh[1] + backHand[1]) / 2 + 1]
    limb2(ctx, sh, backElbow, backHand, 4.6, shade(sleeveColor(L), 0.72))
    ell(ctx, backHand[0], backHand[1], 2, 2, shade(L.skin, 0.75))
    if (L.backpack) {
      rr(ctx, X(13 + lean), Y(shY), 8, 13, 2, hgrad(ctx, X(13), X(21), '#4d3b28'))
      rect(ctx, X(13 + lean), Y(shY + 4), 8, 1.2, '#2f2418')
      rr(ctx, X(14 + lean), Y(shY + 8), 6, 4, 1, '#5b4732')
    }
    torsoSide(ctx, X(24 + lean), shY, hipY, oy, L)
    // head
    head(ctx, X(25 + lean), Y(headY), 1, p, L)
    // front arm
    let hand: Pt
    let elbow: Pt
    if (p.armsUp > 0.5) {
      hand = [X(28 + lean), Y(shY - 12)]
      elbow = [X(28 + lean), Y(shY - 4)]
    } else if (p.reach > 0.4) {
      hand = [X(36 + lean), Y(shY + 6)]
      elbow = [X(30 + lean), Y(shY + 6)]
    } else {
      hand = [X(24 + lean + p.arm * 3), Y(shY + 13)]
      elbow = [X(24 + lean + p.arm * 1.4), Y(shY + 7)]
    }
    limb2(ctx, sh, elbow, hand, 5, sleeveColor(L))
    ell(ctx, hand[0], hand[1], 2.2, 2.2, L.skin)
    ell(ctx, hand[0], hand[1] + 0.5, 1, 0.8, L.mark)
    return
  }

  const up = dir === 2
  // ——— Front / back ———
  const legFor = (side: -1 | 1, phase: number): [Pt, Pt, Pt] => {
    const hx = 24 + side * 4
    const lift = phase > 0 ? phase * 0.9 : 0
    const hip: Pt = [X(hx), Y(hipY)]
    const foot: Pt = [X(hx + side * (cr * 0.4)), Y(footY - lift)]
    const knee: Pt = [X(hx + side * (0.6 + cr * 0.7)), Y((hipY + footY) / 2 - lift * 0.5)]
    return [hip, knee, foot]
  }
  const lL = legFor(-1, p.legL)
  const lR = legFor(1, p.legR)
  limb2(ctx, lL[0], lL[1], lL[2], 6.5, L.trousers)
  limb2(ctx, lR[0], lR[1], lR[2], 6.5, shade(L.trousers, 0.88))
  boot(ctx, lL[2], false, L.boots, 1)
  boot(ctx, lR[2], false, L.boots, 0.9)

  const shL: Pt = [X(16 + lean), Y(shY + 1)]
  const shR: Pt = [X(32 + lean), Y(shY + 1)]
  const arms = () => {
    let hL: Pt
    let hR: Pt
    let eL: Pt
    let eR: Pt
    if (p.armsUp > 0.5) {
      hL = [X(13 + lean), Y(shY - 12)]
      hR = [X(35 + lean), Y(shY - 12)]
      eL = [X(12 + lean), Y(shY - 4)]
      eR = [X(36 + lean), Y(shY - 4)]
    } else if (p.reach > 0.4 && !up) {
      hL = [X(21 + lean), Y(shY + 10)]
      hR = [X(27 + lean), Y(shY + 10)]
      eL = [X(15 + lean), Y(shY + 8)]
      eR = [X(33 + lean), Y(shY + 8)]
    } else {
      hL = [X(14 + lean), Y(shY + 13 + p.arm * 0.6)]
      hR = [X(34 + lean), Y(shY + 13 - p.arm * 0.6)]
      eL = [X(13.5 + lean), Y(shY + 7 + p.arm * 0.3)]
      eR = [X(34.5 + lean), Y(shY + 7 - p.arm * 0.3)]
    }
    limb2(ctx, shL, eL, hL, 5, sleeveColor(L))
    limb2(ctx, shR, eR, hR, 5, shade(sleeveColor(L), 0.88))
    ell(ctx, hL[0], hL[1], 2.3, 2.3, L.skin)
    ell(ctx, hR[0], hR[1], 2.3, 2.3, shade(L.skin, 0.88))
    if (!up) {
      ell(ctx, hL[0], hL[1], 1.2, 1, L.mark)
    }
  }

  if (up) arms()
  torsoFront(ctx, X(24 + lean), shY, hipY, oy, L, up)
  if (!up) arms()
  head(ctx, X(24 + lean * 0.6), Y(headY), up ? 2 : 0, p, L)
}

function sleeveColor(L: Look) {
  if (L.style === 1) return L.shirt
  if (L.style === 4) return L.shirt
  return L.coat
}

function boot(ctx: Ctx, foot: Pt, side: boolean, color: string, k: number) {
  const c = shade(color, k)
  if (side) {
    rr(ctx, foot[0] - 3, foot[1] - 3, 7.5, 4.5, 1.5, c)
    rect(ctx, foot[0] - 3, foot[1] + 0.6, 7.5, 1.2, '#120c08')
  } else {
    rr(ctx, foot[0] - 3.2, foot[1] - 3.5, 6.4, 5, 1.6, c)
    rect(ctx, foot[0] - 3.2, foot[1] + 0.6, 6.4, 1, '#120c08')
    rect(ctx, foot[0] - 2, foot[1] - 3, 1.2, 1.5, shade(color, 1.6))
  }
}

function torsoFront(ctx: Ctx, cx: number, shY: number, hipY: number, oy: number, L: Look, back: boolean) {
  const top = oy + shY - 1
  const bot = oy + hipY + 1
  const coat = L.coat
  const long = L.style === 0 ? 6 : L.style === 3 ? 10 : L.style === 5 ? 12 : L.style === 4 ? 4 : L.style === 6 ? 15 : 0
  // Coat tails behind the legs-top.
  if (long) poly(ctx, [cx - 8.5, bot - 2, cx + 8.5, bot - 2, cx + 9.5, bot + long, cx - 9.5, bot + long], hgrad(ctx, cx - 9, cx + 9, shade(coat, 0.95)))
  if (L.style === 0 && !back) poly(ctx, [cx - 1.2, bot - 1, cx + 1.2, bot - 1, cx + 2, bot + long, cx - 2, bot + long], shade(coat, 0.45))
  // Torso body.
  const w = L.style === 2 ? 20 : 18
  poly(ctx, [cx - w / 2, top + 1, cx + w / 2, top + 1, cx + 7.5, bot, cx - 7.5, bot], hgrad(ctx, cx - w / 2, cx + w / 2, coat))
  rr(ctx, cx - w / 2 - 0.5, top, w + 1, 5, 2.5, hgrad(ctx, cx - w / 2, cx + w / 2, shade(coat, 1.05)))
  if (back) {
    if (L.backpack) {
      rr(ctx, cx - 6.5, top + 2, 13, 14, 2.5, hgrad(ctx, cx - 7, cx + 7, '#54402b'))
      rect(ctx, cx - 6.5, top + 7, 13, 1.3, '#2f2418')
      rr(ctx, cx - 4.5, top + 9, 9, 6, 1.5, hgrad(ctx, cx - 5, cx + 5, '#624c35'))
      rect(ctx, cx - 0.6, top + 10, 1.2, 2, '#a39a7a')
      rr(ctx, cx - 5.5, top - 1, 11, 3, 1.5, '#7a6a52')
    } else line(ctx, [cx, top + 3, cx, bot - 1], 0.8, shade(coat, 0.6))
    if (L.style === 2) ell(ctx, cx, top + 1, 7, 3.5, '#8a7a5a')
    if (L.style === 4) poly(ctx, [cx - 10, top, cx + 10, top, cx + 11, bot - 2, cx - 11, bot - 2], hgrad(ctx, cx - 11, cx + 11, coat))
    return
  }
  switch (L.style) {
    case 0: // work coat: lapels, shirt, buttons
      poly(ctx, [cx - 2.5, top + 1, cx + 2.5, top + 1, cx + 1.4, bot - 1, cx - 1.4, bot - 1], L.shirt)
      poly(ctx, [cx - 2.5, top + 1, cx - 6, top + 1, cx - 1.4, top + 9], shade(coat, 1.25))
      poly(ctx, [cx + 2.5, top + 1, cx + 6, top + 1, cx + 1.4, top + 9], shade(coat, 0.75))
      for (let i = 0; i < 3; i++) ell(ctx, cx + 3, top + 6 + i * 3.6, 0.7, 0.7, '#1a1410')
      rr(ctx, cx - 7, top + 9, 4, 3, 0.8, shade(coat, 0.8))
      break
    case 1: // wool vest over shirt
      poly(ctx, [cx - 3, top + 1, cx + 3, top + 1, cx, top + 7], L.shirt)
      line(ctx, [cx, top + 7, cx, bot - 1], 0.7, shade(coat, 0.5))
      for (let i = 0; i < 4; i++) ell(ctx, cx + 1.2, top + 8 + i * 2.6, 0.55, 0.55, '#c6a268')
      rect(ctx, cx - 2, top + 1, 4, 1.5, '#5a2a26')
      break
    case 2: // parka: fur trim, toggles
      ell(ctx, cx, top + 1.5, 9, 3.4, '#8a7a5a')
      ell(ctx, cx, top + 1, 7, 2.2, '#a39270')
      line(ctx, [cx, top + 4, cx, bot - 1], 1, shade(coat, 0.55))
      for (let i = 0; i < 3; i++) rect(ctx, cx - 2, top + 6 + i * 3.6, 4, 1, '#c9b78f')
      break
    case 3: // orderly smock
      line(ctx, [cx - 4, top + 2, cx - 4, bot + 8], 0.6, shade(coat, 0.75))
      ell(ctx, cx - 4, top + 5, 0.6, 0.6, '#6a6a62')
      ell(ctx, cx - 4, top + 9, 0.6, 0.6, '#6a6a62')
      ell(ctx, cx + 3, bot - 5, 2.5, 1.5, 'rgba(110,30,25,0.6)')
      break
    case 4: // nurse: white dress, red cape, apron
      rect(ctx, cx - 5, top + 5, 10, bot - top - 4, '#efeae0')
      rect(ctx, cx - 5, top + 5, 10, 1.2, '#cfc6b4')
      ell(ctx, cx + 2, bot - 3, 2, 1.4, 'rgba(120,20,20,0.55)')
      poly(ctx, [cx - 10, top, cx - 4.5, top, cx - 5.5, bot - 3, cx - 11, bot - 4], hgrad(ctx, cx - 11, cx - 4, coat))
      poly(ctx, [cx + 4.5, top, cx + 10, top, cx + 11, bot - 4, cx + 5.5, bot - 3], hgrad(ctx, cx + 4, cx + 11, coat, 0.9, 0.55))
      line(ctx, [cx - 3, top + 1, cx, top + 3, cx + 3, top + 1], 0.8, '#5a1a18')
      break
    case 5: // army greatcoat: double buttons, belt, epaulettes
      for (let i = 0; i < 3; i++) {
        ell(ctx, cx - 2.8, top + 5 + i * 3.6, 0.8, 0.8, '#b39a5a')
        ell(ctx, cx + 2.8, top + 5 + i * 3.6, 0.8, 0.8, '#b39a5a')
      }
      rect(ctx, cx - 9, top, 4, 1.6, shade(coat, 1.3))
      rect(ctx, cx + 5, top, 4, 1.6, shade(coat, 1.3))
      poly(ctx, [cx - 3, top + 1, cx + 3, top + 1, cx, top + 4], shade(coat, 0.55))
      break
  }
  // Belt.
  if (L.style !== 4 && L.style !== 2) {
    rect(ctx, cx - 7.6, bot - 3.5, 15.2, 2, '#2a1e14')
    rect(ctx, cx - 1.2, bot - 3.8, 2.4, 2.6, '#b39a5a')
  }
  if (L.backpack) {
    line(ctx, [cx - 6, top + 1, cx - 5, bot - 4], 1.6, '#3f3020')
    line(ctx, [cx + 6, top + 1, cx + 5, bot - 4], 1.6, '#3f3020')
  }
  if (L.scarf) {
    ell(ctx, cx, top + 1, 6.5, 2.8, '#7a2a24')
    ell(ctx, cx, top + 0.5, 5, 1.6, '#9a3a30')
    poly(ctx, [cx + 1, top + 2, cx + 4.5, top + 2, cx + 4, top + 12, cx + 1.5, top + 11], hgrad(ctx, cx + 1, cx + 5, '#8a3028'))
    for (let i = 0; i < 3; i++) rect(ctx, cx + 1.6 + i * 0.9, top + 11.5, 0.5, 1.5, '#5a1e1a')
  }
}

function torsoSide(ctx: Ctx, cx: number, shY: number, hipY: number, oy: number, L: Look) {
  const top = oy + shY - 1
  const bot = oy + hipY + 1
  const coat = L.coat
  const long = L.style === 0 ? 6 : L.style === 3 ? 10 : L.style === 5 ? 12 : L.style === 4 ? 4 : L.style === 6 ? 15 : 0
  if (long) poly(ctx, [cx - 5, bot - 2, cx + 5, bot - 2, cx + 6.5, bot + long, cx - 6, bot + long], hgrad(ctx, cx - 6, cx + 6, shade(coat, 0.92)))
  rr(ctx, cx - 5.5, top, 11, bot - top, 4, hgrad(ctx, cx - 6, cx + 6, coat, 0.8, 1.15))
  if (L.style === 4) {
    rect(ctx, cx + 1, top + 4, 4, bot - top - 4, '#efeae0')
    poly(ctx, [cx - 6, top, cx + 2, top, cx, bot - 4, cx - 7, bot - 5], hgrad(ctx, cx - 7, cx + 2, coat))
  }
  if (L.style === 1) rect(ctx, cx + 2, top + 1, 3, bot - top - 2, L.shirt)
  if (L.style === 2) ell(ctx, cx - 1, top + 1, 6, 3, '#8a7a5a')
  if (L.style !== 4 && L.style !== 2) rect(ctx, cx - 5.5, bot - 3.5, 11, 2, '#2a1e14')
  if (L.scarf) {
    ell(ctx, cx + 0.5, top + 1, 5, 2.4, '#8a3028')
    poly(ctx, [cx + 2, top + 2, cx + 5, top + 2, cx + 6, top + 9, cx + 3.5, top + 9], '#7a2a24')
  }
}

function head(ctx: Ctx, cx: number, cy: number, view: 0 | 1 | 2, p: Pose, L: Look) {
  const skin = L.skin
  const skinD = shade(skin, 0.74)
  // Neck.
  rect(ctx, cx - 2.2, cy + 5, 4.4, 4, skinD)
  // Hair mass behind the head (long styles).
  if (L.hat !== 3) hairBack(ctx, cx, cy, view, L)
  // Skull.
  if (view === 1) {
    ell(ctx, cx, cy, 6.2, 7, hgrad(ctx, cx - 6, cx + 6, skin, 0.8, 1.1))
    ell(ctx, cx + 5.6, cy + 0.8, 1.3, 1.6, skin) // nose
    ell(ctx, cx - 1.5, cy + 0.5, 1.4, 2, skinD) // ear
  } else {
    ell(ctx, cx, cy, 6.3, 7.2, hgrad(ctx, cx - 6.5, cx + 6.5, skin))
    if (view === 0) {
      ell(ctx, cx - 6.2, cy + 0.6, 1.2, 1.9, skinD)
      ell(ctx, cx + 6.2, cy + 0.6, 1.2, 1.9, skinD)
    }
  }
  if (view === 0) face(ctx, cx, cy, p, L)
  if (view === 1) {
    // Profile features.
    ell(ctx, cx + 3.2, cy - 0.6, 1.1, 1, '#f4efe6')
    ell(ctx, cx + 3.6, cy - 0.6, 0.6, 0.7, p.glow ? '#ff3a2a' : '#1a1210')
    line(ctx, [cx + 2, cy - 2.6, cx + 4.6, cy - 2.4], 0.8, shade(L.hair, 0.8))
    line(ctx, [cx + 3.6, cy + 3.7, cx + 5, cy + 3.4], 0.6, '#6a3a30')
    beard(ctx, cx + 1.5, cy, 1, L)
  }
  hairFront(ctx, cx, cy, view, L)
  headwear(ctx, cx, cy, view, L)
}

function face(ctx: Ctx, cx: number, cy: number, p: Pose, L: Look) {
  const eyeY = cy - 0.4
  // Cheek shade and brow ridge.
  ell(ctx, cx + 3.2, cy + 2.6, 2.4, 1.6, 'rgba(0,0,0,0.12)')
  for (const s of [-1, 1]) {
    ell(ctx, cx + s * 2.4, eyeY, 1.35, 1.05, '#f1ece2')
    ell(ctx, cx + s * 2.4 + 0.2, eyeY + 0.1, 0.75, 0.85, p.glow ? '#ff2a1a' : '#21160f')
    if (p.glow) ell(ctx, cx + s * 2.4, eyeY, 2.2, 2, 'rgba(255,40,30,0.35)')
    line(ctx, [cx + s * 1.2, eyeY - 2, cx + s * 3.6, eyeY - 2.3], 0.9, shade(L.hair, 0.85))
  }
  // Nose and mouth.
  line(ctx, [cx + 0.5, eyeY + 0.5, cx + 0.8, eyeY + 3.2, cx - 0.4, eyeY + 3.5], 0.6, shade(L.skin, 0.62))
  line(ctx, [cx - 1.6, cy + 4.3, cx + 1.6, cy + 4.3], 0.7, p.glow ? '#3a0606' : '#6a3a30')
  if (L.scar === 1) line(ctx, [cx + 3.2, eyeY - 3.4, cx + 2.2, eyeY - 0.8], 0.6, '#d08c80')
  if (L.scar === 2) line(ctx, [cx + 2.2, cy + 1.6, cx + 4.8, cy + 3.8], 0.7, '#c47a6e')
  if (L.scar === 3) for (let i = -1; i <= 1; i++) line(ctx, [cx + i * 0.9, cy + 3.4, cx + i * 0.9, cy + 5.2], 0.5, '#3a1a14')
  beard(ctx, cx, cy, 0, L)
  if (L.glasses) {
    ctx.strokeStyle = L.glasses === 1 ? '#c6a268' : '#9a9a92'
    ctx.lineWidth = 0.7
    for (const s of [-1, 1]) {
      ctx.beginPath()
      if (L.glasses === 1) ctx.arc(cx + s * 2.4, eyeY, 1.9, 0, Math.PI * 2)
      else ctx.rect(cx + s * 2.4 - 1.9, eyeY - 0.6, 3.8, 1.8)
      ctx.stroke()
    }
    line(ctx, [cx - 0.5, eyeY - 0.3, cx + 0.5, eyeY - 0.3], 0.6, '#9a8a62')
    ell(ctx, cx - 3, eyeY - 0.8, 0.5, 0.3, 'rgba(255,255,255,0.6)')
  }
}

function beard(ctx: Ctx, cx: number, cy: number, view: 0 | 1, L: Look) {
  if (!L.beard) return
  const c = L.hair
  if (L.beard === 1) {
    ctx.fillStyle = 'rgba(30,22,16,0.32)'
    ctx.beginPath()
    ctx.ellipse(cx, cy + 3.8, view ? 3.5 : 5, 3, 0, 0, Math.PI)
    ctx.fill()
  } else if (L.beard === 2) {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.ellipse(cx, cy + 3.5, view ? 4 : 5.6, 4.2, 0, 0, Math.PI)
    ctx.fill()
    ell(ctx, cx, cy + 3, 2, 0.8, shade(c, 0.7))
    line(ctx, [cx - 1.5, cy + 4.2, cx + 1.5, cy + 4.2], 0.6, '#3a1a14')
  } else {
    line(ctx, [cx - 2.6, cy + 3.4, cx, cy + 2.8, cx + 2.6, cy + 3.4], 1.3, c)
  }
}

function hairBack(ctx: Ctx, cx: number, cy: number, view: 0 | 1 | 2, L: Look) {
  const h = L.hair
  if (L.hairStyle === 2) {
    if (view === 1) poly(ctx, [cx - 6, cy - 3, cx + 1, cy - 2, cx - 1, cy + 11, cx - 7, cy + 12], shade(h, 0.85))
    else rr(ctx, cx - 7.2, cy - 4, 14.4, 15, 5, shade(h, 0.8))
  }
  if (L.hairStyle === 6 && view !== 0) poly(ctx, [cx - 2, cy + 3, cx + 1, cy + 3, cx + 0.5, cy + 16, cx - 1.5, cy + 16], shade(h, 0.85))
}

function hairFront(ctx: Ctx, cx: number, cy: number, view: 0 | 1 | 2, L: Look) {
  if (L.hat === 3) return
  const h = L.hair
  const hd = shade(h, 0.72)
  const hl = shade(h, 1.35)
  const cap = (depth: number) => {
    ctx.fillStyle = h
    ctx.beginPath()
    ctx.ellipse(cx, cy - 1.5, 6.6, 6.4, 0, Math.PI, Math.PI * 2)
    ctx.lineTo(cx + 6.6, cy - 1.5 + depth)
    ctx.lineTo(cx - 6.6, cy - 1.5 + depth)
    ctx.closePath()
    ctx.fill()
  }
  if (view === 2) {
    if (L.hairStyle === 3) {
      ell(ctx, cx, cy, 6.3, 7.2, shade(L.skin, 0.82))
      return
    }
    ell(ctx, cx, cy - 0.5, 6.6, 7.4, h)
    line(ctx, [cx - 3, cy - 5, cx - 2, cy + 3], 0.7, hd)
    line(ctx, [cx + 2, cy - 5, cx + 3, cy + 3], 0.7, hd)
    if (L.hairStyle === 4) ell(ctx, cx, cy + 6, 1.8, 3, hd)
    if (L.hairStyle === 5) ell(ctx, cx, cy - 2, 3, 2.6, hd)
    if (L.hairStyle === 6) for (let i = 0; i < 5; i++) ell(ctx, cx, cy + 6 + i * 2.2, 1.6, 1.2, i % 2 ? hd : h)
    return
  }
  switch (L.hairStyle) {
    case 0:
      cap(1.2)
      break
    case 1:
      cap(1.5)
      poly(ctx, [cx - 6.6, cy - 2, cx + 1, cy - 7.5, cx + 6.6, cy - 3, cx + 6.6, cy - 0.5, cx + 2, cy - 4, cx - 6.4, cy + 1.5], h)
      line(ctx, [cx - 2, cy - 7, cx - 1.6, cy - 4], 0.6, hd)
      break
    case 2:
      cap(2)
      if (view === 0) {
        poly(ctx, [cx - 6.8, cy - 2, cx - 4.5, cy - 2, cx - 5.5, cy + 9, cx - 7.6, cy + 10], h)
        poly(ctx, [cx + 4.5, cy - 2, cx + 6.8, cy - 2, cx + 7.6, cy + 10, cx + 5.5, cy + 9], hd)
      }
      break
    case 3:
      ell(ctx, cx, cy - 2.6, 6, 4.2, 'rgba(30,24,18,0.3)')
      break
    case 4:
      cap(1.4)
      if (view === 1) ell(ctx, cx - 6.5, cy + 1, 2, 3.5, hd)
      break
    case 5:
      cap(1.6)
      ell(ctx, view === 1 ? cx - 4.5 : cx, cy - 7.2, 3, 2.4, hd)
      ell(ctx, view === 1 ? cx - 4.8 : cx - 0.5, cy - 7.6, 1.6, 1, hl)
      break
    case 6:
      cap(1.8)
      if (view === 0) for (let i = 0; i < 6; i++) ell(ctx, cx + 5.2 + (i % 2) * 0.6, cy + 2 + i * 2.2, 1.6, 1.2, i % 2 ? hd : h)
      break
  }
  ell(ctx, cx - 2.6, cy - 6, 1.8, 0.8, hl)
}

function headwear(ctx: Ctx, cx: number, cy: number, view: 0 | 1 | 2, L: Look) {
  if (L.hat === 1) {
    ell(ctx, cx, cy - 4.5, 7.2, 3.6, '#4a4038')
    ell(ctx, cx, cy - 5.4, 6, 2.4, '#5a4e44')
    if (view !== 2) ell(ctx, view === 1 ? cx + 5 : cx, cy - 2.6, view === 1 ? 3.5 : 6.5, 1.6, '#3a322c')
  } else if (L.hat === 2) {
    ctx.fillStyle = '#b39a4a'
    ctx.beginPath()
    ctx.ellipse(cx, cy - 2.5, 7.2, 6.6, 0, Math.PI, Math.PI * 2)
    ctx.fill()
    rect(ctx, cx - 7.8, cy - 2.8, 15.6, 1.8, '#8a7638')
    if (view !== 2) {
      ell(ctx, view === 1 ? cx + 5.5 : cx, cy - 5.4, 2, 1.8, '#fff2b0')
      ell(ctx, view === 1 ? cx + 5.5 : cx, cy - 5.4, 3.4, 3, 'rgba(255,240,170,0.35)')
    }
  } else if (L.hat === 3) {
    ctx.fillStyle = shade(L.coat, 0.85)
    ctx.beginPath()
    ctx.ellipse(cx, cy - 0.5, 8, 8.6, 0, Math.PI * 0.95, Math.PI * 2.05)
    ctx.lineTo(cx + 7.5, cy + 8)
    ctx.lineTo(cx - 7.5, cy + 8)
    ctx.closePath()
    ctx.fill()
    if (view === 2) ell(ctx, cx, cy, 7.4, 8, shade(L.coat, 0.78))
    else if (view === 0) rr(ctx, cx - 5.4, cy - 4, 10.8, 11, 4, 'rgba(0,0,0,0)')
  } else if (L.hat === 4) {
    rr(ctx, cx - 5, cy - 9, 10, 4.5, 1.2, '#f0ebe0')
    rect(ctx, cx - 5, cy - 6, 10, 1, '#cfc6b4')
    if (view === 0) {
      rect(ctx, cx - 0.6, cy - 8.6, 1.2, 3, '#b43a32')
      rect(ctx, cx - 1.6, cy - 7.6, 3.2, 1, '#b43a32')
    }
  }
  if (view === 2) return
  const fx = view === 1 ? cx + 2.5 : cx
  if (L.mask === 1) {
    rr(ctx, fx - (view === 1 ? 2 : 5), cy - 2.6, view === 1 ? 6 : 10, 8, 3, '#3d403c')
    for (const s of view === 1 ? [1] : [-1, 1]) {
      ell(ctx, fx + s * (view === 1 ? 1.5 : 2.4), cy - 0.4, 1.6, 1.4, '#9fb7b0')
      ell(ctx, fx + s * (view === 1 ? 1.5 : 2.4) - 0.4, cy - 0.8, 0.5, 0.4, '#e8f4f0')
    }
    ell(ctx, fx + (view === 1 ? 3 : 0), cy + 5, 2.6, 2.4, '#2a2c29')
    ell(ctx, fx + (view === 1 ? 3 : 0), cy + 5, 1.4, 1.2, '#4a4c48')
  } else if (L.mask === 2) {
    rr(ctx, fx - (view === 1 ? 1 : 5.6), cy + 1.4, view === 1 ? 6 : 11.2, 4.8, 1.6, '#a39a86')
    line(ctx, [fx - 4, cy + 3.5, fx + 4, cy + 3.5], 0.5, '#7a7262')
  } else if (L.mask === 3) {
    rr(ctx, fx - (view === 1 ? 1 : 5.5), cy - 3.8, view === 1 ? 6 : 11, 5, 2, '#ece6d8')
    for (const s of view === 1 ? [1] : [-1, 1]) ell(ctx, fx + s * 2.4, cy - 1.2, 1, 0.8, '#0d0b0a')
    line(ctx, [fx - 3, cy - 3, fx + 3, cy - 3.2], 0.4, '#b9b0a0')
  }
}

export function buildPlayerSheet(sheetId: string, appearance: Appearance): HTMLCanvasElement {
  const L = lookFrom(appearance)
  const set = PLAYER_ANIMS
  const F = PLAYER_FRAME
  const [c, ctx] = canvas(maxFrames(set) * F.w, rowCount(set) * F.h)
  const layout = rowLayout(set)
  for (const [name, def] of Object.entries(set.animations)) {
    const dirs: (0 | 1 | 2)[] = def.directional ? [0, 1, 2] : [0]
    for (const dir of dirs) {
      for (let f = 0; f < def.frames; f++) {
        const ox = f * F.w
        const oy = (layout[name] + (def.directional ? dir : 0)) * F.h
        ctx.save()
        ctx.beginPath()
        ctx.rect(ox, oy, F.w, F.h)
        ctx.clip()
        drawSurvivor(ctx, ox, oy, dir, poseFor(name, f, def.frames), L)
        ctx.restore()
        outline(ctx, ox, oy, F.w, F.h)
      }
    }
  }
  registerSheet(sheetId, c, F, set, CHAR_SCALE)
  return c
}

// Keep a reference so tree-shaking does not drop the limb helper used by enemies.
export { limb }
