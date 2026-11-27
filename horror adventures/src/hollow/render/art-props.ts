// Hi-res props (2 source px per world unit): structures, containers, resource
// nodes, set dressing, held weapons, item icons and the faces of walls.

import { ITEMS } from '../content/items'
import { T } from '../engine/grid'
import { setImage } from './sprites'
import { buildPropsExtra } from './art-props2'
import { buildPropsV4 } from './art-props3'
import { canvas, ell, hgrad, limb, line, outline, poly, rect, rgrad, rr, shade, speckle, vgrad, type Ctx } from './paint'

const K = 2

function prop(id: string, w: number, h: number, paint: (c: Ctx) => void, doOutline = true) {
  const [cv, ctx] = canvas(w * K, h * K)
  ctx.scale(K, K)
  paint(ctx)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  if (doOutline) outline(ctx, 0, 0, w * K, h * K)
  setImage(id, cv, K)
}

const wood = '#6e5236'
const woodD = '#3e2c1c'
const metal = '#6a6a64'
const rust = '#7a4a2e'

function planks(c: Ctx, x: number, y: number, w: number, h: number, color = wood, n = 4) {
  rect(c, x, y, w, h, hgrad(c, x, x + w, color))
  for (let i = 1; i < n; i++) line(c, [x + (w / n) * i, y, x + (w / n) * i, y + h], 0.5, shade(color, 0.55))
  speckle(c, x, y, w, h, Math.round(w * h * 0.06), shade(color, 0.7), Math.round(x + y))
}

