// A gamepad that drives one local co-op player (standard mapping).
// Left stick move, right stick aim, RT attack, LT aim/block, A dodge, X interact,
// B crouch, Y reload, LB/RB hotbar, R3 torch, L3 sprint, D-pad up soul ability,
// Back opens that player's inventory.

import type { PlayerCommand } from './input'

export function connectedPads(): number[] {
  const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : []
  const out: number[] = []
  for (let i = 0; i < pads.length; i++) if (pads[i]?.connected) out.push(i)
  return out
}

export class PadInput {
  private prev: boolean[] = []
  private aim = { x: 0, y: 1 }
  /** UI presses this frame. */
  ui = { inventory: false, start: false }
  constructor(readonly index: number) {}

  connected(): boolean {
    const p = navigator.getGamepads?.()[this.index]
    return Boolean(p && p.connected)
  }

  command(origin: { x: number; y: number }): PlayerCommand | null {
    const p = navigator.getGamepads?.()[this.index]
    if (!p || !p.connected) return null
    const held = p.buttons.map((b) => b.pressed || b.value > 0.5)
    const pressed = held.map((h, i) => h && !this.prev[i])
    this.prev = held
    let mx = p.axes[0] ?? 0
    let my = p.axes[1] ?? 0
    if (Math.hypot(mx, my) < 0.2) mx = my = 0
    const rx = p.axes[2] ?? 0
    const ry = p.axes[3] ?? 0
    if (Math.hypot(rx, ry) > 0.3) this.aim = { x: rx, y: ry }
    else if (Math.hypot(mx, my) > 0.3) this.aim = { x: mx, y: my }
    this.ui = { inventory: Boolean(pressed[8]), start: Boolean(pressed[9]) }
    return {
      moveX: mx,
      moveY: my,
      aimX: origin.x + this.aim.x * 80,
      aimY: origin.y + this.aim.y * 80,
      sprint: Boolean(held[10]),
      crouch: Boolean(held[1]),
      attack: Boolean(held[7]),
      attackPressed: Boolean(pressed[7]),
      aim: Boolean(held[6]),
      dodge: Boolean(pressed[0]),
      interact: Boolean(held[2]),
      interactPressed: Boolean(pressed[2]),
      reload: Boolean(pressed[3]),
      flashlight: Boolean(pressed[11]),
      ability: Boolean(pressed[12]),
      hotbar: null,
      hotbarCycle: (pressed[5] ? 1 : 0) - (pressed[4] ? 1 : 0),
    }
  }
}
