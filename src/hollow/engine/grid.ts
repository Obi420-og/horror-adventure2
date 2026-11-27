// Tile map: terrain, collision, line of sight and A* pathfinding.

export const TILE = 16

export const enum T {
  ROCK = 0,
  FWALL = 1,
  FFLOOR = 2,
  DIRT = 3,
  GRASS = 4,
  BRICK = 5,
  WOOD = 6,
  ROAD = 7,
  WATER = 8,
  TREE = 9,
  STAIRS = 10,
  STONE = 11,
  FENCE = 12,
  RUBBLE = 13,
  CARPET = 14,
  GRAVE = 15,
  SNOW = 16,
  MUD = 17,
}

export const TILE_SOLID: boolean[] = []
TILE_SOLID[T.ROCK] = true
TILE_SOLID[T.FWALL] = true
TILE_SOLID[T.BRICK] = true
TILE_SOLID[T.TREE] = true
TILE_SOLID[T.FENCE] = true
TILE_SOLID[T.GRAVE] = true

/** Tiles that block sight. Fences and graves block movement but not vision. */
export const TILE_OPAQUE: boolean[] = []
TILE_OPAQUE[T.ROCK] = true
TILE_OPAQUE[T.FWALL] = true
TILE_OPAQUE[T.BRICK] = true
TILE_OPAQUE[T.TREE] = true

export const TILE_SLOW: number[] = []
TILE_SLOW[T.WATER] = 0.55
TILE_SLOW[T.RUBBLE] = 0.8
TILE_SLOW[T.SNOW] = 0.85
TILE_SLOW[T.MUD] = 0.7

/** Footstep material per tile, used by the audio system. */
export const TILE_MATERIAL: string[] = []
TILE_MATERIAL[T.FFLOOR] = 'tile'
TILE_MATERIAL[T.DIRT] = 'dirt'
TILE_MATERIAL[T.GRASS] = 'grass'
TILE_MATERIAL[T.WOOD] = 'wood'
TILE_MATERIAL[T.ROAD] = 'stone'
TILE_MATERIAL[T.STONE] = 'stone'
TILE_MATERIAL[T.WATER] = 'water'
TILE_MATERIAL[T.STAIRS] = 'stone'
TILE_MATERIAL[T.RUBBLE] = 'dirt'
TILE_MATERIAL[T.CARPET] = 'wood'
TILE_MATERIAL[T.SNOW] = 'grass'
TILE_MATERIAL[T.MUD] = 'water'

export const enum Zone {
  SURFACE = 0,
  FACILITY = 1,
  INTERIOR = 2,
  CHAPEL = 3,
  SETTLEMENT = 4,
  SHRINE = 5,
  RELAY = 6,
  ORCHARD = 7,
  MARSH = 8,
}

export class Grid {
  readonly w: number
  readonly h: number
  readonly tiles: Uint8Array
  readonly zones: Uint8Array
  /** Dynamic blockers: structures and closed doors. Count per tile. */
  readonly dyn: Uint8Array
  /** Dynamic sight blockers (closed doors). */
  readonly dynOpaque: Uint8Array

  constructor(w: number, h: number) {
    this.w = w
    this.h = h
    this.tiles = new Uint8Array(w * h)
    this.zones = new Uint8Array(w * h)
    this.dyn = new Uint8Array(w * h)
    this.dynOpaque = new Uint8Array(w * h)
  }

