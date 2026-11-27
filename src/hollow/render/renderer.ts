// Canvas 2D renderer — third-person 3/4 view. Reads simulation state; never changes it.
// Pipeline: ground tiles → floor decals and blood → y-sorted world (walls with
// height, props, decor, characters, canopies) → particles → lighting (darkness,
// light sources, raycast torch cone) → things that glow through the dark (eyes)
// → overlays → screen post-effects driven by Sanity.

import { T, TILE, Zone } from '../engine/grid'
import { clamp, dist, facingToDir, lerp } from '../engine/math'
import { STRUCTURES } from '../content/structures'
import { CHAPTERS } from '../content/quests'
import { ITEMS } from '../content/items'
import { ENEMY_SPRITES, CHAR_SCALE } from '../content/animations'
import type { Decal, Player, SimEvent, World } from '../sim/types'
import { ambientAt } from '../sim/light'
import { selectedWeaponId } from '../sim/inventory'
import { drawProp, drawSprite, getImage, getImageScale } from './sprites'
import { TILE_VARIANTS } from './spritegen'
import { WALL_H } from './art-props'
import { WEAPONS } from '../content/weapons'
import { buildPlayerSheet } from './art-characters'
import { drawCrosshair, drawGhost, drawThrowArc, drawThrowableArea, paintFelled } from './overlays'
import { GlPost, type GlLight } from './glpost'
import { SUPPORTER } from '../content/supporter'
import { buildTileData, isHdTile, loadAtlas, loadGfxMode, saveGfxMode, type GfxMode } from './hdlayer'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  color: string
  size: number
  kind: 'blood' | 'spark' | 'ash' | 'ember' | 'smoke' | 'muzzle' | 'dust' | 'soul'
  gravity: number
}

interface Floater {
  x: number
  y: number
  text: string
  color: string
  t: number
}

interface Splat {
  x: number
  y: number
  r: number
  seed: number
}

interface Eyes {
  x: number
  y: number
  t: number
  life: number
}

export interface RenderOptions {
  ghost: { defId: string; tx: number; ty: number; valid: boolean } | null
  demolish: boolean
  focus: { x: number; y: number; label: string } | null
  reducedMotion: boolean
  showMarker: boolean
  /** Same-screen co-op: the camera frames all of these. */
  group?: Player[]
  /** Mouse crosshair in CSS pixels (null with a gamepad or in menus). */
  crosshair?: { sx: number; sy: number; spread: number; melee: boolean } | null
  /** Throwable arc preview toward this aim point (world). */
  throwArc?: { weapon: string; x: number; y: number } | null
}

const hash = (x: number, y: number) => ((x * 73856093) ^ (y * 19349663)) >>> 0
const isWall = (t: number) => t === T.FWALL || t === T.BRICK

