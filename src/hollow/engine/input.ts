import { AIM_H } from './math'

// Input: keyboard, mouse and gamepad are mapped to abstract actions, then
// turned into a PlayerCommand each tick. The simulation never sees raw input,
// which is the seam a network layer would send across.

export interface PlayerCommand {
  moveX: number
  moveY: number
  /** Aim point in world coordinates. */
  aimX: number
  aimY: number
  sprint: boolean
  crouch: boolean
  attack: boolean
  attackPressed: boolean
  aim: boolean
  dodge: boolean
  interact: boolean
  interactPressed: boolean
  reload: boolean
  flashlight: boolean
  ability: boolean
  hotbar: number | null
  hotbarCycle: number
}

export type Action =
  | 'up' | 'down' | 'left' | 'right' | 'sprint' | 'crouch' | 'dodge' | 'interact' | 'reload'
  | 'flashlight' | 'ability' | 'inventory' | 'build' | 'journal' | 'pause' | 'demolish' | 'help' | 'objective' | 'stats' | 'base' | 'guide'
  | 'hot1' | 'hot2' | 'hot3' | 'hot4' | 'hot5' | 'hot6' | 'hot7' | 'hot8' | 'hot9' | 'emote'

export const DEFAULT_BINDINGS: Record<Action, string[]> = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  crouch: ['KeyC', 'ControlLeft'],
  dodge: ['Space'],
  interact: ['KeyE'],
  reload: ['KeyR'],
  flashlight: ['KeyF'],
  ability: ['KeyQ'],
  inventory: ['Tab', 'KeyI'],
  build: ['KeyB'],
  journal: ['KeyJ'],
  pause: ['Escape'],
  demolish: ['KeyX'],
  help: ['KeyH'],
  objective: ['KeyO'],
  stats: ['KeyK'],
  base: ['KeyG'],
  guide: ['KeyV'],
  hot1: ['Digit1'],
  hot2: ['Digit2'],
  hot3: ['Digit3'],
  hot4: ['Digit4'],
  hot5: ['Digit5'],
  hot6: ['Digit6'],
  hot7: ['Digit7'],
  hot8: ['Digit8'],
  hot9: ['Digit9'],
  emote: ['KeyT'],
}

export class Input {
  private down = new Set<string>()
  private pressed = new Set<string>()
  private mouseButtons = new Set<number>()
  private mousePressed = new Set<number>()
  private wheel = 0
  mouseX = 0
  mouseY = 0
  /** True when the gamepad was the last device used. */
  usingPad = false
  private padPrev: boolean[] = []
  private padAim = { x: 1, y: 0 }
  bindings = DEFAULT_BINDINGS
  enabled = true
  private target: HTMLElement | null = null