export function buildPropsHD() {
  // ——— Structures (16×22 world) ———
  prop('s_barricade', 16, 22, (c) => {
    line(c, [2, 8, 14, 20], 2.4, woodD)
    line(c, [14, 8, 2, 20], 2.4, woodD)
    planks(c, 0.5, 10, 15, 3.5, wood, 1)
    planks(c, 0.5, 15, 15, 3.5, shade(wood, 0.9), 1)
    for (const [x, y] of [[2, 11], [13, 11], [2, 16], [13, 16]]) ell(c, x, y + 1.6, 0.6, 0.6, '#b9b5aa')
  })
  prop('s_wall', 16, 22, (c) => {
    planks(c, 0, 3, 16, 19, wood, 4)
    rr(c, 1, 7, 14, 5, 1, hgrad(c, 1, 15, metal))
    rr(c, 1, 14, 14, 5, 1, hgrad(c, 1, 15, shade(metal, 0.85)))
    for (const [x, y] of [[2.5, 8.5], [13.5, 8.5], [2.5, 15.5], [13.5, 15.5]]) ell(c, x, y, 0.7, 0.7, '#2a2826')
    rect(c, 0, 3, 16, 1, shade(wood, 1.3))
    speckle(c, 1, 7, 14, 12, 14, rust, 4)
  })
  prop('s_stonewall', 16, 22, (c) => {
    rect(c, 0, 2, 16, 20, '#5a5852')
    for (let r = 0; r < 5; r++) for (let i = 0; i < 3; i++) rr(c, (r % 2 ? -3 : 0) + i * 6.5, 2.3 + r * 4, 6, 3.6, 1, hgrad(c, i * 6.5, i * 6.5 + 6, '#77756d'))
  })
  prop('s_gate', 16, 22, (c) => {
    rect(c, 0, 3, 16, 2, '#4a4844')
    rect(c, 0, 19, 16, 2, '#4a4844')
    for (let x = 1; x < 16; x += 2.5) {
      line(c, [x, 3, x, 21], 1.2, '#5e5c56')
      poly(c, [x - 1, 3, x + 1, 3, x, 0.5], '#6a6862')
    }
    rr(c, 6.5, 10, 3, 3.5, 0.8, '#a39a7a')
  })
  prop('s_gate_open', 16, 22, (c) => {
    rect(c, 0, 3, 2.5, 18, '#4a4844')
    rect(c, 13.5, 3, 2.5, 18, '#4a4844')
  })
  prop('s_spikes', 16, 16, (c) => {
    rr(c, 1, 10, 14, 4, 1, woodD)
    for (let x = 2.5; x < 15; x += 2.4) poly(c, [x - 1, 11, x + 1, 11, x, 3 + (x % 2)], hgrad(c, x - 1, x + 1, '#a8a8a0'))
    speckle(c, 2, 4, 12, 7, 8, '#6a1a14', 2)
  })
  prop('s_beartrap', 16, 16, (c) => {
    ell(c, 8, 9, 6.5, 3.2, '#4a4640')
    ell(c, 8, 9, 4.6, 2, '#2a2826')
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2
      poly(c, [8 + Math.cos(a) * 4.6, 9 + Math.sin(a) * 2.2, 8 + Math.cos(a + 0.2) * 4.6, 9 + Math.sin(a + 0.2) * 2.2, 8 + Math.cos(a + 0.1) * 6.6, 9 + Math.sin(a + 0.1) * 3.4 - 1.5], '#b0aca0')
    }
    line(c, [14, 9, 16, 11], 0.8, '#6a6a62')
  })
  prop('s_flametrap', 16, 16, (c) => {
    rr(c, 2, 6, 12, 8, 1.5, hgrad(c, 2, 14, '#4a3a30'))
    ell(c, 8, 9, 3.5, 1.6, '#120c08')
    ell(c, 8, 9, 1.2, 0.6, '#ffb050')
    line(c, [3, 12, 13, 12], 0.6, '#b45a3f')
  })
  prop('s_turret', 16, 22, (c) => {
    poly(c, [3, 21, 13, 21, 11, 13, 5, 13], hgrad(c, 3, 13, '#3f4440'))
    rr(c, 4, 9, 8, 6, 2, rgrad(c, 8, 12, 5, '#6a706a', '#2c302d'))
    ell(c, 8, 12, 1.2, 1.2, '#e0c070')
    rr(c, 1.5, 19.5, 13, 2, 1, '#22261f')
    rect(c, 2, 15, 2, 3, '#c6a268')
  })
  prop('s_soulturret', 16, 22, (c) => {
    poly(c, [3, 21, 13, 21, 11, 12, 5, 12], hgrad(c, 3, 13, '#3a2c44'))
    ell(c, 8, 10, 4, 4, rgrad(c, 8, 10, 4, '#e0c8ff', '#5a3f70'))
    for (let i = 0; i < 4; i++) line(c, [4 + i * 2.6, 13, 3.5 + i * 2.8, 20], 0.5, '#ddd3bb')
  })
  prop('s_floodlight', 16, 22, (c) => {
    line(c, [8, 6, 8, 21], 1.6, '#4a4842')
    line(c, [4, 21, 8, 17, 12, 21], 1.2, '#3a3832')
    rr(c, 3, 1.5, 10, 6, 1.5, hgrad(c, 3, 13, '#6a6860'))
    rr(c, 4, 2.5, 8, 4, 1, '#fff8d0')
  })
  prop('s_brazier', 16, 18, (c) => {
    line(c, [4, 17, 6, 11], 1.2, '#2a2018')
    line(c, [12, 17, 10, 11], 1.2, '#2a2018')
    poly(c, [2, 7, 14, 7, 12, 12, 4, 12], hgrad(c, 2, 14, '#4a3a2a'))
    ell(c, 8, 7, 6, 1.8, '#2a1a10')
    for (let i = 0; i < 4; i++) ell(c, 5 + i * 2, 6.6, 1.2, 0.8, '#5a3a1a')
  })
  prop('s_workbench', 16, 18, (c) => {
    rect(c, 1.5, 9, 1.8, 9, woodD)
    rect(c, 12.7, 9, 1.8, 9, woodD)
    planks(c, 0, 6, 16, 4, wood, 3)
    rect(c, 0, 6, 16, 0.8, shade(wood, 1.35))
    rr(c, 2, 3.5, 4, 2.5, 0.5, '#8d8f88')
    line(c, [9, 5.8, 9, 2], 0.8, '#5a4030')
    rr(c, 8, 1, 3, 1.6, 0.4, '#9a9a92')
    line(c, [11, 5.6, 15, 4.5], 0.7, '#c9c5ba')
    rect(c, 4, 12, 8, 1.2, woodD)
  })
  prop('s_medstation', 16, 18, (c) => {
    rr(c, 1, 6, 14, 11, 1, hgrad(c, 1, 15, '#d8d0c0'))
    rect(c, 1, 6, 14, 1, '#f0eadc')
    rect(c, 6.5, 8, 3, 7, '#b43a32')
    rect(c, 4.5, 10, 7, 3, '#b43a32')
    rr(c, 3, 3, 4, 3, 0.6, '#9fb7b0')
  })
  prop('s_ritualcircle', 16, 16, (c) => {
    c.strokeStyle = '#d6ccb4'
    c.lineWidth = 0.7
    c.beginPath()
    c.arc(8, 8, 6.5, 0, Math.PI * 2)
    c.stroke()
    c.beginPath()
    c.arc(8, 8, 4.5, 0, Math.PI * 2)
    c.stroke()
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2
      const b = ((i + 2) / 5) * Math.PI * 2 - Math.PI / 2
      line(c, [8 + Math.cos(a) * 6.5, 8 + Math.sin(a) * 6.5, 8 + Math.cos(b) * 6.5, 8 + Math.sin(b) * 6.5], 0.5, '#8b6bb0')
    }
    ell(c, 8, 8, 1.4, 1.4, '#ddd3bb')
  }, false)
  prop('s_ward', 16, 22, (c) => {
    line(c, [8, 5, 8, 21], 1.6, '#ddd3bb')
    line(c, [4, 9, 12, 9], 1.4, '#ddd3bb')
    ell(c, 8, 4, 2.8, 2.6, '#e6dcc6')
    ell(c, 7, 4, 0.6, 0.7, '#2a1a30')
    ell(c, 9, 4, 0.6, 0.7, '#2a1a30')
    for (let i = 0; i < 4; i++) line(c, [5 + i * 2, 10, 4.6 + i * 2.2, 14], 0.5, '#8b6bb0')
    rr(c, 4, 19.5, 8, 2, 1, '#6f4f8a')
  })
  prop('s_chest', 16, 16, (c) => {
    rr(c, 2, 5, 12, 9, 1.2, hgrad(c, 2, 14, '#6b4b2a'))
    rr(c, 2, 4, 12, 4, 1.5, hgrad(c, 2, 14, '#7d5a34'))
    rect(c, 2, 8, 12, 0.8, '#2a1a0c')
    rect(c, 4, 4, 1, 10, '#4a4a46')
    rect(c, 11, 4, 1, 10, '#4a4a46')
    rr(c, 7, 7.4, 2, 2.4, 0.4, '#c6a268')
  })
  prop('s_bedroll', 16, 16, (c) => {
    rr(c, 1, 5, 14, 8, 2, hgrad(c, 1, 15, '#7d6a55'))
    rr(c, 1, 5, 4, 8, 2, '#b0a690')
    for (let i = 0; i < 3; i++) line(c, [6 + i * 3, 5.5, 6 + i * 3, 12.5], 0.5, '#5d4a35')
  })
  prop('s_alarm', 16, 22, (c) => {
    line(c, [8, 6, 8, 21], 1.6, woodD)
    line(c, [3, 5, 13, 5], 1.4, woodD)
    poly(c, [5, 7, 11, 7, 12, 12, 4, 12], rgrad(c, 8, 9, 5, '#d0b070', '#7a6a30'))
    ell(c, 8, 12.5, 1, 1, '#4a3a20')
  })
  prop('s_hearth', 16, 18, (c) => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      rr(c, 6.2 + Math.cos(a) * 6, 9.4 + Math.sin(a) * 3.8, 3.6, 3, 1, hgrad(c, 0, 16, i % 2 ? '#6a6862' : '#55534d'))
    }
    ell(c, 8, 11, 5.4, 2.6, '#1a0e08')
    line(c, [4, 11, 12, 10], 1.4, '#3a2414')
    line(c, [5, 10, 11, 12], 1.4, '#4a2e18')
  })

  // ——— Containers ———
  prop('c_locker', 16, 24, (c) => {
    rr(c, 2.5, 2, 11, 21, 1, hgrad(c, 2, 14, '#4f5a55'))
    line(c, [8, 2, 8, 23], 0.6, '#2a312e')
    for (const x of [3.5, 9]) for (let i = 0; i < 3; i++) line(c, [x, 4 + i * 1.4, x + 3.5, 4 + i * 1.4], 0.5, '#2a312e')
    rect(c, 6.6, 11, 0.8, 2.4, '#b9b5aa')
    rect(c, 8.6, 11, 0.8, 2.4, '#b9b5aa')
    speckle(c, 3, 3, 10, 19, 20, rust, 5)
  })
  prop('c_crate', 16, 16, (c) => {
    planks(c, 2, 4, 12, 10, wood, 3)
    rect(c, 2, 4, 12, 1, shade(wood, 1.3))
    line(c, [2, 4, 14, 14], 1, woodD)
    rect(c, 2, 4, 1, 10, woodD)
    rect(c, 13, 4, 1, 10, woodD)
  })
  prop('c_cabinet', 16, 22, (c) => {
    rr(c, 3, 2, 10, 19, 1, hgrad(c, 3, 13, '#5a5248'))
    for (let i = 0; i < 3; i++) {
      rect(c, 3.5, 3 + i * 6, 9, 5.5, shade('#5a5248', 1.1))
      rr(c, 6.5, 5 + i * 6, 3, 1.2, 0.4, '#a39a7a')
    }
  })
  prop('c_desk', 16, 16, (c) => {
    rect(c, 2, 10, 1.6, 5, woodD)
    rect(c, 12.4, 10, 1.6, 5, woodD)
    planks(c, 1, 5.5, 14, 5, '#5a4330', 2)
    rect(c, 1, 5.5, 14, 0.8, '#7a5b40')
    rect(c, 3, 4.6, 5, 1.2, '#e8e0cc')
    line(c, [10, 5, 12, 4], 0.6, '#1a1410')
    ell(c, 12.5, 4.6, 1.3, 0.8, '#7a1a14')
  })
  prop('c_corpse', 18, 14, (c) => {
    ell(c, 9, 10, 8, 3, 'rgba(90,10,10,0.6)')
    rr(c, 3, 6, 11, 5, 2, hgrad(c, 3, 14, '#3d4a42'))
    ell(c, 3, 8, 2.6, 2.4, '#b9a48a')
    ell(c, 2.4, 7.4, 1.6, 1.4, '#2a1e16')
    limb(c, 6, 7, 9, 3.5, 1.6, '#3d4a42')
    ell(c, 9.4, 3.2, 1, 1, '#b9a48a')
    rr(c, 13, 7, 4, 3, 1, '#2b2119')
    speckle(c, 4, 6, 10, 5, 10, '#5a0a0a', 6)
  })
  prop('c_bed', 16, 16, (c) => {
    rr(c, 1, 2, 14, 12, 1, '#6a6a62')
    rr(c, 1.5, 3, 13, 10, 1, hgrad(c, 1, 15, '#c9c2b0'))
    rr(c, 2, 3.5, 4, 9, 1, '#e3dac6')
    ell(c, 10, 9, 3, 2, 'rgba(110,30,25,0.75)')
    line(c, [6, 4, 14, 5], 0.4, '#9a9282')
  })
  prop('c_cart', 16, 16, (c) => {
    rr(c, 2, 5, 12, 6, 1, hgrad(c, 2, 14, '#9aa29c'))
    rect(c, 2, 5, 12, 1, '#c3cbc5')
    ell(c, 4, 13, 1.6, 1.6, '#2a2a2a')
    ell(c, 12, 13, 1.6, 1.6, '#2a2a2a')
    rr(c, 4, 3, 3, 2, 0.4, '#b43a32')
    rr(c, 8, 3.4, 2, 1.6, 0.4, '#9fb7b0')
  })

  // ——— Resource nodes ———
  prop('n_deadtree', 22, 30, (c) => {
    poly(c, [8, 30, 14, 30, 12.5, 8, 9.5, 8], hgrad(c, 8, 14, '#3a2c20'))
    line(c, [11, 12, 4, 6, 2, 1], 1.6, '#3a2c20')
    line(c, [11, 10, 17, 4, 20, 5], 1.4, '#3a2c20')
    line(c, [11, 16, 18, 13], 1.2, '#3a2c20')
    line(c, [11, 9, 11, 1], 1.2, '#3a2c20')
    line(c, [9.5, 14, 10, 26], 0.5, '#5a4632')
  })
  prop('n_fence', 16, 16, (c) => {
    planks(c, 0.5, 6, 15, 2.2, '#5a4330', 1)
    planks(c, 2, 10.5, 10, 2.2, '#4a3824', 1)
    rect(c, 2, 2, 2, 13, '#3e2e20')
    rect(c, 12, 4, 2, 11, '#3e2e20')
    poly(c, [2, 2, 4, 2, 3, 0.5], '#3e2e20')
  })
  prop('n_scrap', 16, 14, (c) => {
    poly(c, [1, 13, 15, 13, 13, 7, 9, 5, 4, 6], '#55534c')
    rr(c, 3, 4, 6, 4, 0.6, hgrad(c, 3, 9, '#8d8f88'))
    poly(c, [9, 6, 14, 5, 13, 9, 9, 9], rust)
    line(c, [2, 11, 8, 9], 0.8, '#9a9a92')
    ell(c, 12, 11, 1.6, 1.6, '#3a3a36')
  })
  prop('n_stone', 16, 14, (c) => {
    poly(c, [1, 13, 15, 13, 14, 6, 10, 2.5, 4, 3.5, 2, 7], hgrad(c, 1, 15, '#7a786f'))
    line(c, [9, 5, 8, 10, 11, 12], 0.6, '#5a4a3a')
    speckle(c, 3, 4, 10, 8, 10, '#5c5a52', 3)
  })
  prop('n_bones', 16, 14, (c) => {
    line(c, [3, 9, 13, 8], 1.2, '#ddd3bb')
    ell(c, 3, 9, 1, 1, '#ddd3bb')
    ell(c, 13, 8, 1, 1, '#ddd3bb')
    ell(c, 9, 11, 2.6, 2, '#cfc6b0')
    ell(c, 8.2, 11, 0.6, 0.6, '#1a1210')
    ell(c, 9.8, 11, 0.6, 0.6, '#1a1210')
    for (let i = 0; i < 3; i++) line(c, [5 + i * 2, 5, 6 + i * 2, 8], 0.7, '#ddd3bb')
  })

  // ——— Specials ———
  prop('sp_note', 10, 10, (c) => {
    poly(c, [1, 3, 8, 1.5, 9, 7, 2, 8.5], '#e3dac6')
    for (let i = 0; i < 3; i++) line(c, [2.5, 4 + i * 1.4, 7.5, 3 + i * 1.4], 0.4, '#6a665c')
  })
  prop('sp_radio', 12, 12, (c) => {
    rr(c, 1, 4, 10, 7, 1.2, hgrad(c, 1, 11, '#5a4430'))
    rr(c, 2, 5, 5, 5, 0.8, '#2a2018')
    for (let i = 0; i < 3; i++) line(c, [2.5, 6 + i * 1.4, 6.5, 6 + i * 1.4], 0.4, '#6a5a40')
    ell(c, 8.8, 6.5, 1.1, 1.1, '#c6a268')
    ell(c, 8.8, 9, 0.8, 0.8, '#c6a268')
    line(c, [9, 4, 11, 0.5], 0.5, '#9a9a92')
  })
  prop('sp_generator', 20, 20, (c) => {
    rr(c, 1, 6, 18, 12, 1.5, hgrad(c, 1, 19, '#4f5550'))
    rect(c, 1, 6, 18, 1.5, '#6a706a')
    ell(c, 6, 12, 3.4, 3.4, rgrad(c, 6, 12, 3.4, '#4a4e4a', '#1c1e1c'))
    for (let i = 0; i < 6; i++) line(c, [6, 12, 6 + Math.cos(i) * 3, 12 + Math.sin(i) * 3], 0.4, '#5a5e5a')
    rr(c, 11, 9, 6, 2, 0.5, '#b45a3f')
    rr(c, 11, 12.5, 6, 1.2, 0.4, '#c6a268')
    rect(c, 15, 1, 2, 6, '#3a3a3a')
    speckle(c, 2, 7, 16, 10, 16, rust, 7)
  })
  prop('sp_shrine', 16, 26, (c) => {
    poly(c, [3, 25, 13, 25, 12, 6, 8, 2, 4, 6], hgrad(c, 3, 13, '#5f5d57'))
    line(c, [8, 8, 8, 18], 1.1, '#e0b868')
    line(c, [5, 12, 11, 12], 1.1, '#e0b868')
    ell(c, 8, 12, 2.4, 2.4, 'rgba(230,190,110,0.35)')
    rr(c, 1.5, 23, 13, 2.5, 1, '#3e3d38')
  })
  prop('sp_remains', 22, 14, (c) => {
    poly(c, [2, 12, 9, 4, 12, 12], rgrad(c, 7, 8, 6, '#c69a58', '#6a5030'))
    poly(c, [11, 12, 16, 6, 20, 12], rgrad(c, 15, 9, 5, '#a8844a', '#5a4428'))
    ell(c, 8, 4, 3, 2, '#34261f')
    ell(c, 15, 7, 1.4, 1, '#c6a268')
  })

  // ——— Held weapons, pointing right, grip at the left (world px) ———
  const wpn = (id: string, w: number, paint: (c: Ctx) => void) => prop(`wpn_${id}`, w, 6, paint)
  wpn('pipe', 15, (c) => {
    rr(c, 0, 2, 15, 2, 1, hgrad(c, 0, 15, '#7a6050'))
    rect(c, 13, 1.5, 2, 3, '#5a4436')
  })
  wpn('axe', 17, (c) => {
    line(c, [0, 3, 13, 3], 1.3, '#6a4a2a')
    poly(c, [11, 0.5, 15, 0, 17, 3, 15, 6, 11, 5.5], hgrad(c, 11, 17, '#b43a32'))
    poly(c, [15, 0, 17, 3, 15, 6, 16, 3], '#d8d8d0')
  })
  wpn('cleaver', 12, (c) => {
    line(c, [0, 3.2, 4, 3.2], 1.3, '#3a2a1a')
    poly(c, [4, 0.6, 12, 0.6, 12, 4.4, 4, 4], hgrad(c, 4, 12, '#cfcbbf'))
    ell(c, 10.5, 1.8, 0.5, 0.5, '#2a2826')
  })
  wpn('club', 15, (c) => {
    line(c, [0, 3, 9, 3], 1.6, '#6a4d30')
    rr(c, 8, 1, 7, 4, 1.5, hgrad(c, 8, 15, '#7a5b3a'))
    rect(c, 10, 1, 1, 4, '#9a9a92')
    rect(c, 13, 1, 1, 4, '#9a9a92')
  })
  wpn('ritual', 13, (c) => {
    line(c, [0, 3, 4, 3], 1.3, '#ddd3bb')
    poly(c, [4, 2, 12, 2.6, 13, 3, 12, 3.4, 4, 4], hgrad(c, 4, 13, '#c9c0dd'))
    ell(c, 4, 3, 1, 1, '#a77bd1')
  })
  wpn('pistol', 9, (c) => {
    poly(c, [0, 3, 2.5, 3, 3, 6, 0.8, 6], '#3a2a1a')
    rr(c, 0.5, 1.5, 8.5, 2.2, 0.6, hgrad(c, 0, 9, '#55554f'))
    rect(c, 8, 1.6, 1, 1, '#2a2a28')
  })
  wpn('revolver', 10, (c) => {
    poly(c, [0, 3, 2.5, 3, 3, 6, 0.8, 6], '#4a3020')
    rr(c, 2.4, 1.6, 3.4, 2.8, 1, '#6a6a62')
    rr(c, 2, 2, 8, 1.4, 0.4, '#5a5a56')
  })
  wpn('shotgun', 17, (c) => {
    poly(c, [0, 2.6, 5, 2.2, 5.5, 4.6, 0, 5.6], '#5a3a22')
    rect(c, 5, 1.5, 12, 1.2, '#4a4a48')
    rect(c, 5, 2.8, 12, 1.2, '#3e3e3c')
  })
  wpn('nailgun', 12, (c) => {
    rr(c, 0, 2, 4, 4, 1, '#b39a4a')
    rr(c, 3, 1, 9, 3, 1, hgrad(c, 3, 12, '#7a7a72'))
    rect(c, 5, 4, 3, 1.5, '#555550')
  })
  wpn('lantern', 10, (c) => {
    line(c, [0, 3, 3, 3], 0.8, '#4a3a28')
    rr(c, 3, 0.5, 6, 5, 1, '#5a3f70')
    ell(c, 6, 3, 1.6, 1.8, '#f0e0ff')
  })
  wpn('molotov', 7, (c) => {
    rr(c, 0, 1.5, 4.5, 4, 1.2, '#5f8e7f')
    rect(c, 4.5, 2.4, 1.6, 1.6, '#4a7a6a')
    line(c, [6, 3, 7, 1.5], 1, '#cfc6b0')
  })
  wpn('saltbomb', 6, (c) => ell(c, 3, 3.2, 2.8, 2.6, rgrad(c, 3, 3, 3, '#ffffff', '#b8b6ae')))

  buildIcons()
  buildDecor()
  buildWalls()
  buildPropsExtra()
  buildPropsV4()
}