export class Renderer {
  readonly canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private W = 0
  private H = 0
  zoom = 4
  private zoomMul = 1
  cam = { x: 0, y: 0 }
  private shake = 0
  private flash: { color: string; a: number } = { color: '0,0,0', a: 0 }
  private ground: HTMLCanvasElement | null = null
  private groundHd = false
  private light: HTMLCanvasElement
  private lightCtx: CanvasRenderingContext2D
  private grain: HTMLCanvasElement
  private particles: Particle[] = []
  private floaters: Floater[] = []
  private splats: Splat[] = []
  private eyes: Eyes[] = []
  private worldSeed = -1
  private time = 0
  /** Players on this screen (for hit markers). */
  localIds: string[] = []
  private hitT = 0
  private killHit = false
  private felledDrawn = 0
  // ——— HD (WebGL) presentation ———
  private hd: GlPost | null = null
  private hdTiles: Uint8Array | undefined
  private hdTilesT = 0
  private eyeLights: GlLight[] = []
  private scareT = 0
  private slowFrames = 0
  private emaDt = 1 / 60
  /** Supporter torch tints by player id (RGB 0..1). */
  torchTint: Record<string, [number, number, number]> = {}

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')!
    this.light = document.createElement('canvas')
    this.lightCtx = this.light.getContext('2d')!
    this.grain = document.createElement('canvas')
    this.grain.width = 256
    this.grain.height = 256
    const g = this.grain.getContext('2d')!
    const img = g.createImageData(256, 256)
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255
      img.data[i] = v
      img.data[i + 1] = v
      img.data[i + 2] = v
      img.data[i + 3] = 255
    }
    g.putImageData(img, 0, 0)
  }

  /** 'hd' turns on the WebGL lighting, HD ground and post-processing; 'classic' is the original look. */
  setGfxMode(mode: GfxMode) {
    saveGfxMode(mode)
    if (mode === 'hd' && !this.hd) {
      const hd = GlPost.create()
      if (!hd) return
      this.hd = hd
      hd.canvas.className = 'hollow-canvas hollow-gl'
      hd.canvas.setAttribute('aria-hidden', 'true')
      this.canvas.parentElement?.insertBefore(hd.canvas, this.canvas)
      hd.resize(this.W, this.H)
      this.hdTiles = undefined
      loadAtlas((atlas) => this.hd?.setAtlas(atlas))
    } else if (mode === 'classic' && this.hd) {
      this.hd.dispose()
      this.hd = null
    }
    this.ground = null // rebuild: HD mode leaves GPU-painted tiles transparent
  }
  /** Release the WebGL layer (called when the game view unmounts). */
  dispose() {
    this.hd?.dispose()
    this.hd = null
  }
  get gfxMode(): GfxMode {
    return this.hd ? 'hd' : 'classic'
  }
  initGfx() {
    this.setGfxMode(loadGfxMode())
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const rect = this.canvas.getBoundingClientRect()
    this.W = Math.max(1, Math.floor(rect.width * dpr))
    this.H = Math.max(1, Math.floor(rect.height * dpr))
    this.canvas.width = this.W
    this.canvas.height = this.H
    // A close, over-the-shoulder camera: about 11 tiles of height on screen.
    this.zoom = clamp(Math.min(this.H / 180, this.W / 300), 2, 9)
    this.light.width = Math.ceil(this.W / 2)
    this.light.height = Math.ceil(this.H / 2)
    this.hd?.resize(this.W, this.H)
  }

  screenToWorld(sx: number, sy: number) {
    const dpr = this.W / Math.max(1, this.canvas.getBoundingClientRect().width)
    const z = this.zoom * this.zoomMul
    return { x: (sx * dpr - this.W / 2) / z + this.cam.x, y: (sy * dpr - this.H / 2) / z + this.cam.y }
  }

  private buildGround(w: World) {
    const g = w.grid
    const c = document.createElement('canvas')
    c.width = g.w * TILE
    c.height = g.h * TILE
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    for (let ty = 0; ty < g.h; ty++)
      for (let tx = 0; tx < g.w; tx++) {
        const t = g.tiles[g.idx(tx, ty)]
        const img = getImage(`tile_${t}_${hash(tx, ty) % TILE_VARIANTS}`)
        // In HD mode the GPU paints these tiles from painterly textures.
        if (img && !(this.hd?.atlasReady && isHdTile(t))) ctx.drawImage(img, tx * TILE, ty * TILE)
        // Ambient occlusion where floor meets wall.
        if (!isWall(t) && t !== T.ROCK && ty > 0) {
          const above = g.tiles[g.idx(tx, ty - 1)]
          if (isWall(above) || above === T.ROCK) {
            ctx.fillStyle = 'rgba(0,0,0,0.45)'
            ctx.fillRect(tx * TILE, ty * TILE, TILE, 4)
          }
        }
      }
    this.ground = c
    this.groundHd = Boolean(this.hd?.atlasReady)
    this.worldSeed = w.seed
    this.splats = []
    this.felledDrawn = 0
  }

  private splat(x: number, y: number, n: number) {
    if (this.splats.length > 520) this.splats.splice(0, 40)
    this.splats.push({ x, y, r: 1 + Math.min(9, n * 0.6), seed: Math.random() * 1000 })
  }

  /** Particles are pooled: dead ones are recycled instead of reallocated. */
  private pool: Particle[] = []
  private spawn(p: Partial<Particle> & { x: number; y: number }) {
    if (this.particles.length > 900) return
    const o = this.pool.pop() ?? ({} as Particle)
    o.vx = 0
    o.vy = 0
    o.life = 0.5
    o.max = 0.5
    o.color = '#fff'
    o.size = 1
    o.kind = 'spark'
    o.gravity = 0
    Object.assign(o, p)
    this.particles.push(o)
  }

  handleEvent(e: SimEvent, reducedMotion: boolean) {
    switch (e.type) {
      case 'blood':
        if (e.amount <= 0) {
          for (let i = 0; i < 8; i++) this.spawn({ x: e.x, y: e.y - 8, vx: (Math.random() - 0.5) * 40, vy: -Math.random() * 30, life: 0.9, max: 0.9, color: '#b88ae8', kind: 'soul' })
          break
        }
        this.splat(e.x, e.y, e.amount)
        for (let i = 0; i < e.amount * 2.5; i++)
          this.spawn({ x: e.x, y: e.y - 10, vx: (Math.random() - 0.5) * 110, vy: -Math.random() * 80, life: 0.55, max: 0.55, color: Math.random() < 0.5 ? '#8a0e0e' : '#5a0606', kind: 'blood', gravity: 260, size: 0.9 + Math.random() * 0.8 })
        break
      case 'spark':
        for (let i = 0; i < 7; i++) this.spawn({ x: e.x, y: e.y - 6, vx: (Math.random() - 0.5) * 140, vy: (Math.random() - 0.5) * 140, life: 0.25, max: 0.25, color: '#ffd9a0', kind: 'spark', size: 0.8 })
        break
      case 'muzzle':
        this.spawn({ x: e.x, y: e.y, life: 0.06, max: 0.06, color: '#fff2c0', size: 4, kind: 'muzzle' })
        for (let i = 0; i < 5; i++) this.spawn({ x: e.x, y: e.y, vx: Math.cos(e.angle) * 60 + (Math.random() - 0.5) * 30, vy: Math.sin(e.angle) * 60 + (Math.random() - 0.5) * 30, life: 0.6, max: 0.6, color: '#77756d', kind: 'smoke', size: 1.6 })
        break
      case 'chips':
        for (let i = 0; i < (e.n ?? 5); i++) this.spawn({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 90, vy: -30 - Math.random() * 50, life: 0.5, max: 0.5, color: e.color, kind: 'spark', gravity: 220, size: 0.9 + Math.random() * 0.6 })
        break
      case 'hit':
        if (e.by && this.localIds.includes(e.by)) {
          this.hitT = 0.2
          this.killHit = e.amount >= 40
        }
        this.floaters.push({ x: e.x + (Math.random() - 0.5) * 6, y: e.y - 10, text: String(e.amount), color: e.color, t: 0 })
        break
      case 'shake':
        if (!reducedMotion) this.shake = Math.min(14, this.shake + e.amount)
        break
      case 'jumpscare':
      case 'scream':
        this.scareT = 1
        break
      case 'flash':
        this.flash = { color: e.color, a: Math.max(this.flash.a, reducedMotion ? e.amount * 0.4 : e.amount) }
        break
      default:
        break
    }
  }

  render(w: World, local: Player, dt: number, opts: RenderOptions) {
    this.time += dt
    if (this.worldSeed !== w.seed || !this.ground) this.buildGround(w)
    if (this.hd?.atlasReady && this.groundHd !== true) this.buildGround(w)
    if (w.felled.length > this.felledDrawn) {
      paintFelled(this.ground!, w, this.felledDrawn, Boolean(this.hd?.atlasReady))
      this.felledDrawn = w.felled.length
    }
    this.hitT = Math.max(0, this.hitT - dt)
    const ctx = this.ctx
    const { W, H } = this
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.imageSmoothingEnabled = false
    if (this.hd) ctx.clearRect(0, 0, W, H)
    else {
      ctx.fillStyle = '#050606'
      ctx.fillRect(0, 0, W, H)
    }
    this.scareT = Math.max(0, this.scareT - dt * 1.6)

    const lead = local.aiming ? 36 : 12
    let tx = local.x + Math.cos(local.facing) * lead
    let ty = local.y - 14 + Math.sin(local.facing) * lead
    let zoomMul = 1
    const group = (opts.group ?? []).filter((p) => p.state !== 'dead')
    if (group.length > 1) {
      const xs = group.map((p) => p.x)
      const ys = group.map((p) => p.y)
      tx = (Math.min(...xs) + Math.max(...xs)) / 2
      ty = (Math.min(...ys) + Math.max(...ys)) / 2 - 14
      const spanW = Math.max(...xs) - Math.min(...xs) + 140
      const spanH = Math.max(...ys) - Math.min(...ys) + 120
      zoomMul = Math.min(1, this.W / this.zoom / spanW, this.H / this.zoom / spanH)
      zoomMul = Math.max(0.45, zoomMul)
    }
    this.zoomMul = lerp(this.zoomMul, zoomMul, 1 - Math.pow(0.05, dt))
    const k = 1 - Math.pow(0.002, dt)
    this.cam.x = lerp(this.cam.x || tx, tx, k)
    this.cam.y = lerp(this.cam.y || ty, ty, k)
    this.shake = Math.max(0, this.shake - dt * 30)
    const z = this.zoom * this.zoomMul
    // Trauma shake: squared falloff and smooth noise, not per-frame random jumps.
    const trauma = (this.shake / 14) ** 2 * 14
    const tt = this.time
    const camX = this.cam.x + (Math.sin(tt * 47) + Math.sin(tt * 83 + 1.7) * 0.6) * 0.5 * trauma / z
    const camY = this.cam.y + (Math.sin(tt * 53 + 0.9) + Math.sin(tt * 71 + 2.3) * 0.6) * 0.5 * trauma / z
    const ox = W / 2 - camX * z
    const oy = H / 2 - camY * z

    const sanity = local.sanity
    const sway = opts.reducedMotion ? 0 : sanity < 40 ? (1 - sanity / 40) * 0.012 : 0
    const worldXform = () => {
      ctx.setTransform(z, 0, 0, z, ox, oy)
      if (sway) {
        ctx.translate(camX, camY)
        ctx.rotate(Math.sin(this.time * 0.7) * sway)
        ctx.scale(1 + Math.sin(this.time * 0.5) * sway, 1 - Math.sin(this.time * 0.5) * sway)
        ctx.translate(-camX, -camY)
      }
    }
    worldXform()

    const viewW = W / z
    const viewH = H / z
    const vx0 = camX - viewW / 2 - 40
    const vy0 = camY - viewH / 2 - 30
    const vx1 = camX + viewW / 2 + 40
    const vy1 = camY + viewH / 2 + 60
    const inView = (x: number, y: number) => x > vx0 && x < vx1 && y > vy0 && y < vy1

    // Ground.
    const gx0 = Math.max(0, Math.floor(vx0))
    const gy0 = Math.max(0, Math.floor(vy0))
    const gw = Math.min(this.ground!.width - gx0, Math.ceil(vx1 - vx0))
    const gh = Math.min(this.ground!.height - gy0, Math.ceil(vy1 - vy0))
    if (gw > 0 && gh > 0) ctx.drawImage(this.ground!, gx0, gy0, gw, gh, gx0, gy0, gw, gh)

    // Floor marks.
    ctx.imageSmoothingEnabled = true
    for (const d of w.decals) if (inView(d.x, d.y)) this.drawDecal(d)
    for (const s of this.splats) if (inView(s.x, s.y)) this.drawSplat(s)
    for (const st of w.structures) {
      if (STRUCTURES[st.def]?.kind !== 'floor') continue
      const x = st.tx * TILE
      const y = st.ty * TILE
      if (inView(x, y)) drawProp(ctx, `s_${st.def}`, x, y, 0, 0)
    }

    for (const a of w.areas) {
      if (!inView(a.x, a.y)) continue
      const fade = 1 - a.t / a.dur
      if (a.type === 'fire') {
        ctx.fillStyle = `rgba(200,80,20,${0.28 * fade})`
        ctx.beginPath()
        ctx.ellipse(a.x, a.y, a.r, a.r * 0.6, 0, 0, Math.PI * 2)
        ctx.fill()
        if (Math.random() < 0.7) this.spawn({ x: a.x + (Math.random() - 0.5) * a.r * 1.6, y: a.y + (Math.random() - 0.5) * a.r, vy: -30 - Math.random() * 30, life: 0.6, max: 0.6, color: Math.random() < 0.5 ? '#ffb050' : '#e0602a', kind: 'ember', size: 1.5 })
      } else if (a.type !== 'salt') {
        drawThrowableArea(ctx, a, this.time)
      } else {
        ctx.fillStyle = `rgba(236,235,228,${0.35 * fade})`
        ctx.beginPath()
        ctx.ellipse(a.x, a.y, a.r * (1.2 - fade * 0.4), a.r * 0.6, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    // ——— Y-sorted world ———
    const items: { y: number; draw: () => void }[] = []
    const push = (y: number, draw: () => void) => items.push({ y, draw })
    const behind = (x0: number, x1: number, yTop: number, yBottom: number) => local.x > x0 - 4 && local.x < x1 + 4 && local.y > yTop && local.y < yBottom

    // Walls with height.
    const tx0 = Math.max(0, Math.floor(vx0 / TILE))
    const ty0 = Math.max(0, Math.floor(vy0 / TILE))
    const tx1 = Math.min(w.grid.w - 1, Math.ceil(vx1 / TILE))
    const ty1 = Math.min(w.grid.h - 1, Math.ceil(vy1 / TILE))
    for (let cy = ty0; cy <= ty1; cy++)
      for (let cx = tx0; cx <= tx1; cx++) {
        const t = w.grid.tiles[w.grid.idx(cx, cy)]
        if (isWall(t)) {
          const x = cx * TILE
          const y = cy * TILE
          const below = w.grid.get(cx, cy + 1)
          const showFace = !isWall(below)
          push(y + 15.5, () => {
            const see = behind(x, x + TILE, y - WALL_H - 10, y + 6)
            if (see) ctx.globalAlpha = 0.42
            if (showFace) drawProp(ctx, `wallface_${t}`, x, y + TILE - WALL_H, 0, 0)
            drawProp(ctx, `wallcap_${t}`, x, y - WALL_H + (showFace ? 0 : 2), 0, 0)
            ctx.globalAlpha = 1
          })
        } else if (t === T.TREE) {
          const img = getImage(`canopy_${hash(cx, cy) % 3}`)
          if (!img) continue
          const px = cx * TILE - 6
          const py = cy * TILE - 22
          push(cy * TILE + 15, () => {
            ctx.globalAlpha = behind(px, px + 28, py, cy * TILE + 8) ? 0.4 : 1
            ctx.drawImage(img, px, py)
            ctx.globalAlpha = 1
          })
        }
      }

    // Doors: closed ones are part of the wall.
    for (const d of w.doors) {
      const x = d.tx * TILE
      const y = d.ty * TILE
      if (!inView(x, y)) continue
      push(y + 15.6, () => {
        if (d.open) {
          ctx.fillStyle = '#2a1e14'
          ctx.fillRect(x, y + TILE - WALL_H, 2, WALL_H)
          ctx.fillRect(x + 14, y + TILE - WALL_H, 2, WALL_H)
          ctx.fillRect(x, y + TILE - WALL_H, TILE, 2)
        } else {
          const see = behind(x, x + TILE, y - WALL_H - 10, y + 6)
          if (see) ctx.globalAlpha = 0.45
          const top = y + TILE - WALL_H
          ctx.fillStyle = d.lock ? '#4a3a32' : '#5a4330'
          ctx.fillRect(x + 1, top, TILE - 2, WALL_H)
          ctx.fillStyle = 'rgba(0,0,0,0.35)'
          for (let i = 1; i < 4; i++) ctx.fillRect(x + 1 + i * 3.5, top, 0.5, WALL_H)
          ctx.fillStyle = '#2a1e14'
          ctx.fillRect(x, top, 1, WALL_H)
          ctx.fillRect(x + 15, top, 1, WALL_H)
          ctx.fillRect(x, top - 2, TILE, 2)
          ctx.fillStyle = d.lock ? '#c0503a' : '#c6b07a'
          ctx.beginPath()
          ctx.arc(x + 12, top + WALL_H * 0.55, 1, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = '#1a120c'
          ctx.fillRect(x, y - WALL_H, TILE, TILE - 2)
          ctx.globalAlpha = 1
        }
      })
    }

    for (const d of w.decor) {
      if (!inView(d.x, d.y)) continue
      if (d.kind === 'lamp') {
        push(d.y + 30, () => drawProp(ctx, 'd_lamp', d.x, d.y - 10, 0.5, 1))
        continue
      }
      push(d.y, () => drawProp(ctx, `d_${d.kind}`, d.x, d.y + 3, 0.5, 1, d.flip))
    }

    for (const n of w.nodes) {
      if (!inView(n.x, n.y) || n.left <= 0) continue
      push(n.y + 2, () => drawProp(ctx, `n_${n.kind}`, n.x, n.y + 4))
    }
    for (const c of w.containers) {
      if (!inView(c.x, c.y)) continue
      push(c.y + 4, () => {
        ctx.globalAlpha = c.searched ? 0.62 : 1
        drawProp(ctx, `c_${c.kind}`, c.x, c.y + 6)
        ctx.globalAlpha = 1
        if (!c.searched) this.glint(c.x + 3, c.y - 10, c.id)
      })
    }
    for (const s of w.specials) {
      if (!inView(s.x, s.y) || s.kind === 'stairs') continue
      push(s.y + 2, () => {
        drawProp(ctx, `sp_${s.kind}`, s.x, s.y + 5)
        const unread = (s.kind === 'note' && !w.lore.includes(s.data)) || ((s.kind === 'shrine' || s.kind === 'remains' || s.kind === 'radio') && !s.done)
        if (unread) {
          const a = 0.5 + Math.sin(this.time * 4 + s.id) * 0.5
          ctx.fillStyle = s.kind === 'note' || s.kind === 'radio' ? `rgba(233,226,211,${a})` : `rgba(184,138,232,${a})`
          ctx.beginPath()
          ctx.arc(s.x, s.y - 10, 1, 0, Math.PI * 2)
          ctx.fill()
        }
      })
    }
    if (w.ghost && inView(w.ghost.x, w.ghost.y)) {
      const gg = w.ghost
      push(gg.y, () => drawGhost(ctx, gg, local.x, this.time))
    }
    for (const pk of w.pickups) {
      if (!inView(pk.x, pk.y)) continue
      push(pk.y, () => {
        const bob = Math.sin(this.time * 3 + pk.id) * 1.5
        ctx.fillStyle = 'rgba(0,0,0,0.35)'
        ctx.beginPath()
        ctx.ellipse(pk.x, pk.y + 2, 5, 1.6, 0, 0, Math.PI * 2)
        ctx.fill()
        const def = ITEMS[pk.stack.item]
        const special = def && (def.rarity === 'rare' || def.rarity === 'relic' || def.kind === 'weapon' || def.kind === 'key')
        if (special) {
          const g = ctx.createRadialGradient(pk.x, pk.y - 5 + bob, 0, pk.x, pk.y - 5 + bob, 10)
          g.addColorStop(0, 'rgba(233,210,160,0.35)')
          g.addColorStop(1, 'rgba(233,210,160,0)')
          ctx.fillStyle = g
          ctx.fillRect(pk.x - 10, pk.y - 15 + bob, 20, 20)
        }
        drawProp(ctx, `icon_${pk.stack.item}`, pk.x, pk.y + 1 + bob)
      })
    }

    for (const s of w.structures) {
      const x = s.tx * TILE
      const y = s.ty * TILE
      if (!inView(x, y)) continue
      const def = STRUCTURES[s.def]
      if (def.kind === 'floor') continue
      const imgId = def.kind === 'door' && s.open ? 's_gate_open' : `s_${s.def}`
      const flat = def.kind === 'trap' || def.id === 'ritualcircle' || def.id === 'bedroll' || def.id === 'deco_candles' || def.id === 'cookfire'
      push(flat ? y : y + 14, () => {
        drawProp(ctx, imgId, x + 8, y + TILE + (flat ? 0 : 2))
        if (def.kind === 'hearth' || def.id === 'brazier') {
          if (s.lit) {
            const fy = def.kind === 'hearth' ? y + 10 : y + 6
            for (let i = 0; i < 5; i++) {
              const h = 3 + Math.abs(Math.sin(this.time * 9 + i * 1.7)) * (def.kind === 'hearth' ? 7 : 5)
              ctx.fillStyle = i === 2 ? '#fff0b0' : i % 2 ? '#ffb050' : '#e0602a'
              ctx.beginPath()
              ctx.ellipse(x + 4 + i * 2, fy - h / 2, 1.4, h / 2, 0, 0, Math.PI * 2)
              ctx.fill()
            }
            if (Math.random() < 0.35) this.spawn({ x: x + 8, y: fy - 4, vx: (Math.random() - 0.5) * 10, vy: -25 - Math.random() * 20, life: 1.1, max: 1.1, color: '#ffb050', kind: 'ember', size: 0.9 })
          }
        }
        if (def.turret) {
          const cx = x + 8
          const cy = y + 6
          ctx.strokeStyle = def.turret.spectralOnly ? '#8a6ab0' : '#22261f'
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.moveTo(cx, cy)
          ctx.lineTo(cx + Math.cos(s.aim) * 8, cy + Math.sin(s.aim) * 8)
          ctx.stroke()
          ctx.lineWidth = 1
          if (s.ammo === 0) {
            ctx.fillStyle = Math.sin(this.time * 6) > 0 ? '#b45a3f' : '#3a1a10'
            ctx.fillRect(x + 7, y - 2, 2, 2)
          }
        }
        if (s.hp < s.maxHp && def.kind !== 'hearth') {
          ctx.fillStyle = 'rgba(0,0,0,0.6)'
          ctx.fillRect(x + 2, y - 8, 12, 1.6)
          ctx.fillStyle = s.hp / s.maxHp > 0.4 ? '#91a08b' : '#b45a3f'
          ctx.fillRect(x + 2, y - 8, (12 * s.hp) / s.maxHp, 1.6)
        }
      })
    }

    const inBeam = (x: number, y: number, range: number) => {
      if (!local.flashlight.on) return false
      const d = dist(local.x, local.y, x, y)
      if (d > range) return false
      const a = Math.atan2(y - local.y, x - local.x)
      return Math.abs(Math.atan2(Math.sin(a - local.facing), Math.cos(a - local.facing))) < 0.45 && w.grid.los(local.x, local.y, x, y)
    }

    for (const e of w.enemies) {
      if (!inView(e.x, e.y)) continue
      if (e.ai === 'hidden' && !inBeam(e.x, e.y, 100) && e.revealedT <= 0) continue
      push(e.y, () => {
        const { dir, flip } = facingToDir(e.facing)
        const sheet = `enemy_${e.def.sprite}`
        const spec = ENEMY_SPRITES[e.def.sprite]
        ctx.fillStyle = 'rgba(0,0,0,0.4)'
        ctx.beginPath()
        ctx.ellipse(e.x, e.y, e.def.radius * 1.1, e.def.radius * 0.45, 0, 0, Math.PI * 2)
        ctx.fill()
        if (e.elite && e.ai !== 'dead') {
          const g = ctx.createRadialGradient(e.x, e.y - 10, 0, e.x, e.y - 10, 22)
          g.addColorStop(0, `rgba(200,30,20,${0.3 + Math.sin(this.time * 6) * 0.1})`)
          g.addColorStop(1, 'rgba(200,30,20,0)')
          ctx.fillStyle = g
          ctx.fillRect(e.x - 22, e.y - 32, 44, 44)
        }
        ctx.globalAlpha = e.def.spectral ? 0.84 : e.ai === 'hidden' ? 0.6 : e.ai === 'dead' ? clamp(1 - (e.deadT - 4) / 4, 0, 1) : 1
        drawSprite(ctx, sheet, e.anim.anim, e.anim.frame, dir, flip, e.x, e.y)
        if (e.hitFlash > 0) {
          ctx.globalCompositeOperation = 'lighter'
          ctx.globalAlpha = 0.7
          drawSprite(ctx, sheet, e.anim.anim, e.anim.frame, dir, flip, e.x, e.y)
          ctx.globalCompositeOperation = 'source-over'
        }
        ctx.globalAlpha = 1
        const h = spec.frame.originY / CHAR_SCALE
        if (e.ai === 'windup') {
          ctx.fillStyle = `rgba(230,60,40,${0.55 + Math.sin(this.time * 30) * 0.3})`
          ctx.beginPath()
          ctx.moveTo(e.x - 2, e.y - h - 4)
          ctx.lineTo(e.x + 2, e.y - h - 4)
          ctx.lineTo(e.x, e.y - h)
          ctx.fill()
        }
        if (e.burnT > 0 && Math.random() < 0.6) this.spawn({ x: e.x + (Math.random() - 0.5) * 8, y: e.y - Math.random() * h, vy: -30, life: 0.4, max: 0.4, color: '#ffb050', kind: 'ember' })
        if (e.def.tier === 'major' && e.ai !== 'dead' && e.ai !== 'dormant') {
          ctx.fillStyle = 'rgba(0,0,0,0.6)'
          ctx.fillRect(e.x - 18, e.y - h - 8, 36, 2.4)
          ctx.fillStyle = '#b45a3f'
          ctx.fillRect(e.x - 18, e.y - h - 8, (36 * e.hp) / e.def.hp, 2.4)
        }
      })
    }

    for (const ph of w.phantoms) {
      if (!inView(ph.x, ph.y)) continue
      push(ph.y, () => {
        const { dir, flip } = facingToDir(ph.facing)
        ctx.globalAlpha = ph.still ? 0.8 : 0.55 + Math.sin(this.time * 20 + ph.id) * 0.2
        drawSprite(ctx, `enemy_${ph.sprite}`, ph.anim.anim, ph.anim.frame, dir, flip, ph.x + (ph.still ? 0 : (Math.random() - 0.5) * 1.5), ph.y)
        ctx.globalAlpha = 1
      })
    }

    for (const n of w.npcs) {
      if (!inView(n.x, n.y)) continue
      if (!this.npcSheets.has(n.id)) {
        buildPlayerSheet(`npc_${n.id}`, n.appearance)
        this.npcSheets.add(n.id)
      }
      push(n.y, () => {
        const { dir, flip } = facingToDir(n.facing)
        ctx.fillStyle = 'rgba(0,0,0,0.4)'
        ctx.beginPath()
        ctx.ellipse(n.x, n.y, 6, 2.2, 0, 0, Math.PI * 2)
        ctx.fill()
        drawSprite(ctx, `npc_${n.id}`, n.anim.anim, n.anim.frame, dir, flip, n.x, n.y)
        if (dist(n.x, n.y, local.x, local.y) < 90) this.nameTag(n.name + (n.vendor ? '' : n.state === 'waiting' ? ' — help!' : ''), n.x, n.y - 31, n.vendor ? '#c6a268' : n.state === 'waiting' ? '#e08a6a' : '#cec7b8')
        if (n.carry.length) drawProp(ctx, `icon_${n.carry[0].item}`, n.x + 5, n.y - 14)
      })
    }
    const coop = w.players.length > 1
    for (const p of w.players) {
      if (!inView(p.x, p.y)) continue
      if (p.state === 'hidden') {
        if (p === local) push(p.y, () => {
          ctx.fillStyle = `rgba(233,226,211,${0.5 + Math.sin(this.time * 2) * 0.2})`
          ctx.fillRect(p.x - 2.5, p.y - 16, 1.2, 0.8)
          ctx.fillRect(p.x + 1.3, p.y - 16, 1.2, 0.8)
        })
        continue
      }
      push(p.y, () => {
        if (coop) {
          ctx.strokeStyle = p.color
          ctx.globalAlpha = 0.8
          ctx.lineWidth = 0.8
          ctx.beginPath()
          ctx.ellipse(p.x, p.y, 7.5, 3, 0, 0, Math.PI * 2)
          ctx.stroke()
          ctx.globalAlpha = 1
        }
        this.drawPlayer(p)
        if (coop && p !== local) this.nameTag(p.name, p.x, p.y - 33, p.color)
        if (p.state === 'downed') this.nameTag('DOWN — hold E to revive', p.x, p.y - 26, '#e05a4a')
      })
    }

    items.sort((a, b) => a.y - b.y)
    for (const it of items) it.draw()

    for (const pr of w.projectiles) {
      if (!inView(pr.x, pr.y)) continue
      if (pr.thrown) {
        const total = Math.max(0.01, dist(pr.x, pr.y, pr.thrown.tx, pr.thrown.ty) / 260 + pr.life)
        const t = 1 - pr.life / total
        const arc = Math.sin(clamp(t, 0, 1) * Math.PI) * 12
        drawProp(ctx, `wpn_${pr.thrown.weapon}`, pr.x, pr.y - arc, 0.5, 0.5)
        continue
      }
      ctx.strokeStyle = pr.type === 'spectral' ? 'rgba(200,170,255,0.9)' : 'rgba(255,236,190,0.95)'
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(pr.x, pr.y - 4)
      ctx.lineTo(pr.x - pr.vx * 0.014, pr.y - 4 - pr.vy * 0.014)
      ctx.stroke()
    }

    const zone = w.grid.zoneAt(local.x, local.y)
    if (!opts.reducedMotion) {
      if (zone !== Zone.FACILITY && zone !== Zone.INTERIOR && zone !== Zone.CHAPEL && (w.clock.phase !== 'day' || Math.random() < 0.35 || w.event?.id === 'ashstorm') && Math.random() < (w.event?.id === 'ashstorm' ? 1 : 0.8))
        for (let k = 0; k < (w.event?.id === 'ashstorm' ? 4 : 1); k++)
        this.spawn({ x: camX + (Math.random() - 0.5) * viewW, y: camY - viewH / 2 - 5, vx: 8 + Math.random() * 6, vy: 14 + Math.random() * 10, life: 6, max: 6, color: Math.random() < 0.15 ? '#e07a3c' : '#9a968c', kind: 'ash', size: 0.8 })
      if ((zone === Zone.FACILITY || zone === Zone.INTERIOR || zone === Zone.CHAPEL) && Math.random() < 0.2)
        this.spawn({ x: camX + (Math.random() - 0.5) * viewW, y: camY + (Math.random() - 0.5) * viewH, vx: (Math.random() - 0.5) * 3, vy: -2, life: 4, max: 4, color: '#cfc6b0', kind: 'dust', size: 0.6 })
    }

    for (const p of this.particles) {
      p.life -= dt
      p.vy += p.gravity * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.kind === 'blood' && p.life <= 0 && Math.random() < 0.35) this.splat(p.x, p.y + 10, 1)
      const a = clamp(p.life / p.max, 0, 1)
      if (p.kind === 'muzzle') {
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2)
        ctx.fill()
        continue
      }
      ctx.globalAlpha = p.kind === 'ash' || p.kind === 'dust' ? Math.min(1, a * 3) * (p.kind === 'dust' ? 0.25 : 0.7) : a
      ctx.fillStyle = p.color
      ctx.fillRect(p.x, p.y, p.size, p.size)
    }
    ctx.globalAlpha = 1
    let alive = 0
    for (const q of this.particles) {
      if (q.life > 0) this.particles[alive++] = q
      else if (this.pool.length < 1000) this.pool.push(q)
    }
    this.particles.length = alive

    // ——— Lighting ———
    if (this.hd && !this.hd.lost) {
      this.hdFrame(w, local, dt, ox, oy, z)
      // Everything after this point (glowing eyes, prompts, numbers, HUD) draws
      // unlit on top of the WebGL image.
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, W, H)
    } else this.renderLighting(w, local, camX, camY, sway)

    // ——— Things that shine through the dark ———
    worldXform()
    ctx.globalCompositeOperation = 'lighter'
    for (const e of w.enemies) {
      if (e.ai === 'dead' || e.ai === 'hidden' || e.ai === 'dormant' || !inView(e.x, e.y)) continue
      const spec = ENEMY_SPRITES[e.def.sprite]
      if (e.revealedT > 0) {
        const { dir, flip } = facingToDir(e.facing)
        ctx.globalAlpha = 0.55
        drawSprite(ctx, `enemy_${e.def.sprite}`, e.anim.anim, e.anim.frame, dir, flip, e.x, e.y)
        ctx.globalAlpha = 1
      }
      if (spec.eyes) this.glowEyes(e.x, e.y, e.facing, spec.eyes, 1)
    }
    for (const ph of w.phantoms) {
      const spec = ENEMY_SPRITES[ph.sprite]
      if (spec?.eyes && inView(ph.x, ph.y)) this.glowEyes(ph.x, ph.y, ph.facing, spec.eyes, 0.8)
    }
    this.updateEyes(w, local, dt, inBeam)
    // Supporters: the founder's aura (drifting embers) and the salute emote.
    for (const p of w.players) {
      if (!p.perks || p.state === 'dead' || !inView(p.x, p.y)) continue
      if (SUPPORTER[p.perks.tier].aura && Math.random() < dt * 6) this.spawn({ x: p.x + (Math.random() - 0.5) * 10, y: p.y - 4 - Math.random() * 14, vx: (Math.random() - 0.5) * 6, vy: -8 - Math.random() * 8, life: 1.2, max: 1.2, color: Math.random() < 0.5 ? '#f0c060' : '#ffe0a0', kind: 'ember', size: 0.7 })
      if (p.emoteT > 0) {
        const a = Math.min(1, p.emoteT / 0.4)
        const bob = Math.sin((2.4 - p.emoteT) * 6) * 1.2
        ctx.globalAlpha = a
        ctx.fillStyle = '#f0c060'
        ctx.font = 'bold 8px "IBM Plex Mono", monospace'
        ctx.textAlign = 'center'
        ctx.fillText('✦', p.x, p.y - 30 + bob)
        ctx.font = '4px "IBM Plex Mono", monospace'
        ctx.fillText('SALUTE', p.x, p.y - 25 + bob)
        ctx.globalAlpha = 1
      }
    }
    ctx.globalCompositeOperation = 'source-over'

    if (opts.ghost) {
      ctx.strokeStyle = 'rgba(198,162,104,0.35)'
      ctx.lineWidth = 0.6
      ctx.setLineDash([3, 3])
      ctx.beginPath()
      ctx.arc(w.hearth.x, w.hearth.y, 220, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
      const gx = opts.ghost.tx * TILE
      const gy = opts.ghost.ty * TILE
      ctx.globalAlpha = 0.6
      if (!opts.demolish) drawProp(ctx, `s_${opts.ghost.defId}`, gx + 8, gy + TILE + 2)
      ctx.globalAlpha = 1
      ctx.strokeStyle = opts.demolish ? '#b45a3f' : opts.ghost.valid ? '#91a08b' : '#b45a3f'
      ctx.strokeRect(gx + 0.5, gy + 0.5, TILE - 1, TILE - 1)
    }

    if (opts.focus) {
      const f = opts.focus
      const a = 0.6 + Math.sin(this.time * 6) * 0.3
      ctx.strokeStyle = `rgba(233,226,211,${a})`
      ctx.lineWidth = 0.7
      const r = 8
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const cx = f.x + dx * r
        const cy = f.y - 4 + dy * r
        ctx.beginPath()
        ctx.moveTo(cx - dx * 3, cy)
        ctx.lineTo(cx, cy)
        ctx.lineTo(cx, cy - dy * 3)
        ctx.stroke()
      }
    }

    if (opts.throwArc) drawThrowArc(ctx, local, opts.throwArc.weapon, opts.throwArc.x, opts.throwArc.y, this.time)

    ctx.font = 'bold 6px "IBM Plex Mono", monospace'
    ctx.textAlign = 'center'
    for (const f of this.floaters) {
      f.t += dt
      ctx.globalAlpha = clamp(1 - f.t / 0.9, 0, 1)
      ctx.fillStyle = '#000'
      ctx.fillText(f.text, f.x + 0.5, f.y - f.t * 18 + 0.5)
      ctx.fillStyle = f.color
      ctx.fillText(f.text, f.x, f.y - f.t * 18)
    }
    ctx.globalAlpha = 1
    this.floaters = this.floaters.filter((f) => f.t < 0.9)

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    if (opts.showMarker) this.drawQuestMarker(w, local, ox, oy)
    this.post(local, w)
    if (opts.crosshair) {
      const c = opts.crosshair
      const dpr = this.W / Math.max(1, this.canvas.getBoundingClientRect().width)
      const m = this.screenToWorld(c.sx, c.sy)
      const hostile = w.enemies.some((e) => e.ai !== 'dead' && e.ai !== 'dormant' && e.ai !== 'hidden' && dist(m.x, m.y, e.x, e.y - 7) < e.def.radius + 5)
      drawCrosshair(ctx, { x: c.sx * dpr, y: c.sy * dpr, spread: c.spread, hostile, interact: Boolean(opts.focus), melee: c.melee, hit: this.hitT, kill: this.killHit }, dpr)
    }
  }

  private npcSheets = new Set<number>()

  private nameTag(text: string, x: number, y: number, color: string) {
    const ctx = this.ctx
    ctx.font = '600 4.4px "IBM Plex Mono", monospace'
    ctx.textAlign = 'center'
    ctx.fillStyle = 'rgba(0,0,0,0.7)'
    ctx.fillText(text, x + 0.4, y + 0.4)
    ctx.fillStyle = color
    ctx.fillText(text, x, y)
  }

  private glint(x: number, y: number, id: number) {
    if (Math.sin(this.time * 3 + id) < 0.9) return
    this.ctx.fillStyle = 'rgba(233,226,211,0.85)'
    this.ctx.fillRect(x, y, 0.8, 0.8)
  }

  private glowEyes(x: number, y: number, facing: number, eyes: { y: number; dx: number; color: string }, k: number) {
    const ctx = this.ctx
    const { dir, flip } = facingToDir(facing)
    if (dir === 2) return
    const ey = y - eyes.y / CHAR_SCALE
    const pts = dir === 0 ? (eyes.dx ? [-eyes.dx, eyes.dx] : [0]) : [flip ? -eyes.dx - 1 : eyes.dx + 1]
    if (this.hd && this.eyeLights.length < 8) {
      const c = eyes.color.split(',').map((v) => Number(v) / 255) as [number, number, number]
      this.eyeLights.push({ x, y: ey + 4, r: 18, s: 0.55 * k, color: c, shadows: false })
    }
    for (const dx of pts) {
      const ex = x + dx / CHAR_SCALE
      const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, 3)
      g.addColorStop(0, `rgba(${eyes.color},${0.95 * k})`)
      g.addColorStop(1, `rgba(${eyes.color},0)`)
      ctx.fillStyle = g
      ctx.fillRect(ex - 3, ey - 3, 6, 6)
    }
  }

  /** Pairs of eyes in the dark woods at night that blink away when the torch finds them. */
  private updateEyes(w: World, local: Player, dt: number, inBeam: (x: number, y: number, r: number) => boolean) {
    const night = w.clock.phase !== 'day' || !w.clock.running
    const zone = w.grid.zoneAt(local.x, local.y)
    const outside = zone === Zone.SURFACE || zone === Zone.SETTLEMENT || zone === Zone.SHRINE
    if (night && outside && w.clock.running && this.eyes.length < 6 && Math.random() < dt * 0.5) {
      const a = Math.random() * Math.PI * 2
      const r = 110 + Math.random() * 90
      const x = local.x + Math.cos(a) * r
      const y = local.y + Math.sin(a) * r
      const tile = w.grid.get(Math.floor(x / TILE), Math.floor(y / TILE))
      if (tile === T.TREE || tile === T.GRASS || tile === T.DIRT) this.eyes.push({ x, y: y - 10, t: 0, life: 4 + Math.random() * 6 })
    }
    const ctx = this.ctx
    for (const e of this.eyes) {
      e.t += dt
      if (inBeam(e.x, e.y + 10, 200) || dist(e.x, e.y, local.x, local.y) < 70) e.life = Math.min(e.life, e.t + 0.15)
      const a = Math.min(1, e.t / 0.8, (e.life - e.t) / 0.4)
      const blink = Math.sin(this.time * 2 + e.x) > 0.97 ? 0 : 1
      if (a <= 0) continue
      for (const dx of [-1.4, 1.4]) {
        const g = ctx.createRadialGradient(e.x + dx, e.y, 0, e.x + dx, e.y, 2.4)
        g.addColorStop(0, `rgba(230,220,180,${0.85 * a * blink})`)
        g.addColorStop(1, 'rgba(230,220,180,0)')
        ctx.fillStyle = g
        ctx.fillRect(e.x + dx - 2.4, e.y - 2.4, 4.8, 4.8)
      }
    }
    this.eyes = this.eyes.filter((e) => e.t < e.life)
  }

  private drawSplat(s: Splat) {
    const ctx = this.ctx
    let seed = s.seed
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
    ctx.fillStyle = 'rgba(92,8,8,0.82)'
    ctx.beginPath()
    ctx.ellipse(s.x, s.y, s.r, s.r * 0.6, rnd() * 3, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(70,4,6,0.85)'
    const n = 3 + Math.floor(s.r * 1.5)
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2
      const r = s.r * (0.8 + rnd() * 1.6)
      ctx.beginPath()
      ctx.ellipse(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r * 0.6, 0.4 + rnd() * s.r * 0.25, 0.3 + rnd() * s.r * 0.18, a, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = 'rgba(160,30,30,0.35)'
    ctx.beginPath()
    ctx.ellipse(s.x - s.r * 0.3, s.y - s.r * 0.2, s.r * 0.35, s.r * 0.2, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  private drawDecal(d: Decal) {
    const ctx = this.ctx
    ctx.save()
    ctx.translate(d.x, d.y)
    ctx.rotate(d.kind === 'writing' || d.kind === 'handprint' ? (d.rot - Math.PI) * 0.04 : d.rot)
    ctx.scale(d.scale, d.scale)
    const blob = (rx: number, ry: number, color: string) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    switch (d.kind) {
      case 'pool':
        blob(7, 4.4, 'rgba(70,4,6,0.85)')
        blob(4, 2.6, 'rgba(110,12,12,0.7)')
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = 'rgba(70,4,6,0.8)'
          ctx.beginPath()
          ctx.ellipse(Math.cos(i * 1.3) * 8, Math.sin(i * 1.7) * 5, 1.4, 0.9, 0, 0, Math.PI * 2)
          ctx.fill()
        }
        break
      case 'drag':
        ctx.fillStyle = 'rgba(80,8,8,0.55)'
        ctx.fillRect(-3.5, -1, 7, 2)
        break
      case 'smear':
        ctx.fillStyle = 'rgba(90,14,12,0.5)'
        ctx.beginPath()
        ctx.ellipse(0, 0, 9, 2.4, 0, 0, Math.PI * 2)
        ctx.fill()
        break
      case 'handprint':
        ctx.fillStyle = 'rgba(110,10,10,0.8)'
        ctx.beginPath()
        ctx.ellipse(0, 1, 2.2, 2.6, 0, 0, Math.PI * 2)
        ctx.fill()
        for (let i = 0; i < 4; i++) ctx.fillRect(-2 + i * 1.3, -4.5, 0.9, 3.4)
        ctx.fillRect(2.2, -0.5, 2.2, 0.9)
        ctx.fillRect(-1, 3, 0.8, 3)
        break
      case 'writing':
        ctx.font = 'italic 600 9px "Cormorant Garamond", serif'
        ctx.textAlign = 'center'
        ctx.fillStyle = 'rgba(110,10,10,0.85)'
        ctx.fillText(d.text ?? '', 0, 0)
        ctx.fillRect(-12, 1.5, 0.6, 3)
        ctx.fillRect(9, 1.5, 0.6, 4)
        break
      case 'papers':
        for (let i = 0; i < 3; i++) {
          ctx.save()
          ctx.rotate(i * 0.8)
          ctx.fillStyle = i % 2 ? 'rgba(220,212,190,0.85)' : 'rgba(200,192,170,0.85)'
          ctx.fillRect(-2 + i * 2, -1.5 + i, 4, 3)
          ctx.restore()
        }
        break
      case 'glass':
        ctx.fillStyle = 'rgba(190,220,215,0.7)'
        for (let i = 0; i < 8; i++) ctx.fillRect(Math.cos(i * 2.1) * 5, Math.sin(i * 1.3) * 3, 0.8, 0.6)
        break
      case 'puddle':
        blob(7, 3.6, 'rgba(14,22,24,0.75)')
        ctx.fillStyle = 'rgba(150,170,170,0.25)'
        ctx.fillRect(-3, -1.5, 4, 0.6)
        break
      case 'oil':
        blob(6, 3.2, 'rgba(6,6,6,0.85)')
        ctx.fillStyle = 'rgba(120,110,160,0.3)'
        ctx.fillRect(-2, -1, 3, 0.5)
        break
      case 'drain':
        ctx.strokeStyle = 'rgba(20,20,18,0.9)'
        ctx.lineWidth = 0.6
        ctx.beginPath()
        ctx.arc(0, 0, 3, 0, Math.PI * 2)
        ctx.stroke()
        for (let i = -2; i <= 2; i += 1) ctx.fillRect(i, -2.6, 0.4, 5.2)
        break
      case 'crack':
        ctx.strokeStyle = 'rgba(20,18,14,0.7)'
        ctx.lineWidth = 0.5
        ctx.beginPath()
        ctx.moveTo(-6, 0)
        ctx.lineTo(-2, 1)
        ctx.lineTo(0, -1)
        ctx.lineTo(4, 1.5)
        ctx.lineTo(7, 0)
        ctx.stroke()
        break
      case 'symbol':
      case 'circle': {
        const col = d.kind === 'symbol' ? 'rgba(130,20,20,0.7)' : 'rgba(220,214,196,0.55)'
        ctx.strokeStyle = col
        ctx.lineWidth = 0.5
        ctx.beginPath()
        ctx.arc(0, 0, 7, 0, Math.PI * 2)
        ctx.stroke()
        ctx.beginPath()
        for (let i = 0; i <= 5; i++) {
          const a = ((i * 2) / 5) * Math.PI * 2 - Math.PI / 2
          if (i === 0) ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7)
          else ctx.lineTo(Math.cos(a) * 7, Math.sin(a) * 7)
        }
        ctx.stroke()
        break
      }
      case 'rug':
        ctx.fillStyle = 'rgba(80,30,26,0.75)'
        ctx.fillRect(-8, -5, 16, 10)
        ctx.strokeStyle = 'rgba(160,120,70,0.5)'
        ctx.lineWidth = 0.5
        ctx.strokeRect(-7, -4, 14, 8)
        break
      case 'scorch': {
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 8)
        g.addColorStop(0, 'rgba(6,4,2,0.8)')
        g.addColorStop(1, 'rgba(6,4,2,0)')
        ctx.fillStyle = g
        ctx.fillRect(-8, -8, 16, 16)
        break
      }
    }
    ctx.restore()
  }

  private drawPlayer(p: Player) {
    const ctx = this.ctx
    const { dir, flip } = facingToDir(p.facing)
    ctx.fillStyle = 'rgba(0,0,0,0.42)'
    ctx.beginPath()
    ctx.ellipse(p.x, p.y, 6.5, 2.4, 0, 0, Math.PI * 2)
    ctx.fill()
    if (p.state === 'dead' && p.respawnT < 3) ctx.globalAlpha = p.respawnT / 3
    const weaponId = selectedWeaponId(p)
    const weaponBehind = dir === 2
    if (weaponBehind) this.drawWeapon(p, weaponId, dir, flip)
    drawSprite(ctx, `player_${p.id}`, p.anim.anim, p.anim.frame, dir, flip, p.x, p.y)
    if (p.hurtT > 0 && Math.floor(p.hurtT * 20) % 2 === 0) {
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 0.5
      drawSprite(ctx, `player_${p.id}`, p.anim.anim, p.anim.frame, dir, flip, p.x, p.y)
      ctx.globalCompositeOperation = 'source-over'
    }
    ctx.globalAlpha = p.state === 'dead' && p.respawnT < 3 ? p.respawnT / 3 : 1
    if (!weaponBehind) this.drawWeapon(p, weaponId, dir, flip)
    ctx.globalAlpha = 1
    if (p.soul) {
      ctx.fillStyle = `rgba(184,138,232,${0.4 + Math.sin(this.time * 3) * 0.3})`
      ctx.beginPath()
      ctx.arc(p.x, p.y - 30, 1, 0, Math.PI * 2)
      ctx.fill()
    }
    if (p.state === 'possessed') {
      for (let i = 0; i < 2; i++) this.spawn({ x: p.x + (Math.random() - 0.5) * 12, y: p.y - Math.random() * 26, vy: -10, life: 0.6, max: 0.6, color: '#5a1030', kind: 'smoke', size: 1.6 })
    }
  }

  private drawWeapon(p: Player, weaponId: string, dir: 0 | 1 | 2, flip: boolean) {
    if (weaponId === 'fists' || p.state === 'dead' || p.state === 'downed' || p.state === 'absorb') return
    const img = getImage(`wpn_${weaponId}`)
    if (!img) return
    const sc = getImageScale(`wpn_${weaponId}`)
    const weapon = WEAPONS[weaponId]
    const ctx = this.ctx
    const anim = p.anim.anim
    const prog = p.anim.def ? (p.anim.frame + 0.5) / p.anim.def.frames : 0
    let angle: number
    if (weapon.kind === 'ranged' && (anim === 'aim' || anim === 'shoot' || p.aiming)) angle = p.facing
    else if (anim === 'attack') angle = p.facing + lerp(-1.5, 1.1, prog) * (flip ? -1 : 1)
    else if (anim === 'heavy') angle = p.facing + lerp(-2.4, 1.3, prog) * (flip ? -1 : 1)
    else if (anim === 'throw') angle = p.facing + lerp(-2.2, 0.4, prog) * (flip ? -1 : 1)
    else if (anim === 'block') angle = p.facing - 1.3 * (flip ? -1 : 1)
    else if (anim === 'reload') angle = Math.PI / 2 + (flip ? 0.4 : -0.4)
    else angle = dir === 1 ? (flip ? Math.PI - 1.1 : 1.1) : dir === 0 ? 1.3 : -1.9
    const aimish = weapon.kind === 'ranged' && (anim === 'aim' || anim === 'shoot' || p.aiming)
    const hand = dir === 1 ? { x: flip ? -4 : 4, y: aimish ? -16 : -12 } : dir === 0 ? { x: aimish ? 0 : 5.5, y: aimish ? -15 : -11 } : { x: -5, y: -13 }
    ctx.save()
    ctx.translate(p.x + hand.x, p.y + hand.y)
    ctx.rotate(angle)
    if (Math.cos(angle) < 0) ctx.scale(1, -1)
    ctx.drawImage(img, -1.5, -img.height / sc / 2, img.width / sc, img.height / sc)
    ctx.restore()
  }

  /** Build this frame's lights and atmosphere and hand everything to the WebGL layer. */
  private hdFrame(w: World, local: Player, dt: number, ox: number, oy: number, z: number) {
    const hd = this.hd!
    // Tile texture: refreshed when doors, walls or felled trees change (cheap: one byte per tile).
    this.hdTilesT -= dt
    if (!this.hdTiles || this.hdTilesT <= 0) {
      this.hdTiles = buildTileData(w, this.hdTiles)
      hd.setTiles(this.hdTiles, w.grid.w, w.grid.h)
      this.hdTilesT = 0.3
    }
    const lights: GlLight[] = []
    const mix = (c: string, k: number): [number, number, number] => {
      const [r, g, b] = c.split(',').map((v) => Number(v) / 255)
      return [1 + (r - 1) * k, 1 + (g - 1) * k, 1 + (b - 1) * k]
    }
    for (const s of w.structures) {
      const def = STRUCTURES[s.def]
      if (!def.light || !s.lit) continue
      const fire = def.kind === 'hearth' || def.id === 'brazier' || def.id === 'cookfire' || def.id === 'deco_candles'
      const flick = fire ? 1 + Math.sin(this.time * 11 + s.id) * 0.05 + Math.sin(this.time * 23 + s.id * 3) * 0.04 + (Math.random() - 0.5) * 0.03 : 1
      const r = def.light * flick * (def.kind === 'hearth' ? 0.5 + 0.5 * (s.hp / s.maxHp) : 1)
      lights.push({ x: s.tx * TILE + 8, y: s.ty * TILE + 10, r: r * 1.15, s: 1.05 * flick, color: mix(def.lightColor ?? '255,200,140', fire ? 0.55 : 0.3), shadows: true })
    }
    if (w.flags.power && w.horror.lightsOutT <= 0) {
      for (const d of w.decor) {
        if (d.kind !== 'lamp' || Math.abs(d.x - local.x) > 300 || Math.abs(d.y - local.y) > 220) continue
        const f = Math.sin(this.time * 37 + d.x) + Math.sin(this.time * 13 + d.y)
        if (f > 1.85) continue
        lights.push({ x: d.x, y: d.y + 2, r: 72, s: f < -1.5 ? 0.45 : 0.85, color: [0.95, 0.92, 0.75], shadows: true })
      }
    }
    for (const a of w.areas) {
      if (a.type === 'fire') lights.push({ x: a.x, y: a.y, r: a.r * 2.8, s: (1 - a.t / a.dur) * (1 + (Math.random() - 0.5) * 0.15), color: [1, 0.6, 0.3], shadows: true })
      else if (a.type === 'flare') {
        const f = 1 - (a.t / a.dur) * 0.5
        lights.push({ x: a.x, y: a.y, r: a.r * 2.3 * f, s: 1.05 + (Math.random() - 0.5) * 0.12, color: [1, 0.3, 0.22], shadows: true })
      }
    }
    if (w.ghost) lights.push({ x: w.ghost.x, y: w.ghost.y, r: 34, s: 0.5, color: [0.65, 0.78, 0.92], shadows: false })
    for (const p of this.particles) if (p.kind === 'muzzle') lights.push({ x: p.x, y: p.y + 6, r: 90, s: 1.2, color: [1, 0.9, 0.65], shadows: true })
    for (const s of w.specials) if ((s.kind === 'shrine' || s.kind === 'remains') && !s.done) lights.push({ x: s.x, y: s.y, r: 44, s: 0.6, color: [0.72, 0.55, 0.92], shadows: false })
    for (const p of w.players) {
      if (p.state === 'dead') continue
      lights.push({ x: p.x, y: p.y - 2, r: 42, s: 0.5, color: [0.86, 0.84, 0.8], shadows: false })
      if (p.flashlight.on) {
        const weak = p.flashlight.battery < 15 ? 0.6 + Math.random() * 0.2 : 1
        const tint = p.perks ? SUPPORTER[p.perks.tier].torchTint : this.torchTint[p.id] ?? [1, 0.95, 0.85]
        lights.push({ x: p.x + Math.cos(p.facing) * 3, y: p.y - 1 + Math.sin(p.facing) * 3, r: 200 * weak, s: 1.25, color: tint, cone: { dx: Math.cos(p.facing), dy: Math.sin(p.facing), cos: Math.cos(0.46) }, shadows: true })
      }
    }
    lights.push(...this.eyeLights)
    this.eyeLights = []
    // Nearest first, so the cap drops far-away lights.
    const cx = this.cam.x
    const cy = this.cam.y
    lights.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - a.r - (Math.hypot(b.x - cx, b.y - cy) - b.r))

    const amb = ambientAt(w, local.x, local.y)
    const base = clamp(amb * 1.35, 0.03, 1)
    const day = clamp((amb - 0.12) / 0.5, 0, 1)
    const zone = w.grid.zoneAt(local.x, local.y)
    const outdoors = zone !== Zone.FACILITY && zone !== Zone.INTERIOR && zone !== Zone.CHAPEL
    const rainyDay = ((w.clock.day * 7919 + 13) % 10) < 4
    const rain = outdoors && w.clock.running && rainyDay && w.event?.id !== 'ashstorm' ? (w.clock.phase === 'day' ? 0.45 : 0.85) : 0
    const fog = (w.event?.id === 'fog' ? 0.8 : w.clock.phase === 'night' ? 0.17 : w.clock.phase === 'dusk' ? 0.11 : 0.05) + (zone === Zone.MARSH ? 0.22 : 0) + (zone === Zone.FACILITY ? 0.04 : 0) + rain * 0.08
    hd.render(this.canvas, {
      W: this.W,
      H: this.H,
      ox,
      oy,
      zoom: z,
      time: this.time,
      ambient: base,
      ambientColor: [0.6 + 0.4 * day, 0.66 + 0.33 * day, 0.9 + 0.08 * day],
      lights,
      sanity: clamp(local.sanity / 100, 0, 1),
      scare: this.scareT,
      fog,
      rain,
      blood: w.event?.id === 'bloodmoon' || w.finale?.active ? 1 : 0,
      cold: local.warmth < 20 ? 1 - local.warmth / 20 : 0,
      hidden: local.state === 'hidden' ? 1 : 0,
      hurt: local.hp < local.maxHp * 0.3 && local.state !== 'dead' ? 0.5 : 0,
      key: [local.x * z + ox, (local.y - 12) * z + oy],
    })
    // Frame governor: if frames keep running long, lower the light-buffer resolution.
    this.emaDt += (dt - this.emaDt) * 0.05
    this.slowFrames = this.emaDt > 1 / 48 ? this.slowFrames + 1 : 0
    if (this.slowFrames > 120) {
      hd.degrade()
      this.slowFrames = 0
    }
  }

  private renderLighting(w: World, local: Player, camX: number, camY: number, sway: number) {
    const lc = this.lightCtx
    const LW = this.light.width
    const LH = this.light.height
    const z = this.zoom * this.zoomMul
    const toL = (x: number, y: number) => ({ x: ((x - camX) * z + this.W / 2) / 2, y: ((y - camY) * z + this.H / 2) / 2 })
    const scale = z / 2

    const ambient = ambientAt(w, local.x, local.y)
    const dark = clamp(1 - ambient * 1.3, 0, 0.965)
    lc.globalCompositeOperation = 'source-over'
    lc.clearRect(0, 0, LW, LH)
    lc.fillStyle = `rgba(3,4,6,${dark})`
    lc.fillRect(0, 0, LW, LH)
    if (dark < 0.02) return
    lc.globalCompositeOperation = 'destination-out'
    const glow = (x: number, y: number, r: number, strength = 1) => {
      const p = toL(x, y)
      const rr = r * scale
      if (p.x < -rr || p.y < -rr || p.x > LW + rr || p.y > LH + rr) return
      const g = lc.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr)
      g.addColorStop(0, `rgba(0,0,0,${strength})`)
      g.addColorStop(0.55, `rgba(0,0,0,${strength * 0.6})`)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      lc.fillStyle = g
      lc.fillRect(p.x - rr, p.y - rr, rr * 2, rr * 2)
    }
    const warm: { x: number; y: number; r: number; c: string }[] = []
    for (const s of w.structures) {
      const def = STRUCTURES[s.def]
      if (!def.light || !s.lit) continue
      const flick = def.kind === 'hearth' || def.id === 'brazier' ? 1 + Math.sin(this.time * 11 + s.id) * 0.04 + Math.sin(this.time * 23) * 0.03 : 1
      const r = def.light * flick * (def.kind === 'hearth' ? 0.5 + 0.5 * (s.hp / s.maxHp) : 1)
      glow(s.tx * TILE + 8, s.ty * TILE + 4, r)
      warm.push({ x: s.tx * TILE + 8, y: s.ty * TILE + 4, r, c: def.lightColor ?? '255,200,140' })
    }
    // Facility lamps: on once the power is back, flickering, dead during blackouts.
    if (w.flags.power && w.horror.lightsOutT <= 0) {
      for (const d of w.decor) {
        if (d.kind !== 'lamp') continue
        if (Math.abs(d.x - local.x) > 260 || Math.abs(d.y - local.y) > 200) continue
        const f = Math.sin(this.time * 37 + d.x) + Math.sin(this.time * 13 + d.y)
        if (f > 1.85) continue
        glow(d.x, d.y - 4, 64, f < -1.5 ? 0.5 : 0.85)
        warm.push({ x: d.x, y: d.y - 4, r: 56, c: '235,220,150' })
      }
    }
    for (const a of w.areas) {
      if (a.type !== 'fire') continue
      glow(a.x, a.y, a.r * 2.6, 1 - a.t / a.dur)
      warm.push({ x: a.x, y: a.y, r: a.r * 2.4, c: '255,140,60' })
    }
    for (const a of w.areas) {
      if (a.type !== 'flare') continue
      const f = 1 - (a.t / a.dur) * 0.5
      glow(a.x, a.y, a.r * 2.2 * f, 0.95)
      warm.push({ x: a.x, y: a.y, r: a.r * 2 * f, c: '255,60,40' })
    }
    if (w.ghost) glow(w.ghost.x, w.ghost.y - 9, 30, 0.5)
    for (const p of this.particles) if (p.kind === 'muzzle') glow(p.x, p.y, 80, 1)
    for (const s of w.specials) if ((s.kind === 'shrine' || s.kind === 'remains') && !s.done) glow(s.x, s.y, 40, 0.6)
    for (const p of w.players) {
      if (p.state === 'dead') continue
      glow(p.x, p.y - 10, 38, 0.6)
      if (p.flashlight.on) this.torchCone(w, p, toL, scale)
    }
    lc.globalCompositeOperation = 'source-over'

    const ctx = this.ctx
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.imageSmoothingEnabled = true
    if (sway) {
      ctx.save()
      ctx.translate(this.W / 2, this.H / 2)
      ctx.rotate(Math.sin(this.time * 0.7) * sway)
      ctx.translate(-this.W / 2, -this.H / 2)
    }
    ctx.drawImage(this.light, 0, 0, this.W, this.H)
    if (sway) ctx.restore()
    ctx.globalCompositeOperation = 'lighter'
    for (const l of warm) {
      const p = { x: (l.x - camX) * z + this.W / 2, y: (l.y - camY) * z + this.H / 2 }
      const rr = l.r * z
      if (p.x < -rr || p.y < -rr || p.x > this.W + rr || p.y > this.H + rr) continue
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr)
      g.addColorStop(0, `rgba(${l.c},0.16)`)
      g.addColorStop(1, `rgba(${l.c},0)`)
      ctx.fillStyle = g
      ctx.fillRect(p.x - rr, p.y - rr, rr * 2, rr * 2)
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  private torchCone(w: World, p: Player, toL: (x: number, y: number) => { x: number; y: number }, scale: number) {
    const lc = this.lightCtx
    const range = 185 * (p.flashlight.battery < 15 ? 0.6 + Math.random() * 0.2 : 1)
    const half = 0.46
    const rays = 40
    const ox = p.x + Math.cos(p.facing) * 4
    const oy = p.y - 12 + Math.sin(p.facing) * 4
    const o = toL(ox, oy)
    lc.beginPath()
    lc.moveTo(o.x, o.y)
    for (let i = 0; i <= rays; i++) {
      const a = p.facing - half + (i / rays) * half * 2
      const d = w.grid.ray(ox, oy + 10, a, range)
      const q = toL(ox + Math.cos(a) * (d + 8), oy + Math.sin(a) * (d + 8))
      lc.lineTo(q.x, q.y)
    }
    lc.closePath()
    const g = lc.createRadialGradient(o.x, o.y, 0, o.x, o.y, range * scale)
    g.addColorStop(0, 'rgba(0,0,0,1)')
    g.addColorStop(0.6, 'rgba(0,0,0,0.85)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    lc.fillStyle = g
    lc.fill()
  }

  private drawQuestMarker(w: World, local: Player, ox: number, oy: number) {
    const chapter = CHAPTERS.find((c) => c.id === w.quest.chapter)
    const step = chapter?.steps[w.quest.step]
    const m = step?.marker ? w.markers[step.marker] : undefined
    if (!m) return
    const ctx = this.ctx
    const z = this.zoom * this.zoomMul
    const sx = m.x * z + ox
    const sy = (m.y - 22) * z + oy
    const pad = 40
    const onScreen = sx > pad && sy > pad && sx < this.W - pad && sy < this.H - pad
    if (onScreen && dist(local.x, local.y, m.x, m.y) < 30) return
    const bob = Math.sin(this.time * 3) * 3
    ctx.save()
    if (onScreen) {
      ctx.translate(sx, sy + bob)
      ctx.rotate(Math.PI / 4)
      ctx.fillStyle = 'rgba(198,162,104,0.8)'
      ctx.fillRect(-4, -4, 8, 8)
    } else {
      const cx = this.W / 2
      const cy = this.H / 2
      const a = Math.atan2(sy - cy, sx - cx)
      const r = Math.min(this.W, this.H) / 2 - pad
      ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
      ctx.rotate(a)
      ctx.fillStyle = 'rgba(198,162,104,0.7)'
      ctx.beginPath()
      ctx.moveTo(10, 0)
      ctx.lineTo(-6, -7)
      ctx.lineTo(-2, 0)
      ctx.lineTo(-6, 7)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }

  private post(local: Player, w?: World) {
    const ctx = this.ctx
    const { W, H } = this
    const s = local.sanity
    if (this.hd) {
      if (local.state === 'possessed') {
        ctx.fillStyle = `rgba(60,0,30,${0.25 + Math.random() * 0.1})`
        ctx.fillRect(0, 0, W, H)
      }
      if (this.flash.a > 0) {
        ctx.fillStyle = `rgba(${this.flash.color},${this.flash.a})`
        ctx.fillRect(0, 0, W, H)
        this.flash.a = Math.max(0, this.flash.a - 0.04)
      }
      return
    }
    if (w?.event?.id === 'fog') {
      const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.12, W / 2, H / 2, Math.max(W, H) * 0.6)
      g.addColorStop(0, 'rgba(150,155,150,0.08)')
      g.addColorStop(1, 'rgba(150,155,150,0.62)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
    }
    if (w?.event?.id === 'bloodmoon' || w?.finale?.active) {
      ctx.fillStyle = `rgba(120,10,10,${0.12 + Math.sin(this.time * 0.8) * 0.04})`
      ctx.fillRect(0, 0, W, H)
    }
    if (local.state === 'hidden') {
      ctx.fillStyle = 'rgba(0,0,0,0.55)'
      ctx.fillRect(0, 0, W, H * 0.3)
      ctx.fillRect(0, H * 0.7, W, H * 0.3)
      ctx.fillRect(0, 0, W * 0.25, H)
      ctx.fillRect(W * 0.75, 0, W * 0.25, H)
    }
    const v = 0.5 + (1 - s / 100) * 0.42
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * (0.3 - (1 - s / 100) * 0.1), W / 2, H / 2, Math.max(W, H) * 0.72)
    const tint = s < 20 ? '40,0,12' : s < 40 ? '20,4,12' : '0,0,0'
    g.addColorStop(0, `rgba(${tint},0)`)
    g.addColorStop(1, `rgba(${tint},${v})`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    if (local.hp < local.maxHp * 0.3 && local.state !== 'dead') {
      ctx.fillStyle = `rgba(120,0,0,${0.1 + Math.sin(this.time * 5) * 0.05})`
      ctx.fillRect(0, 0, W, H)
    }
    if (local.warmth < 20) {
      ctx.fillStyle = `rgba(150,180,220,${0.08 * (1 - local.warmth / 20)})`
      ctx.fillRect(0, 0, W, H)
    }
    if (local.state === 'possessed') {
      ctx.fillStyle = `rgba(60,0,30,${0.25 + Math.random() * 0.1})`
      ctx.fillRect(0, 0, W, H)
    }
    ctx.globalAlpha = 0.05 + (s < 40 ? 0.05 : 0) + (s < 20 ? 0.05 : 0)
    ctx.globalCompositeOperation = 'overlay'
    const gx = Math.floor(Math.random() * 256)
    const gy = Math.floor(Math.random() * 256)
    ctx.fillStyle = ctx.createPattern(this.grain, 'repeat')!
    ctx.translate(-gx, -gy)
    ctx.fillRect(gx, gy, W, H)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    if (s < 20 && Math.random() < 0.08) {
      const y = Math.random() * H
      const h = 4 + Math.random() * 20
      ctx.drawImage(this.canvas, 0, y, W, h, (Math.random() - 0.5) * 24, y, W, h)
    }
    if (this.flash.a > 0) {
      ctx.fillStyle = `rgba(${this.flash.color},${this.flash.a})`
      ctx.fillRect(0, 0, W, H)
      this.flash.a = Math.max(0, this.flash.a - 0.04)
    }
  }
}
