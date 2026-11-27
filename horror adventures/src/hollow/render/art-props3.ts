// Art for wells, the survival guide, secrets, water structures and new throwables.

import { setImage } from './sprites'
import { canvas, ell, hgrad, line, outline, poly, rect, rgrad, rr, shade, vgrad, type Ctx } from './paint'

const K = 2
function prop(id: string, w: number, h: number, paint: (c: Ctx) => void, doOutline = true) {
  const [cv, ctx] = canvas(w * K, h * K)
  ctx.scale(K, K)
  paint(ctx)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  if (doOutline) outline(ctx, 0, 0, w * K, h * K)
  setImage(id, cv, K)
}
const stone = '#77756d'
const wood = '#6e5236'

export function buildPropsV4() {
  // Stone well with a little roof and a bucket.
  prop('sp_well', 18, 22, (c) => {
    ell(c, 9, 19.5, 8, 2.4, 'rgba(0,0,0,0.35)')
    rr(c, 2, 12, 14, 7, 2, hgrad(c, 2, 16, stone))
    for (let i = 0; i < 4; i++) line(c, [2 + i * 3.6, 12, 2 + i * 3.6, 19], 0.4, shade(stone, 0.6))
    line(c, [2, 15.5, 16, 15.5], 0.4, shade(stone, 0.6))
    ell(c, 9, 12, 7, 2, '#1a2226')
    ell(c, 9, 12.3, 5, 1.2, '#2a3a44')
    line(c, [3, 12, 3, 3], 1.2, wood)
    line(c, [15, 12, 15, 3], 1.2, wood)
    poly(c, [1, 4, 9, 0, 17, 4, 15, 5, 9, 2, 3, 5], hgrad(c, 1, 17, '#5a3e28'))
    line(c, [3, 6, 15, 6], 0.8, '#4a3420')
    line(c, [9, 6, 9, 9], 0.3, '#c9c3b0')
    rr(c, 7.6, 8.6, 2.8, 2.2, 0.5, '#6a6862')
  })
  // An open, dog-eared manual on a crate.
  prop('sp_guide', 16, 14, (c) => {
    ell(c, 8, 12.5, 7, 1.6, 'rgba(0,0,0,0.35)')
    rr(c, 1.5, 6, 13, 6, 0.6, hgrad(c, 1.5, 14.5, wood))
    line(c, [1.5, 9, 14.5, 9], 0.4, shade(wood, 0.55))
    poly(c, [2, 6, 8, 4.6, 8, 2, 2, 3.4], '#e2d6b8')
    poly(c, [14, 6, 8, 4.6, 8, 2, 14, 3.4], '#d6c8a6')
    for (let i = 0; i < 3; i++) {
      line(c, [3, 3.9 + i * 0.6, 7, 3 + i * 0.6], 0.25, '#6a5a40')
      line(c, [9, 3 + i * 0.6, 13, 3.9 + i * 0.6], 0.25, '#6a5a40')
    }
    line(c, [8, 2, 8, 4.6], 0.4, '#8a2a24')
    rect(c, 7.6, 4.6, 0.8, 2.2, '#8a2a24')
  })
  // Secrets: a faint glint in the dirt (deliberately easy to miss).
  prop('sp_egg', 10, 8, (c) => {
    ell(c, 5, 6.5, 4, 1.2, 'rgba(0,0,0,0.25)')
    rr(c, 2, 3.5, 6, 3, 0.8, '#4a4038')
    ell(c, 6.2, 4.2, 1, 0.6, '#d8c890')
  }, false)
  // Water purifier: barrel with a charcoal filter stack and a spigot.
  prop('s_purifier', 16, 22, (c) => {
    ell(c, 8, 20.5, 7, 2, 'rgba(0,0,0,0.35)')
    rr(c, 3, 9, 10, 11, 2, hgrad(c, 3, 13, '#5a6a72'))
    line(c, [3, 12, 13, 12], 0.6, '#3a4248')
    line(c, [3, 17, 13, 17], 0.6, '#3a4248')
    rr(c, 4.5, 3, 7, 6, 1, hgrad(c, 4.5, 11.5, '#6a5a48'))
    rect(c, 5, 5, 6, 1.4, '#222')
    rect(c, 5, 7, 6, 1, '#c9b48a')
    line(c, [13, 16, 15, 16, 15, 17.5], 0.9, '#9a9a92')
    ell(c, 15, 18.6, 0.6, 0.9, '#7ab0c8')
  })
  // Rain collector: a tarp funnel over a barrel; water level shows.
  prop('s_raincatcher', 18, 24, (c) => {
    ell(c, 9, 22.5, 7.5, 2, 'rgba(0,0,0,0.35)')
    rr(c, 4, 12, 10, 10, 1.6, hgrad(c, 4, 14, wood))
    line(c, [4, 15, 14, 15], 0.6, '#3e2c1c')
    line(c, [4, 19, 14, 19], 0.6, '#3e2c1c')
    line(c, [2, 3, 4, 12], 0.8, '#4a3420')
    line(c, [16, 3, 14, 12], 0.8, '#4a3420')
    poly(c, [1, 3, 17, 3, 11, 10, 7, 10], vgrad(c, 3, 10, '#5a7a8a', '#3a5260'))
    ell(c, 9, 12, 4.6, 1.3, rgrad(c, 9, 12, 5, '#8ac0d8', '#3a6a80'))
  })
  // Held/thrown throwables (pointing right, 6 px tall).
  prop('wpn_rock', 6, 6, (c) => {
    poly(c, [1, 3, 2, 1, 4.5, 1, 5.5, 3, 4.5, 5, 1.8, 5], hgrad(c, 1, 5.5, '#8a877d'))
  })
  prop('wpn_flare', 10, 6, (c) => {
    rr(c, 0, 2, 8, 2, 0.6, '#b8302a')
    rect(c, 1.5, 2, 1, 2, '#e9e2d3')
    ell(c, 8.6, 3, 1.4, 1.4, '#ffb070')
  })
  prop('wpn_decoy', 8, 6, (c) => {
    rr(c, 1, 1.5, 6, 3.5, 0.8, hgrad(c, 1, 7, '#c9b070'))
    line(c, [4, 1.5, 4, 0.2], 0.6, '#7a6a3a')
    ell(c, 2.5, 3.2, 0.6, 0.6, '#5a4a2a')
  })
}
