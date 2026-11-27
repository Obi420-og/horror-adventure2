// Animation sets for every animated entity. Sprite sheets (generated or hand-drawn)
// must follow these layouts: one row per animation, three rows (down/side/up)
// for directional animations, frames left to right.

import type { AnimationSet } from '../engine/animation'

/** Hi-res character art: source pixels per world unit. Characters stand about 1.6 tiles tall. */
export const CHAR_SCALE = 1.75

export const PLAYER_FRAME = { w: 48, h: 56, originX: 24, originY: 52 }

export const PLAYER_ANIMS: AnimationSet = {
  id: 'player',
  animations: {
    idle: { frames: 4, frameDuration: [0.5, 0.25, 0.5, 0.25], loop: true, directional: true },
    walk: { frames: 6, frameDuration: 0.11, loop: true, directional: true, events: { 0: 'step', 3: 'step' } },
    run: { frames: 6, frameDuration: 0.075, loop: true, directional: true, events: { 1: 'step', 4: 'step' } },
    crouch: { frames: 4, frameDuration: 0.18, loop: true, directional: true, events: { 1: 'softstep' } },
    dodge: { frames: 4, frameDuration: 0.075, loop: false, directional: true, interruptible: false, next: 'idle' },
    attack: { frames: 5, frameDuration: [0.05, 0.06, 0.07, 0.09, 0.08], loop: false, directional: true, interruptible: false, events: { 2: 'hit' }, hitbox: { frames: [2], reach: 1, arc: 1 }, next: 'idle' },
    heavy: { frames: 6, frameDuration: [0.12, 0.12, 0.1, 0.06, 0.07, 0.12], loop: false, directional: true, interruptible: false, events: { 4: 'hit' }, hitbox: { frames: [4], reach: 1, arc: 1 }, next: 'idle' },
    shoot: { frames: 3, frameDuration: [0.04, 0.08, 0.1], loop: false, directional: true, events: { 0: 'fire' }, next: 'aim' },
    aim: { frames: 1, frameDuration: 1, loop: true, directional: true },
    throw: { frames: 4, frameDuration: [0.08, 0.08, 0.06, 0.12], loop: false, directional: true, interruptible: false, events: { 2: 'release' }, next: 'idle' },
    block: { frames: 1, frameDuration: 1, loop: true, directional: true },
    reload: { frames: 6, frameDuration: 0.16, loop: true, directional: true, events: { 2: 'click' } },
    interact: { frames: 4, frameDuration: 0.16, loop: true, directional: true },
    use: { frames: 4, frameDuration: 0.18, loop: true, directional: true },
    hurt: { frames: 2, frameDuration: 0.12, loop: false, directional: true, next: 'idle' },
    downed: { frames: 2, frameDuration: 0.6, loop: true, directional: false },
    death: { frames: 5, frameDuration: 0.14, loop: false, directional: false },
    possessed: { frames: 4, frameDuration: 0.1, loop: true, directional: true },
    absorb: { frames: 4, frameDuration: 0.2, loop: true, directional: false },
  },
}

const ENEMY_BASE = (attackHit: number, attackFrames = 4, moveFrames = 4): AnimationSet['animations'] => ({
  idle: { frames: 2, frameDuration: 0.4, loop: true, directional: true },
  move: { frames: moveFrames, frameDuration: 0.12, loop: true, directional: true, events: { 0: 'step' } },
  windup: { frames: 2, frameDuration: 0.12, loop: true, directional: true },
  attack: { frames: attackFrames, frameDuration: 0.08, loop: false, directional: true, events: { [attackHit]: 'hit' }, next: 'idle' },
  hurt: { frames: 2, frameDuration: 0.1, loop: false, directional: true, next: 'idle' },
  death: { frames: 4, frameDuration: 0.14, loop: false, directional: false },
})

export interface EnemySpriteSpec {
  frame: { w: number; h: number; originX: number; originY: number }
  anims: AnimationSet
  /** Eyes that glow through the dark: height above the feet and half-spacing, in source px. */
  eyes?: { y: number; dx: number; color: string }
}

export const ENEMY_SPRITES: Record<string, EnemySpriteSpec> = {
  rat: { frame: { w: 30, h: 22, originX: 15, originY: 19 }, eyes: { y: 7, dx: 2, color: '255,60,40' }, anims: { id: 'rat', animations: ENEMY_BASE(1, 3) } },
  hands: { frame: { w: 32, h: 24, originX: 16, originY: 21 }, anims: { id: 'hands', animations: { ...ENEMY_BASE(2), hidden: { frames: 1, frameDuration: 1, loop: true, directional: false } } } },
  stray: { frame: { w: 46, h: 36, originX: 23, originY: 33 }, anims: { id: 'stray', animations: ENEMY_BASE(2, 4, 6) } },
  child: { frame: { w: 28, h: 46, originX: 14, originY: 43 }, eyes: { y: 33, dx: 2, color: '220,230,255' }, anims: { id: 'child', animations: ENEMY_BASE(2) } },
  nurse: { frame: { w: 38, h: 70, originX: 19, originY: 67 }, anims: { id: 'nurse', animations: { ...ENEMY_BASE(3, 5), retreat: { frames: 4, frameDuration: 0.1, loop: true, directional: true } } } },
  stalker: { frame: { w: 38, h: 64, originX: 19, originY: 61 }, eyes: { y: 50, dx: 3, color: '255,150,60' }, anims: { id: 'stalker', animations: ENEMY_BASE(2) } },
  bellman: { frame: { w: 76, h: 100, originX: 38, originY: 96 }, eyes: { y: 66, dx: 0, color: '255,200,120' }, anims: { id: 'bellman', animations: { ...ENEMY_BASE(3, 5), toll: { frames: 6, frameDuration: 0.14, loop: false, directional: false, events: { 4: 'toll' }, next: 'idle' } } } },
  listener: { frame: { w: 60, h: 92, originX: 30, originY: 88 }, anims: { id: 'listener', animations: { ...ENEMY_BASE(3, 5), toll: { frames: 6, frameDuration: 0.13, loop: false, directional: false, events: { 4: 'toll' }, next: 'idle' } } } },
  harvestman: { frame: { w: 68, h: 96, originX: 34, originY: 92 }, eyes: { y: 74, dx: 4, color: '255,170,60' }, anims: { id: 'harvestman', animations: { ...ENEMY_BASE(3, 5), toll: { frames: 6, frameDuration: 0.12, loop: false, directional: false, events: { 4: 'toll' }, next: 'idle' } } } },
  saltwife: { frame: { w: 56, h: 86, originX: 28, originY: 82 }, eyes: { y: 66, dx: 3, color: '200,240,255' }, anims: { id: 'saltwife', animations: { ...ENEMY_BASE(3, 5), toll: { frames: 6, frameDuration: 0.14, loop: false, directional: false, events: { 4: 'toll' }, next: 'idle' } } } },
}