// ——— Item icons: drawn objects, larger and readable on the ground ———

function buildIcons() {
  for (const item of Object.values(ITEMS)) {
    prop(`icon_${item.id}`, 12, 12, (c) => {
      const col = item.icon.color
      if (item.weapon) {
        c.save()
        c.translate(6, 6)
        c.rotate(-0.6)
        rr(c, -5, -1.2, 10, 2.4, 1, hgrad(c, -5, 5, col))
        rect(c, -5, 0, 2.4, 3.2, shade(col, 0.6))
        c.restore()
        return
      }
      switch (item.kind) {
        case 'ammo':
          rr(c, 2, 4, 8, 6, 0.8, hgrad(c, 2, 10, '#7a6a4a'))
          for (let i = 0; i < 4; i++) rr(c, 2.6 + i * 1.8, 1.6, 1.2, 3, 0.5, col)
          break
        case 'consumable':
          if (item.use?.heal && item.use.heal >= 50) {
            rr(c, 1.5, 3, 9, 7, 1, hgrad(c, 1.5, 10.5, '#d8d0c0'))
            rect(c, 5.2, 4, 1.6, 5, '#b43a32')
            rect(c, 3.5, 5.7, 5, 1.6, '#b43a32')
            rect(c, 4.5, 2, 3, 1.2, '#6a6a62')
          } else if (item.use?.heal) {
            ell(c, 6, 7, 4.2, 3, hgrad(c, 2, 10, '#e7ddc8'))
            ell(c, 6, 7, 1.6, 1.2, '#b9ae98')
          } else if (item.use?.battery) {
            rr(c, 3, 2.5, 6, 8, 1, hgrad(c, 3, 9, col))
            rect(c, 4.5, 1.2, 3, 1.4, '#9a9a92')
            line(c, [6, 4.5, 5, 6.5, 7, 6.5, 6, 8.5], 0.6, '#3a3010')
          } else if (item.use?.hunger) {
            rr(c, 2.5, 3, 7, 7, 1.5, hgrad(c, 2.5, 9.5, col))
            rect(c, 2.5, 5, 7, 2.6, '#e3dac6')
            ell(c, 6, 3, 3.5, 1, shade(col, 1.3))
          } else {
            rr(c, 4, 2, 4, 8.5, 1.4, hgrad(c, 4, 8, col))
            rect(c, 4.6, 1, 2.8, 1.5, '#5a4030')
            rect(c, 4, 5, 4, 2.4, '#e3dac6')
          }
          break
        case 'key':
          if (item.id === 'fuse') {
            rr(c, 3, 3, 6, 6, 1, hgrad(c, 3, 9, '#e8e0cc'))
            rect(c, 5, 1.5, 2, 9, col)
          } else {
            ell(c, 4, 4.5, 2.4, 2.4, col)
            ell(c, 4, 4.5, 1, 1, '#0a0a0a')
            line(c, [5.6, 6, 10, 10], 1.2, col)
            line(c, [8.4, 8.4, 9.6, 7.2], 1, col)
          }
          break
        default:
          if (item.id === 'wood') for (let i = 0; i < 3; i++) rr(c, 1.5, 3 + i * 2.6, 9, 2.2, 0.8, hgrad(c, 1.5, 10.5, col))
          else if (item.id === 'cloth') ell(c, 6, 7, 4.5, 3, hgrad(c, 1.5, 10.5, col))
          else if (item.id === 'glass' || item.id === 'alcohol' || item.id === 'fuel') {
            rr(c, 3.5, 3.5, 5, 7, 1.6, hgrad(c, 3.5, 8.5, col))
            rect(c, 5, 1, 2, 3, shade(col, 0.8))
          } else if (item.id === 'bone') {
            line(c, [3, 9, 9, 3], 1.4, col)
            ell(c, 3, 9, 1.4, 1.4, col)
            ell(c, 9, 3, 1.4, 1.4, col)
          } else if (item.id === 'soul_fragment') {
            poly(c, [6, 1.5, 9, 6, 6, 10.5, 3, 6], rgrad(c, 6, 6, 5, '#f0e0ff', col))
          } else poly(c, [1.5, 9.5, 4, 3.5, 9, 2.5, 10.5, 8, 7, 10.5], hgrad(c, 1.5, 10.5, col))
      }
    })
  }
}