  inside(tx: number, ty: number) {
    return tx >= 0 && ty >= 0 && tx < this.w && ty < this.h
  }
  idx(tx: number, ty: number) {
    return ty * this.w + tx
  }
  get(tx: number, ty: number): number {
    return this.inside(tx, ty) ? this.tiles[ty * this.w + tx] : T.ROCK
  }
  set(tx: number, ty: number, t: number) {
    if (this.inside(tx, ty)) this.tiles[ty * this.w + tx] = t
  }
  zone(tx: number, ty: number): number {
    return this.inside(tx, ty) ? this.zones[ty * this.w + tx] : Zone.SURFACE
  }
  zoneAt(x: number, y: number): number {
    return this.zone(Math.floor(x / TILE), Math.floor(y / TILE))
  }
  solidTile(tx: number, ty: number): boolean {
    return Boolean(TILE_SOLID[this.get(tx, ty)])
  }
  solid(tx: number, ty: number): boolean {
    if (!this.inside(tx, ty)) return true
    const i = ty * this.w + tx
    return Boolean(TILE_SOLID[this.tiles[i]]) || this.dyn[i] > 0
  }
  opaque(tx: number, ty: number): boolean {
    if (!this.inside(tx, ty)) return true
    const i = ty * this.w + tx
    return Boolean(TILE_OPAQUE[this.tiles[i]]) || this.dynOpaque[i] > 0
  }
  solidAt(x: number, y: number) {
    return this.solid(Math.floor(x / TILE), Math.floor(y / TILE))
  }

