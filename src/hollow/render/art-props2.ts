// Hi-res art for base building, the economy and the new regions.

import { setImage } from './sprites'
import { canvas, ell, hgrad, line, outline, poly, rect, rgrad, rr, shade, speckle, vgrad, type Ctx } from './paint'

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
function planks(c: Ctx, x: number, y: number, w: number, h: number, color = wood, n = 4) {
  rect(c, x, y, w, h, hgrad(c, x, x + w, color))
  for (let i = 1; i < n; i++) line(c, [x + (w / n) * i, y, x + (w / n) * i, y + h], 0.5, shade(color, 0.55))
}

export function buildPropsExtra() {
  // Stations and storage.
  prop('s_gunsmith', 16, 20, (c) => {
    rect(c, 1.5, 11, 1.6, 9, woodD)
    rect(c, 12.9, 11, 1.6, 9, woodD)
    planks(c, 0, 8, 16, 4, '#5a4a3a', 3)
    rr(c, 1, 5, 4, 3, 0.6, '#55534d')
    line(c, [6, 6.5, 14, 5.5], 1.2, '#4a4a46')
    poly(c, [6, 6, 7.5, 6, 8, 8, 6.5, 8], '#3a2a1a')
    for (let i = 0; i < 4; i++) rr(c, 9 + i * 1.4, 2, 1, 3, 0.4, '#c6a268')
    line(c, [2, 14, 14, 14], 0.8, woodD)
  })
  prop('s_cookfire', 16, 18, (c) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      rr(c, 6.5 + Math.cos(a) * 5, 12 + Math.sin(a) * 2.6, 3, 2.4, 1, '#55534d')
    }
    line(c, [2, 13, 3, 3, 13, 3, 14, 13], 1, '#3a2a1a')
    rr(c, 5.5, 4, 5, 4, 1.5, hgrad(c, 5.5, 10.5, '#3a3a36'))
    ell(c, 8, 4.3, 2.4, 0.8, '#6a4a2a')
  })
  prop('s_stockpile', 18, 18, (c) => {
    planks(c, 1, 8, 16, 9, wood, 4)
    rect(c, 1, 8, 16, 1, shade(wood, 1.3))
    for (let i = 0; i < 4; i++) rr(c, 2 + i * 3.6, 4 - (i % 2), 3.2, 4.4, 0.6, i % 2 ? '#8d8f88' : '#7a5b3a')
    rr(c, 13, 2, 4, 6, 0.8, '#6a6862')
  })
  prop('s_questboard', 16, 24, (c) => {
    line(c, [2.5, 6, 2.5, 24], 1.6, woodD)
    line(c, [13.5, 6, 13.5, 24], 1.6, woodD)
    planks(c, 1, 4, 14, 11, '#6a5236', 3)
    rect(c, 0, 3, 16, 1.6, woodD)
    for (const [x, y, r] of [[3, 6, -0.1], [8.5, 5.5, 0.1], [4.5, 10, 0.05], [10, 10, -0.08]] as [number, number, number][]) {
      c.save()
      c.translate(x + 2, y + 2)
      c.rotate(r)
      rect(c, -2, -2, 4, 4.5, '#e3dac6')
      line(c, [-1.4, -0.6, 1.4, -0.6], 0.3, '#6a665c')
      line(c, [-1.4, 0.6, 1.2, 0.6], 0.3, '#6a665c')
      ell(c, 0, -1.8, 0.4, 0.4, '#b43a32')
      c.restore()
    }
  })
  prop('s_fence', 16, 14, (c) => {
    line(c, [0, 7, 16, 7], 1, wood)
    line(c, [0, 10, 16, 10], 1, wood)
    for (let x = 1.5; x < 16; x += 3.5) poly(c, [x - 1, 13, x + 1, 13, x + 1, 4, x, 2.6, x - 1, 4], hgrad(c, x - 1, x + 1, '#8a6a45'))
  })
  // Floors (drawn flat under everything).
  prop('s_floor_wood', 16, 16, (c) => {
    planks(c, 0, 0, 16, 16, '#5e4632', 4)
    for (let i = 0; i < 4; i++) line(c, [i * 4 + 1, (i * 7) % 16, i * 4 + 3, (i * 7) % 16], 0.3, '#3a2a1a')
    speckle(c, 0, 0, 16, 16, 14, '#4a3624', 2)
  }, false)
  prop('s_floor_stone', 16, 16, (c) => {
    rect(c, 0, 0, 16, 16, '#5a5852')
    rr(c, 0.4, 0.4, 7.4, 7.4, 1, hgrad(c, 0, 8, '#6e6c66'))
    rr(c, 8.2, 0.4, 7.4, 7.4, 1, hgrad(c, 8, 16, '#66645e'))
    rr(c, 0.4, 8.2, 7.4, 7.4, 1, hgrad(c, 0, 8, '#63615b'))
    rr(c, 8.2, 8.2, 7.4, 7.4, 1, hgrad(c, 8, 16, '#6c6a64'))
  }, false)
  prop('s_floor_rug', 16, 16, (c) => {
    rect(c, 0, 0, 16, 16, '#5a2a26')
    c.strokeStyle = '#a07a40'
    c.lineWidth = 0.6
    c.strokeRect(1.5, 1.5, 13, 13)
    poly(c, [8, 4, 12, 8, 8, 12, 4, 8], '#7a3a30')
    ell(c, 8, 8, 1.5, 1.5, '#c6a268')
  }, false)
  // Home decorations.
  prop('s_deco_table', 16, 14, (c) => {
    rect(c, 2, 8, 1.4, 6, woodD)
    rect(c, 12.6, 8, 1.4, 6, woodD)
    planks(c, 0.5, 4, 15, 4.5, '#5e4632', 3)
    rect(c, 0.5, 4, 15, 0.8, shade('#5e4632', 1.35))
    ell(c, 5, 4.6, 1.4, 0.7, '#e3dac6')
    rr(c, 10, 2, 2, 2.6, 0.5, '#c6a268')
  })
  prop('s_deco_chair', 10, 14, (c) => {
    rect(c, 1.5, 1, 1.2, 12, woodD)
    rect(c, 7.3, 1, 1.2, 6, woodD)
    planks(c, 1.5, 1, 7, 1.4, wood, 1)
    planks(c, 1.5, 7, 7, 1.8, wood, 1)
    rect(c, 7.3, 8, 1.2, 5, woodD)
  })
  prop('s_deco_shelf', 16, 22, (c) => {
    rect(c, 1, 1, 14, 20, '#4a3424')
    for (let i = 0; i < 3; i++) {
      rect(c, 1.5, 6 + i * 6, 13, 1, '#2a1c12')
      for (let k = 0; k < 5; k++) rr(c, 2 + k * 2.5, 2.5 + i * 6, 1.8, 3.5, 0.4, ['#7a3a30', '#3d4a42', '#c6a268', '#5a4a6a', '#e3dac6'][(k + i) % 5])
    }
  })
  prop('s_deco_lantern', 8, 22, (c) => {
    line(c, [4, 7, 4, 22], 1.2, woodD)
    rr(c, 1, 1, 6, 7, 1.2, '#3a3a36')
    rr(c, 1.8, 2, 4.4, 5, 1, '#ffd890')
    rect(c, 1, 0.5, 6, 1, '#2a2a28')
  })
  prop('s_deco_banner', 12, 26, (c) => {
    line(c, [2, 1, 2, 26], 1.2, woodD)
    line(c, [2, 2, 11, 2], 1, woodD)
    poly(c, [3, 3, 11, 3, 11, 17, 7, 14, 3, 17], hgrad(c, 3, 11, '#8a2a24'))
    ell(c, 7, 8, 2.2, 2.2, '#c6a268')
    ell(c, 7, 8, 1, 1, '#8a2a24')
  })
  prop('s_deco_planter', 14, 14, (c) => {
    rr(c, 1, 8, 12, 5.5, 1, hgrad(c, 1, 13, '#6a5236'))
    for (let i = 0; i < 6; i++) ell(c, 3 + i * 1.6, 6 - (i % 2) * 1.5, 1.6, 2.4, i % 2 ? '#4a7a3a' : '#5a8a4a')
    ell(c, 9, 3, 1, 1, '#d8c070')
  })
  prop('s_deco_candles', 12, 8, (c) => {
    for (const [x, h] of [[2, 4], [4.5, 6], [7, 3.5], [9.5, 5]] as [number, number][]) {
      rect(c, x - 0.6, 8 - h, 1.2, h, '#e8e0cc')
      ell(c, x, 7.6 - h, 0.6, 1, '#ffd070')
    }
  })
  prop('s_deco_trophy', 14, 22, (c) => {
    rr(c, 3, 16, 8, 6, 1, hgrad(c, 3, 11, '#4a3424'))
    poly(c, [3, 15, 11, 15, 12, 6, 7, 2, 2, 6], rgrad(c, 7, 8, 8, '#d8aa68', '#6a5030'))
    line(c, [5, 6, 8, 12, 6, 15], 0.6, '#3a2a14')
  })

  // New set dressing.
  prop('d_wardrobe', 14, 26, (c) => {
    rr(c, 1, 1, 12, 24, 1, hgrad(c, 1, 13, '#4a3020'))
    line(c, [7, 2, 7, 24], 0.6, '#2a1a10')
    ell(c, 6, 13, 0.6, 0.6, '#c6a268')
    ell(c, 8, 13, 0.6, 0.6, '#c6a268')
    rect(c, 0.5, 0.5, 13, 1.5, '#5a3a24')
    line(c, [6.7, 6, 6.7, 20], 0.4, 'rgba(0,0,0,0.7)')
  })
  prop('d_closet', 14, 26, (c) => {
    rr(c, 1, 1, 12, 24, 1, hgrad(c, 1, 13, '#4f5a55'))
    for (let i = 0; i < 4; i++) line(c, [3, 4 + i * 1.5, 11, 4 + i * 1.5], 0.4, '#2a312e')
    rect(c, 9.5, 12, 0.8, 3, '#b9b5aa')
  })
  prop('d_tower', 22, 60, (c) => {
    line(c, [3, 60, 11, 2], 1, '#5a5e5a')
    line(c, [19, 60, 11, 2], 1, '#5a5e5a')
    for (let y = 8; y < 58; y += 6) line(c, [11 - (60 - y) * 0.13, y, 11 + (60 - y) * 0.13, y + 5], 0.5, '#4a4e4a')
    ell(c, 11, 2, 1.6, 1.6, '#c03a2a')
    ell(c, 11, 2, 3.4, 3.4, 'rgba(255,60,40,0.3)')
  })
  prop('d_lighthouse', 20, 52, (c) => {
    poly(c, [4, 52, 16, 52, 14, 10, 6, 10], hgrad(c, 4, 16, '#d8d2c4'))
    for (let i = 0; i < 3; i++) poly(c, [4.5 + i * 0.6, 44 - i * 12, 15.5 - i * 0.6, 44 - i * 12, 15.2 - i * 0.6, 39 - i * 12, 4.8 + i * 0.6, 39 - i * 12], '#8a2a24')
    rr(c, 5, 4, 10, 6, 1, '#2a2a28')
    rect(c, 6, 5, 8, 4, 'rgba(255,240,180,0.5)')
    poly(c, [4, 4, 16, 4, 10, 0], '#3a3a36')
    speckle(c, 5, 12, 10, 38, 30, '#5a5a52', 4)
  })
  prop('d_stall', 26, 22, (c) => {
    rect(c, 2, 8, 1.4, 14, woodD)
    rect(c, 22.6, 8, 1.4, 14, woodD)
    for (let i = 0; i < 6; i++) poly(c, [i * 4.3, 8, i * 4.3 + 4.3, 8, i * 4.3 + 4.3, 3, i * 4.3, 3], i % 2 ? '#8a2a24' : '#e3dac6')
    poly(c, [0, 3, 26, 3, 26, 1.5, 0, 1.5], '#5a1a18')
    planks(c, 1, 15, 24, 4, wood, 6)
    for (let i = 0; i < 5; i++) rr(c, 3 + i * 4.4, 12.5, 2.4, 2.6, 0.5, ['#c6a268', '#7a5b3a', '#9fb7b0', '#b45a3f', '#d8d0c0'][i])
  })
  prop('n_herb', 12, 10, (c) => {
    for (let i = 0; i < 5; i++) line(c, [3 + i * 1.6, 10, 2 + i * 2, 3 + (i % 2) * 2], 0.7, '#5a7a4a')
    for (let i = 0; i < 4; i++) ell(c, 2.5 + i * 2.2, 3 + (i % 2) * 2, 1.2, 1, i % 2 ? '#e8e0b0' : '#a8c49a')
  })
  prop('sp_deed', 10, 12, (c) => {
    poly(c, [1, 2, 8, 1, 9, 10, 2, 11], '#e3d8b8')
    line(c, [2.6, 4, 7.4, 3.6], 0.35, '#6a5a40')
    line(c, [2.6, 5.4, 7.4, 5], 0.35, '#6a5a40')
    line(c, [2.6, 6.8, 6, 6.6], 0.35, '#6a5a40')
    ell(c, 6.5, 9, 1.2, 1.2, '#a8261e')
  })
  prop('sp_bell', 26, 30, (c) => {
    line(c, [2, 2, 24, 2], 2, woodD)
    line(c, [3, 2, 3, 30], 1.6, woodD)
    line(c, [23, 2, 23, 30], 1.6, woodD)
    poly(c, [8, 6, 18, 6, 21, 20, 23, 25, 3, 25, 5, 20], rgrad(c, 13, 14, 12, '#c69a58', '#5a4428'))
    rr(c, 2.5, 24, 21, 2.5, 1, '#6a5030')
    for (const [x1, y1, x2, y2] of [[9, 9, 11, 22], [16, 8, 14, 20], [12, 12, 17, 18]]) line(c, [x1, y1, x2, y2], 0.6, '#1a0e04')
    ell(c, 13, 27, 1.8, 1.8, '#3a2a14')
  })
  prop('d_skull', 6, 5, (c) => {
    ell(c, 3, 2.4, 2.6, 2.2, '#ddd3bb')
    ell(c, 2, 2.2, 0.6, 0.6, '#1a1210')
    ell(c, 4, 2.2, 0.6, 0.6, '#1a1210')
  })
  void vgrad
}