// ——— Set dressing ———

function buildDecor() {
  prop('d_gurney', 18, 14, (c) => {
    rect(c, 3, 9, 1, 4, metal)
    rect(c, 14, 9, 1, 4, metal)
    rr(c, 1, 5, 16, 4.5, 1, hgrad(c, 1, 17, '#9aa29c'))
    rr(c, 2, 3.5, 12, 3, 1.5, '#d8d0c0')
    ell(c, 9, 5, 3, 1.4, 'rgba(110,20,20,0.7)')
    line(c, [4, 8, 9, 6.5], 0.5, '#5a4a3a')
  })
  prop('d_wheelchair', 14, 16, (c) => {
    ell(c, 4, 11, 4, 4, 'rgba(0,0,0,0)')
    c.strokeStyle = '#4a4a46'
    c.lineWidth = 1
    c.beginPath()
    c.arc(4.5, 11, 3.6, 0, Math.PI * 2)
    c.stroke()
    rr(c, 5, 4, 6, 5, 1, '#5a3a2a')
    line(c, [10, 4, 12, 1], 0.9, metal)
    ell(c, 11, 13.5, 1.2, 1.2, '#2a2a28')
  })
  prop('d_filecab', 12, 20, (c) => {
    rr(c, 1, 1, 10, 19, 0.8, hgrad(c, 1, 11, '#5f6460'))
    for (let i = 0; i < 4; i++) {
      rect(c, 1.5, 2 + i * 4.5, 9, 4, shade('#5f6460', 1.1))
      rect(c, 4.5, 3.5 + i * 4.5, 3, 0.8, '#a39a7a')
    }
    rect(c, 1.5, 11, 9, 4, '#2a2c2a')
  })
  prop('d_body', 18, 12, (c) => {
    ell(c, 9, 9, 9, 3, 'rgba(80,6,6,0.7)')
    rr(c, 4, 4, 9, 5, 2, hgrad(c, 4, 13, '#5a5248'))
    ell(c, 3.5, 6, 2.6, 2.4, '#c8b49a')
    ell(c, 3, 5.4, 2, 1.4, '#3a2a1e')
    limb(c, 12, 6, 16, 4, 1.8, '#3a3632')
    limb(c, 12, 7.5, 16, 9, 1.8, '#3a3632')
    limb(c, 6, 5, 8, 1.5, 1.5, '#5a5248')
    ell(c, 8, 1.4, 0.9, 0.9, '#c8b49a')
    speckle(c, 4, 4, 10, 6, 12, '#4a0606', 3)
  })
  prop('d_barrel', 10, 14, (c) => {
    rr(c, 1, 2, 8, 11, 2, hgrad(c, 1, 9, '#5a3a24'))
    rect(c, 1, 4, 8, 1, '#3a3a36')
    rect(c, 1, 10, 8, 1, '#3a3a36')
    ell(c, 5, 2.4, 4, 1.4, '#3a2618')
  })
  prop('d_pipes', 16, 12, (c) => {
    for (let i = 0; i < 3; i++) rr(c, 0, 2 + i * 3, 16, 2, 1, hgrad(c, 0, 16, i === 1 ? rust : '#5a5e5a'))
    rect(c, 4, 1, 2, 10, '#4a4e4a')
    ell(c, 12, 5, 1.6, 1.6, '#b45a3f')
  })
  prop('d_lamp', 10, 30, (c) => {
    line(c, [5, 0, 5, 20], 0.5, '#2a2826')
    poly(c, [2, 22, 8, 22, 6.5, 19.5, 3.5, 19.5], '#4a4a44')
    ell(c, 5, 23, 1.8, 1.6, '#f6ecc0')
  })
  prop('d_truck', 34, 24, (c) => {
    rr(c, 1, 8, 32, 11, 2, hgrad(c, 1, 33, '#4a5040'))
    rr(c, 20, 2, 12, 9, 2, hgrad(c, 20, 32, '#55604a'))
    rect(c, 22, 3.5, 8, 4.5, '#1e2420')
    rect(c, 2, 8, 17, 2, '#3a4032')
    for (const x of [7, 27]) {
      ell(c, x, 19.5, 4, 4, '#1a1a18')
      ell(c, x, 19.5, 1.6, 1.6, '#4a4a46')
    }
    line(c, [24, 2, 26, -2], 0.6, '#9a9a92')
    speckle(c, 2, 9, 30, 9, 40, rust, 11)
    ell(c, 32, 13, 1.4, 1.2, '#f0e0a0')
  })
  prop('d_tent', 20, 16, (c) => {
    poly(c, [1, 15, 10, 2, 19, 15], hgrad(c, 1, 19, '#6b6550'))
    poly(c, [8, 15, 10, 6, 12, 15], '#1a1812')
    line(c, [10, 2, 10, 0], 0.6, '#3a2c20')
    line(c, [1, 15, 0, 16], 0.5, '#3a2c20')
  })
  prop('d_crate_stack', 16, 20, (c) => {
    planks(c, 1, 9, 9, 10, wood, 2)
    planks(c, 7, 11, 8, 8, shade(wood, 0.85), 2)
    planks(c, 3, 2, 8, 7, shade(wood, 1.05), 2)
  })
  prop('d_lamppost', 8, 32, (c) => {
    line(c, [4, 6, 4, 31], 1.2, '#2a2a28')
    rr(c, 1.5, 1, 5, 6, 1, '#3a3a36')
    rect(c, 2.3, 2, 3.4, 4, '#d8c690')
    rr(c, 2, 30, 4, 2, 0.5, '#1a1a18')
  })
  prop('d_car', 30, 18, (c) => {
    rr(c, 1, 6, 28, 7, 2, hgrad(c, 1, 29, '#2a2826'))
    rr(c, 8, 1, 13, 7, 2, hgrad(c, 8, 21, '#34302c'))
    rect(c, 10, 2.5, 4, 4, '#121614')
    rect(c, 15, 2.5, 4, 4, '#121614')
    for (const x of [6, 24]) {
      ell(c, x, 14, 3.5, 3.5, '#121210')
      ell(c, x, 14, 1.4, 1.4, '#6a6a62')
    }
    speckle(c, 2, 7, 26, 6, 30, rust, 13)
    ell(c, 28, 9, 1, 1, '#c6b880')
  })
  prop('d_cart', 20, 14, (c) => {
    planks(c, 2, 4, 16, 5, '#5a4330', 4)
    ell(c, 5, 11, 3, 3, 'rgba(0,0,0,0)')
    c.strokeStyle = '#3e2e20'
    c.lineWidth = 1
    c.beginPath()
    c.arc(5, 10.5, 3, 0, Math.PI * 2)
    c.stroke()
    line(c, [18, 6, 20, 9], 1, '#3e2e20')
    rect(c, 9, 2, 6, 3, '#6a6550')
  })
  prop('d_sign', 10, 18, (c) => {
    line(c, [5, 4, 5, 18], 1.2, woodD)
    poly(c, [0.5, 2, 9, 2, 10, 4.5, 9, 7, 0.5, 7], hgrad(c, 0, 10, '#6a5236'))
    line(c, [2, 4.5, 7, 4.5], 0.5, '#e3dac6')
  })
  prop('d_well', 16, 18, (c) => {
    rr(c, 1, 9, 14, 8, 2, hgrad(c, 1, 15, '#6a6862'))
    ell(c, 8, 9.5, 6.5, 2, '#0a0a08')
    line(c, [2, 9, 2, 1], 1, woodD)
    line(c, [14, 9, 14, 1], 1, woodD)
    line(c, [1, 1.5, 15, 1.5], 1.2, woodD)
    line(c, [8, 1.5, 8, 6], 0.4, '#8a7a5a')
    rr(c, 6.5, 6, 3, 2.5, 0.5, '#4a3a28')
  })
  prop('d_laundry', 22, 18, (c) => {
    line(c, [1, 2, 1, 18], 0.9, woodD)
    line(c, [21, 2, 21, 18], 0.9, woodD)
    line(c, [1, 3, 11, 4.5, 21, 3], 0.4, '#8a8a82')
    poly(c, [4, 4, 9, 4.4, 8.5, 12, 4.5, 11], '#cfc8b6')
    poly(c, [12, 4.4, 17, 4, 17.5, 9, 12.5, 10], '#7a3a30')
    ell(c, 6.5, 8, 1.2, 1.6, 'rgba(110,20,20,0.6)')
  })
  prop('d_debris', 14, 8, (c) => {
    poly(c, [1, 7, 6, 3, 9, 7], '#4a4842')
    rr(c, 6, 4, 7, 2, 0.5, '#5a4330')
    line(c, [2, 4, 5, 1], 0.6, '#8a8a82')
  })
  prop('d_bush', 16, 12, (c) => {
    for (let i = 0; i < 9; i++) ell(c, 3 + (i % 5) * 2.6, 6 + Math.floor(i / 5) * 2.5 + (i % 2), 3, 2.6, i % 3 ? '#2a3020' : '#323a26')
    for (let i = 0; i < 4; i++) line(c, [3 + i * 3, 4, 2 + i * 3, 1], 0.4, '#3a2c20')
  })
  prop('d_rock', 12, 9, (c) => poly(c, [1, 8.5, 11, 8.5, 10, 3.5, 6, 1, 2.5, 3], hgrad(c, 1, 11, '#6a685f')))
  prop('d_stump', 12, 10, (c) => {
    rr(c, 2, 3, 8, 6.5, 1, hgrad(c, 2, 10, '#4a3624'))
    ell(c, 6, 3, 4, 1.6, '#8a6a48')
    ell(c, 6, 3, 2, 0.8, '#6a4a2e')
  })
  prop('d_bones', 14, 8, (c) => {
    line(c, [2, 6, 10, 4], 1, '#ddd3bb')
    ell(c, 11, 5.5, 2.2, 1.8, '#d6ccb4')
    ell(c, 10.4, 5.4, 0.5, 0.5, '#1a1210')
    line(c, [4, 3, 6, 7], 0.8, '#cfc6b0')
  })
  prop('d_mushrooms', 10, 8, (c) => {
    for (const [x, h] of [[2, 4], [5, 6], [8, 3.5]] as [number, number][]) {
      line(c, [x, 8, x, 8 - h], 0.8, '#d6ccb4')
      ell(c, x, 8 - h, 1.8, 1, '#a8c49a')
      ell(c, x, 8 - h, 0.7, 0.4, '#e8ffd8')
    }
  })
  prop('d_effigy', 12, 22, (c) => {
    line(c, [6, 6, 6, 22], 0.9, '#5a4632')
    line(c, [1, 9, 11, 8], 0.9, '#5a4632')
    ell(c, 6, 5, 2.6, 3, '#6a5a40')
    for (let i = 0; i < 6; i++) line(c, [4 + i * 0.8, 9, 3.5 + i, 16], 0.4, '#8a7a5a')
    ell(c, 5.2, 4.6, 0.5, 0.5, '#0a0a0a')
    ell(c, 6.8, 4.6, 0.5, 0.5, '#0a0a0a')
  })
  prop('d_hanged', 12, 34, (c) => {
    line(c, [6, 0, 6, 9], 0.5, '#8a7a5a')
    ell(c, 6, 10.5, 2.4, 2.8, '#b8a890')
    ell(c, 6, 9.6, 2.2, 1.4, '#2a1e16')
    rr(c, 3.5, 13, 5, 10, 1.5, hgrad(c, 3.5, 8.5, '#3d3a34'))
    line(c, [4, 14, 3.4, 22], 1.1, '#3d3a34')
    line(c, [8, 14, 8.6, 22], 1.1, '#3d3a34')
    line(c, [5, 23, 5, 31], 1.2, '#2a2826')
    line(c, [7, 23, 7.4, 31], 1.2, '#2a2826')
  })
  prop('d_cross', 8, 14, (c) => {
    line(c, [4, 1, 4, 14], 1.4, '#6a6862')
    line(c, [1, 4, 7, 4], 1.4, '#6a6862')
  })
  prop('d_candles', 12, 8, (c) => {
    for (const [x, h] of [[2, 4], [5, 6], [8, 3], [10, 5]] as [number, number][]) {
      rect(c, x - 0.6, 8 - h, 1.2, h, '#e8e0cc')
      ell(c, x, 7.6 - h, 0.6, 1, '#ffd070')
    }
  })
  prop('d_pew', 18, 10, (c) => {
    planks(c, 0, 1, 18, 4, '#4a3020', 1)
    planks(c, 0, 5, 18, 3, '#5a3a24', 1)
    rect(c, 1, 8, 1.4, 2, woodD)
    rect(c, 15.6, 8, 1.4, 2, woodD)
  })
  prop('d_log', 18, 8, (c) => {
    rr(c, 1, 2, 16, 5, 2.5, hgrad(c, 1, 17, '#5a4230'))
    ell(c, 16, 4.5, 1.6, 2.4, '#8a6a48')
  })
  prop('d_shelf', 16, 22, (c) => {
    rect(c, 1, 1, 14, 20, '#4a3424')
    for (let i = 0; i < 3; i++) {
      rect(c, 1.5, 6 + i * 6, 13, 1, '#2a1c12')
      for (let k = 0; k < 4; k++) rr(c, 2.5 + k * 3, 2.5 + i * 6, 2, 3.5, 0.5, ['#6f9e8f', '#b0703a', '#e3dac6', '#7a3a30'][(k + i) % 4])
    }
  })
  prop('d_fireplace', 16, 22, (c) => {
    rr(c, 1, 3, 14, 18, 1, hgrad(c, 1, 15, '#5c3a2c'))
    rect(c, 0, 3, 16, 2, '#6a6862')
    rr(c, 4, 10, 8, 10, 3, '#120a06')
    line(c, [5, 18, 11, 17], 1, '#3a2a1a')
    ell(c, 8, 17, 2, 1, 'rgba(255,110,40,0.4)')
  })
  prop('d_clock', 10, 24, (c) => {
    rr(c, 2, 1, 6, 22, 1.5, hgrad(c, 2, 8, '#4a3020'))
    ell(c, 5, 5, 2.4, 2.4, '#e3dac6')
    line(c, [5, 5, 5, 3.4], 0.4, '#1a1410')
    line(c, [5, 5, 6.2, 5.4], 0.4, '#1a1410')
    line(c, [5, 10, 5, 18], 0.5, '#c6a268')
    ell(c, 5, 18.5, 1.2, 1.2, '#c6a268')
  })
  prop('d_table', 16, 12, (c) => {
    rect(c, 2, 7, 1.4, 5, woodD)
    rect(c, 12.6, 7, 1.4, 5, woodD)
    planks(c, 0.5, 3, 15, 4.5, '#5e4632', 3)
    ell(c, 5, 4, 1.4, 0.8, '#e3dac6')
    ell(c, 11, 4.5, 2, 0.9, 'rgba(110,20,20,0.6)')
  })
  prop('d_chair', 8, 14, (c) => {
    rect(c, 1, 1, 1.2, 12, woodD)
    rect(c, 1, 1, 6, 1.2, woodD)
    planks(c, 1, 7, 6, 1.6, wood, 1)
    rect(c, 6, 8, 1.2, 5, woodD)
  })
  prop('d_chair_down', 14, 8, (c) => {
    rect(c, 1, 5, 12, 1.4, woodD)
    planks(c, 4, 1, 1.8, 6, wood, 1)
    rect(c, 9, 2, 1.2, 4, woodD)
  })
  prop('d_bedframe', 18, 14, (c) => {
    rr(c, 1, 2, 16, 10, 1, '#3a2a1c')
    rr(c, 2, 3, 14, 8, 1, hgrad(c, 2, 16, '#a39a86'))
    ell(c, 9, 7, 4, 2.4, 'rgba(90,10,10,0.7)')
    rect(c, 1, 2, 1.4, 11, woodD)
  })
}