  attach(canvas: HTMLElement) {
    this.target = canvas
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.onBlur)
    canvas.addEventListener('mousemove', this.onMouseMove)
    canvas.addEventListener('mousedown', this.onMouseDown)
    window.addEventListener('mouseup', this.onMouseUp)
    canvas.addEventListener('wheel', this.onWheel, { passive: true })
    canvas.addEventListener('contextmenu', this.onContext)
  }

  detach() {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onBlur)
    window.removeEventListener('mouseup', this.onMouseUp)
    if (this.target) {
      this.target.removeEventListener('mousemove', this.onMouseMove)
      this.target.removeEventListener('mousedown', this.onMouseDown)
      this.target.removeEventListener('wheel', this.onWheel)
      this.target.removeEventListener('contextmenu', this.onContext)
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
    if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    if (!this.down.has(e.code)) this.pressed.add(e.code)
    this.down.add(e.code)
    this.usingPad = false
  }
  private onKeyUp = (e: KeyboardEvent) => {
    this.down.delete(e.code)
  }
  private onBlur = () => {
    this.down.clear()
    this.mouseButtons.clear()
  }
  private onMouseMove = (e: MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    this.mouseX = e.clientX - rect.left
    this.mouseY = e.clientY - rect.top
    this.usingPad = false
  }
  private onMouseDown = (e: MouseEvent) => {
    this.mouseButtons.add(e.button)
    this.mousePressed.add(e.button)
    this.usingPad = false
  }
  private onMouseUp = (e: MouseEvent) => {
    this.mouseButtons.delete(e.button)
  }
  private onWheel = (e: WheelEvent) => {
    this.wheel += Math.sign(e.deltaY)
  }
  private onContext = (e: Event) => e.preventDefault()

  isDown(action: Action): boolean {
    return this.bindings[action].some((k) => this.down.has(k))
  }
  wasPressed(action: Action): boolean {
    return this.bindings[action].some((k) => this.pressed.has(k))
  }
  mouseDown(b: number) {
    return this.mouseButtons.has(b)
  }
  mouseWasPressed(b: number) {
    return this.mousePressed.has(b)
  }
  consumeWheel(): number {
    const w = this.wheel
    this.wheel = 0
    return w
  }

  /** Which gamepad also drives this input (-1 = none, for local co-op where pads are other players). */
  padIndex = 0
  private pad(): Gamepad | null {
    if (this.padIndex < 0) return null
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : []
    const p = pads[this.padIndex]
    if (p && p.connected) return p
    if (this.padIndex === 0) for (const q of pads) if (q && q.connected) return q
    return null
  }

  /** Gamepad buttons edge-detected; standard mapping. */
  private padButtons(): { held: boolean[]; pressed: boolean[] } {
    const p = this.pad()
    if (!p) return { held: [], pressed: [] }
    const held = p.buttons.map((b) => b.pressed || b.value > 0.5)
    const pressed = held.map((h, i) => h && !this.padPrev[i])
    this.padPrev = held
    if (held.some(Boolean) || Math.hypot(p.axes[0] ?? 0, p.axes[1] ?? 0) > 0.3) this.usingPad = true
    return { held, pressed }
  }

  /** Pad presses for UI actions (inventory, build, pause). */
  padUi = { inventory: false, build: false, pause: false, journal: false }

  /**
   * Build this tick's command. `toWorld` converts screen to world coordinates;
   * `origin` is the player's world position (used for gamepad aiming).
   */
  command(toWorld: (sx: number, sy: number) => { x: number; y: number }, origin: { x: number; y: number }): PlayerCommand {
    const { held, pressed } = this.padButtons()
    const p = this.pad()
    let mx = (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0)
    let my = (this.isDown('down') ? 1 : 0) - (this.isDown('up') ? 1 : 0)
    // The crosshair marks chest height; the simulation aims on the ground plane
    // beneath it, so the shot line passes exactly through the crosshair.
    const m = toWorld(this.mouseX, this.mouseY)
    let aim = { x: m.x, y: m.y + AIM_H }
    if (p) {
      const lx = p.axes[0] ?? 0
      const ly = p.axes[1] ?? 0
      if (Math.hypot(lx, ly) > 0.2) {
        mx = lx
        my = ly
      }
      const rx = p.axes[2] ?? 0
      const ry = p.axes[3] ?? 0
      if (Math.hypot(rx, ry) > 0.3) this.padAim = { x: rx, y: ry }
      else if (Math.hypot(lx, ly) > 0.3) this.padAim = { x: lx, y: ly }
      if (this.usingPad) aim = { x: origin.x + this.padAim.x * 80, y: origin.y + this.padAim.y * 80 }
    }
    const len = Math.hypot(mx, my)
    if (len > 1) {
      mx /= len
      my /= len
    }
    let hotbar: number | null = null
    for (let i = 1; i <= 9; i++) if (this.wasPressed(`hot${i}` as Action)) hotbar = i - 1
    let cycle = this.consumeWheel()
    if (pressed[5]) cycle += 1
    if (pressed[4]) cycle -= 1
    this.padUi = { inventory: Boolean(pressed[8]), build: Boolean(pressed[12]), pause: Boolean(pressed[9]), journal: Boolean(pressed[13]) }

    const cmd: PlayerCommand = {
      moveX: this.enabled ? mx : 0,
      moveY: this.enabled ? my : 0,
      aimX: aim.x,
      aimY: aim.y,
      sprint: this.enabled && (this.isDown('sprint') || Boolean(held[10])),
      crouch: this.enabled && (this.isDown('crouch') || Boolean(held[1])),
      attack: this.enabled && (this.mouseDown(0) || Boolean(held[7])),
      attackPressed: this.enabled && (this.mouseWasPressed(0) || Boolean(pressed[7])),
      aim: this.enabled && (this.mouseDown(2) || Boolean(held[6])),
      dodge: this.enabled && (this.wasPressed('dodge') || Boolean(pressed[0])),
      interact: this.enabled && (this.isDown('interact') || Boolean(held[2])),
      interactPressed: this.enabled && (this.wasPressed('interact') || Boolean(pressed[2])),
      reload: this.enabled && (this.wasPressed('reload') || Boolean(pressed[3])),
      flashlight: this.enabled && (this.wasPressed('flashlight') || Boolean(pressed[11])),
      ability: this.enabled && (this.wasPressed('ability') || Boolean(pressed[14])),
      hotbar: this.enabled ? hotbar : null,
      hotbarCycle: this.enabled ? cycle : 0,
    }
    return cmd
  }

  /** Call at the end of every frame. */
  endFrame() {
    this.pressed.clear()
    this.mousePressed.clear()
  }

  /** UI-level presses that bypass `enabled`. */
  uiPressed(action: Action): boolean {
    return this.wasPressed(action)
  }
}