  /** Move a circle by (dx, dy), sliding along walls. Returns the new position. */
  move(x: number, y: number, r: number, dx: number, dy: number, ignoreDyn = false): { x: number; y: number; hit: boolean } {
    let hit = false
    const blocked = (px: number, py: number) => {
      const minX = Math.floor((px - r) / TILE)
      const maxX = Math.floor((px + r) / TILE)
      const minY = Math.floor((py - r) / TILE)
      const maxY = Math.floor((py + r) / TILE)
      for (let ty = minY; ty <= maxY; ty++) {
        for (let tx = minX; tx <= maxX; tx++) {
          const s = ignoreDyn ? !this.inside(tx, ty) || this.solidTile(tx, ty) : this.solid(tx, ty)
          if (!s) continue
          // circle vs tile box
          const cx = Math.max(tx * TILE, Math.min(px, tx * TILE + TILE))
          const cy = Math.max(ty * TILE, Math.min(py, ty * TILE + TILE))
          if ((px - cx) ** 2 + (py - cy) ** 2 < r * r) return true
        }
      }
      return false
    }
    // Sub-step large moves so fast things do not tunnel.
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (r * 0.8)))
    const sx = dx / steps
    const sy = dy / steps
    for (let i = 0; i < steps; i++) {
      if (sx !== 0) {
        if (!blocked(x + sx, y)) x += sx
        else hit = true
      }
      if (sy !== 0) {
        if (!blocked(x, y + sy)) y += sy
        else hit = true
      }
    }
    return { x, y, hit }
  }

  /** Line of sight between two world points (DDA over tiles). */
  los(ax: number, ay: number, bx: number, by: number): boolean {
    let tx = Math.floor(ax / TILE)
    let ty = Math.floor(ay / TILE)
    const ex = Math.floor(bx / TILE)
    const ey = Math.floor(by / TILE)
    const dx = bx - ax
    const dy = by - ay
    const stepX = dx > 0 ? 1 : -1
    const stepY = dy > 0 ? 1 : -1
    const tDeltaX = dx !== 0 ? Math.abs(TILE / dx) : Infinity
    const tDeltaY = dy !== 0 ? Math.abs(TILE / dy) : Infinity
    let tMaxX = dx !== 0 ? (dx > 0 ? (tx + 1) * TILE - ax : ax - tx * TILE) / Math.abs(dx) : Infinity
    let tMaxY = dy !== 0 ? (dy > 0 ? (ty + 1) * TILE - ay : ay - ty * TILE) / Math.abs(dy) : Infinity
    let guard = 0
    while ((tx !== ex || ty !== ey) && guard++ < 256) {
      if (tMaxX < tMaxY) {
        tMaxX += tDeltaX
        tx += stepX
      } else {
        tMaxY += tDeltaY
        ty += stepY
      }
      if (tx === ex && ty === ey) break
      if (this.opaque(tx, ty)) return false
    }
    return true
  }

  /** Cast a ray, returning the distance travelled before hitting an opaque tile. */
  ray(ax: number, ay: number, angle: number, maxDist: number): number {
    const step = 4
    const cx = Math.cos(angle) * step
    const cy = Math.sin(angle) * step
    let x = ax
    let y = ay
    for (let d = 0; d < maxDist; d += step) {
      x += cx
      y += cy
      if (this.opaque(Math.floor(x / TILE), Math.floor(y / TILE))) return d
    }
    return maxDist
  }

  /**
   * A* over tiles with 8-way movement. Dynamic blockers (player structures) are
   * passable at a high cost so enemies will choose to break through them only
   * when there is no reasonable way around. Returns tile centres in world px.
   */
  path(sx: number, sy: number, gx: number, gy: number, opts: { dynCost?: number; maxNodes?: number } = {}): { x: number; y: number }[] | null {
    const dynCost = opts.dynCost ?? 14
    const maxNodes = opts.maxNodes ?? 3000
    const startX = Math.floor(sx / TILE)
    const startY = Math.floor(sy / TILE)
    const goalX = Math.floor(gx / TILE)
    const goalY = Math.floor(gy / TILE)
    if (!this.inside(goalX, goalY) || this.solidTile(goalX, goalY)) return null
    const w = this.w
    const start = startY * w + startX
    const goal = goalY * w + goalX
    if (start === goal) return [{ x: gx, y: gy }]
    const g = new Map<number, number>()
    const came = new Map<number, number>()
    const open = new MinHeap()
    g.set(start, 0)
    open.push(start, 0)
    const h = (i: number) => {
      const x = i % w
      const y = (i / w) | 0
      const ddx = Math.abs(x - goalX)
      const ddy = Math.abs(y - goalY)
      return Math.max(ddx, ddy) + 0.41 * Math.min(ddx, ddy)
    }
    let expanded = 0
    while (open.size > 0 && expanded < maxNodes) {
      const cur = open.pop()
      expanded++
      if (cur === goal) break
      const cx = cur % w
      const cy = (cur / w) | 0
      const cg = g.get(cur)!
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (!ox && !oy) continue
          const nx = cx + ox
          const ny = cy + oy
          if (!this.inside(nx, ny) || this.solidTile(nx, ny)) continue
          if (ox && oy && (this.solidTile(cx + ox, cy) || this.solidTile(cx, cy + oy))) continue
          const ni = ny * w + nx
          let cost = ox && oy ? 1.41 : 1
          if (this.dyn[ni] > 0) cost += dynCost
          if (TILE_SLOW[this.tiles[ni]]) cost += 0.6
          const ng = cg + cost
          const old = g.get(ni)
          if (old === undefined || ng < old) {
            g.set(ni, ng)
            came.set(ni, cur)
            open.push(ni, ng + h(ni))
          }
        }
      }
    }
    if (!came.has(goal)) return null
    const out: { x: number; y: number }[] = []
    let c = goal
    while (c !== start) {
      out.push({ x: (c % w) * TILE + TILE / 2, y: ((c / w) | 0) * TILE + TILE / 2 })
      c = came.get(c)!
    }
    out.reverse()
    return out
  }
}

class MinHeap {
  private items: number[] = []
  private prio: number[] = []
  get size() {
    return this.items.length
  }
  push(item: number, p: number) {
    this.items.push(item)
    this.prio.push(p)
    let i = this.items.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (this.prio[parent] <= this.prio[i]) break
      this.swap(i, parent)
      i = parent
    }
  }
  pop(): number {
    const top = this.items[0]
    const lastI = this.items.pop()!
    const lastP = this.prio.pop()!
    if (this.items.length > 0) {
      this.items[0] = lastI
      this.prio[0] = lastP
      let i = 0
      for (;;) {
        const l = i * 2 + 1
        const r = l + 1
        let m = i
        if (l < this.items.length && this.prio[l] < this.prio[m]) m = l
        if (r < this.items.length && this.prio[r] < this.prio[m]) m = r
        if (m === i) break
        this.swap(i, m)
        i = m
      }
    }
    return top
  }
  private swap(a: number, b: number) {
    ;[this.items[a], this.items[b]] = [this.items[b], this.items[a]]
    ;[this.prio[a], this.prio[b]] = [this.prio[b], this.prio[a]]
  }
}