// ——— Walls for the 3/4 view: a face and a cap per wall type ———

export const WALL_H = 18

function buildWalls() {
  const make = (t: number, base: string, pattern: (c: Ctx, w: number, h: number) => void, capColor: string) => {
    prop(`wallface_${t}`, 16, WALL_H, (c) => {
      rect(c, 0, 0, 16, WALL_H, vgrad(c, 0, WALL_H, shade(base, 1.05), shade(base, 0.55)))
      pattern(c, 16, WALL_H)
      rect(c, 0, WALL_H - 2, 16, 2, 'rgba(0,0,0,0.45)')
    }, false)
    prop(`wallcap_${t}`, 16, 16, (c) => {
      rect(c, 0, 0, 16, 16, capColor)
      speckle(c, 0, 0, 16, 16, 20, shade(capColor, 0.75), t)
      rect(c, 0, 15, 16, 1, shade(capColor, 1.4))
    }, false)
  }
  make(T.FWALL, '#4f5a50', (c) => {
    rect(c, 0, 8, 16, 1, '#3a423a')
    rect(c, 0, 9, 16, 9, '#3c463e')
    for (let x = 0; x < 16; x += 4) line(c, [x, 9, x, 18], 0.4, '#2c342e')
    speckle(c, 0, 0, 16, 18, 12, '#2a1a12', 7)
    line(c, [4, 2, 5, 9], 0.6, 'rgba(60,30,20,0.6)')
  }, '#1f2420')
  make(T.BRICK, '#6a4232', (c) => {
    for (let r = 0; r < 5; r++) {
      line(c, [0, r * 3.6 + 3.4, 16, r * 3.6 + 3.4], 0.6, '#2e1d16')
      for (let x = r % 2 ? 4 : 0; x < 16; x += 8) line(c, [x, r * 3.6, x, r * 3.6 + 3.4], 0.6, '#2e1d16')
    }
    speckle(c, 0, 0, 16, 18, 16, '#3a2a20', 3)
  }, '#26180f')
}

export { rgrad }
