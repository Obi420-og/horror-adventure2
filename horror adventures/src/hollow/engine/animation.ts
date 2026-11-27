// Animation definitions and the animation controller.
//
// This file is pure logic with no canvas access, so the simulation can drive
// animation timing (hit frames, footsteps) identically on a client or a server.
// The renderer reads `anim`, `frame` and `dir` and looks up the matching sheet.

export interface AnimationDef {
  /** Frames in this animation. */
  frames: number
  /** Seconds per frame; an array gives each frame its own duration (variable frame rate). */
  frameDuration: number | number[]
  loop: boolean
  /** Has separate rows for down / side / up. Left is the side row mirrored. */
  directional: boolean
  /** Named events fired when a frame starts: e.g. { 2: 'hit' }, { 0: 'step', 3: 'step' }. */
  events?: Record<number, string>
  /** Optional hitbox active on these frames, relative to the entity, along its facing. */
  hitbox?: { frames: number[]; reach: number; arc: number }
  /** Can another animation interrupt this one before it finishes? */
  interruptible?: boolean
  /** Animation to return to when a non-looping animation ends. */
  next?: string
}

export interface AnimationSet {
  id: string
  /** Order matters: the sprite sheet stores rows in this order. */
  animations: Record<string, AnimationDef>
}

/** Row index for each animation/direction inside a sheet built from an AnimationSet. */
export function rowLayout(set: AnimationSet): Record<string, number> {
  const rows: Record<string, number> = {}
  let row = 0
  for (const [name, def] of Object.entries(set.animations)) {
    rows[name] = row
    row += def.directional ? 3 : 1
  }
  return rows
}

export function rowCount(set: AnimationSet): number {
  return Object.values(set.animations).reduce((n, def) => n + (def.directional ? 3 : 1), 0)
}

export function maxFrames(set: AnimationSet): number {
  return Math.max(...Object.values(set.animations).map((d) => d.frames))
}

function frameTime(def: AnimationDef, frame: number): number {
  return Array.isArray(def.frameDuration) ? def.frameDuration[frame] ?? def.frameDuration[def.frameDuration.length - 1] : def.frameDuration
}

export function animationLength(def: AnimationDef): number {
  let t = 0
  for (let i = 0; i < def.frames; i++) t += frameTime(def, i)
  return t
}

export class Animator {
  anim: string
  frame = 0
  time = 0
  finished = false
  speed = 1
  private set: AnimationSet

  constructor(set: AnimationSet, initial = 'idle') {
    this.set = set
    this.anim = initial
  }

  get def(): AnimationDef {
    return this.set.animations[this.anim]
  }

  has(name: string): boolean {
    return name in this.set.animations
  }

  /** Switch animation. Returns false if the current one is not interruptible and still playing. */
  play(name: string, opts: { restart?: boolean; force?: boolean; speed?: number } = {}): boolean {
    if (!this.has(name)) return false
    if (name === this.anim && !opts.restart) {
      if (opts.speed) this.speed = opts.speed
      return true
    }
    const cur = this.def
    if (!opts.force && cur && !cur.loop && !this.finished && cur.interruptible === false) return false
    this.anim = name
    this.frame = 0
    this.time = 0
    this.finished = false
    this.speed = opts.speed ?? 1
    return true
  }

  /** Advance time; returns the names of events whose frames started this tick. */
  update(dt: number): string[] {
    const def = this.def
    if (!def) return []
    const events: string[] = []
    if (this.time === 0 && this.frame === 0 && def.events?.[0]) events.push(def.events[0])
    this.time += dt * this.speed
    while (!this.finished && this.time >= frameTime(def, this.frame)) {
      this.time -= frameTime(def, this.frame)
      this.frame++
      if (this.frame >= def.frames) {
        if (def.loop) {
          this.frame = 0
        } else {
          this.frame = def.frames - 1
          this.finished = true
          if (def.next) {
            this.play(def.next, { force: true })
          }
          break
        }
      }
      const ev = def.events?.[this.frame]
      if (ev) events.push(ev)
    }
    return events
  }

  /** Is the hitbox active on the current frame? */
  hitboxActive(): boolean {
    return Boolean(this.def?.hitbox?.frames.includes(this.frame))
  }
}
