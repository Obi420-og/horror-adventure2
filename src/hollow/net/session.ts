// Online co-op sessions over a small WebSocket relay (see /server/relay.mjs).
// Host: runs the world, accepts players, applies their commands and actions,
// broadcasts snapshots. Client: sends commands and actions, applies snapshots.

import type { PlayerCommand } from '../engine/input'
import type { Appearance } from '../content/appearance'
import type { SimEvent, World } from '../sim/types'
import { makeSnapshot, applySnapshot, type Snapshot } from './snapshot'
import { runAction } from './actions'
import { addPlayer } from '../sim/step'
import { emit } from '../sim/world'
import { serializeWorld, type SaveFile } from '../sim/save'
import { redeemToken } from './entitle'

export const normalizeRelayUrl = (value: string) =>
  value.trim().replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:')

const RELAY_KEY = 'hollow.net.relay'

/** The relay address last entered by this browser. */
export function rememberedRelay(): string | null {
  const value = safeGet(RELAY_KEY)
  return value ? normalizeRelayUrl(value) : null
}

export function rememberRelay(value: string) {
  const normalized = normalizeRelayUrl(value)
  if (normalized) safeSet(RELAY_KEY, normalized)
}

export const DEFAULT_RELAY = (() => {
  const configured = import.meta.env.VITE_RELAY_URL?.trim()
  if (configured) return normalizeRelayUrl(configured)
  const remembered = rememberedRelay()
  if (remembered) return remembered
  if (typeof location !== 'undefined' && ['localhost', '127.0.0.1'].includes(location.hostname)) {
    return 'ws://localhost:8787'
  }
  // In production there is no sensible default. The Co-op screen asks for the
  // Render relay URL instead of silently trying wss://site:8787.
  return ''
})()

type Msg =
  | { t: 'room'; room: string; hostKey?: string; persistent?: boolean; restore?: SaveFile | null; version?: number }
  | { t: 'persisted'; ver: number }
  | { t: 'persist-conflict' }
  | { t: 'joined'; from: string; name: string; appearance: Appearance; resume?: string }
  | { t: 'left'; from: string }
  | { t: 'welcome'; seed: number; difficulty: World['difficulty']; pid: string; snap: Snapshot }
  | { t: 'snap'; snap: Snapshot }
  | { t: 'cmd'; from: string; cmd: PlayerCommand }
  | { t: 'action'; from: string; name: string; args: unknown[] }
  | { t: 'error'; message: string }
  | { t: 'full' }

export interface HostEvents {
  onRoom: (code: string) => void
  onStatus: (text: string) => void
  /** Resuming a saved online room: the relay hands back the persisted world. */
  onRestore?: (save: SaveFile | null) => void
}

/** Remembered host keys, so a host can resume their online room later. */
export function savedHostKey(room: string): string | null {
  return safeGet(`hollow.net.host.${room.toUpperCase()}`)
}
export function lastHostedRoom(): string | null {
  return safeGet('hollow.net.lastroom')
}

export class NetHost {
  private ws: WebSocket
  room = ''
  /** Remote socket id → player id. */
  private peers = new Map<string, string>()
  private cmds = new Map<string, PlayerCommand>()
  private pending: SimEvent[] = []
  private sendT = 0
  private persistT = 3
  /** World version last confirmed by the room store (compare-and-set). */
  private ver = 0
  private stale = false
  persistent = false
  baseDecor = 0
  constructor(url: string, private world: () => World, private ev: HostEvents, resume?: { room: string; key: string }) {
    const q = resume ? `&resume=${encodeURIComponent(resume.room.toUpperCase())}&key=${encodeURIComponent(resume.key)}` : ''
    this.ws = new WebSocket(`${url}?role=host${q}`)
    this.ws.onmessage = (m) => this.onMessage(JSON.parse(String(m.data)) as Msg)
    this.ws.onclose = () => ev.onStatus('Relay connection closed. Friends can no longer join.')
    this.ws.onerror = () => ev.onStatus(`Could not reach the relay at ${url}. Is it running? (npm run relay)`)
  }

  get players() {
    return this.peers.size
  }

  private send(m: unknown) {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m))
  }

  private onMessage(m: Msg) {
    if (m.t === 'room') {
      this.room = m.room
      this.persistent = Boolean(m.persistent)
      this.ver = m.version ?? 0
      if (m.hostKey) {
        safeSet(`hollow.net.host.${m.room}`, m.hostKey)
        safeSet('hollow.net.lastroom', m.room)
      }
      if (m.restore !== undefined && this.ev.onRestore) this.ev.onRestore(m.restore ?? null)
      this.ev.onRoom(m.room)
      this.persistT = 2
      return
    }
    if (m.t === 'persisted') {
      this.ver = m.ver
      return
    }
    if (m.t === 'persist-conflict') {
      this.stale = true
      this.ev.onStatus('Another copy of this campaign saved newer progress online. This copy stopped saving to the room.')
      return
    }
    if (m.t === 'error') {
      this.ev.onStatus(m.message)
      return
    }
    const w = this.world()
    if (!w) return
    if (m.t === 'joined') {
      if (w.players.length >= 4 && !(m.resume && w.players.some((p) => p.id === m.resume))) {
        this.send({ t: 'kick', to: m.from, reason: 'The campaign already has four players.' })
        return
      }
      let pid = m.resume && w.players.some((p) => p.id === m.resume && p.control.startsWith('net')) ? m.resume : ''
      if (!pid) {
        pid = `n${Date.now().toString(36).slice(-4)}${w.players.length}`
        const p = addPlayer(w, pid, { ...m.appearance, name: m.name }, `net:${m.from}`)
        const host = w.players[0]
        p.x = host.x + 12
        p.y = host.y + 6
        p.spawn = { ...host.spawn }
      } else {
        const p = w.players.find((o) => o.id === pid)!
        p.control = `net:${m.from}`
      }
      this.peers.set(m.from, pid)
      emit(w, { type: 'toast', text: `${m.name} joined the campaign.` })
      this.send({ t: 'welcome', to: m.from, seed: w.seed, difficulty: w.difficulty, pid, snap: makeSnapshot(w, this.baseDecor, []) })
    } else if (m.t === 'left') {
      const pid = this.peers.get(m.from)
      this.peers.delete(m.from)
      this.cmds.delete(pid ?? '')
      const p = w.players.find((o) => o.id === pid)
      if (p) emit(w, { type: 'toast', text: `${p.name} lost their connection. They can rejoin with the same code.` })
    } else if (m.t === 'cmd') {
      const pid = this.peers.get(m.from)
      if (!pid) return
      const prev = this.cmds.get(pid)
      // Keep one-shot presses until the host's next tick consumes them.
      const c = m.cmd
      if (prev) for (const k of ['attackPressed', 'dodge', 'interactPressed', 'reload', 'flashlight', 'ability'] as const) c[k] = c[k] || prev[k]
      if (prev && c.hotbar === null) c.hotbar = prev.hotbar
      this.cmds.set(pid, c)
    } else if (m.t === 'action') {
      const pid = this.peers.get(m.from)
      if (!pid) return
      // Supporter tokens are checked with the server before anything is applied.
      if (m.name === 'redeem') {
        void redeemToken(this.world, pid, String(m.args[0] ?? '')).then((err) => {
          if (err) this.toastTo(pid, err)
        })
        return
      }
      const err = runAction(w, pid, m.name, m.args)
      if (err) {
        const before = w.events.length
        emit(w, { type: 'toast', text: err })
        ;(w.events[before] as SimEvent & { pid?: string }).pid = pid
      }
    }
  }

  private toastTo(pid: string, text: string) {
    const w = this.world()
    if (!w) return
    const before = w.events.length
    emit(w, { type: 'toast', text })
    ;(w.events[before] as SimEvent & { pid?: string }).pid = pid
  }

  /** Commands for remote players for this tick (one-shot presses are then cleared). */
  takeCommands(): Record<string, PlayerCommand> {
    const out: Record<string, PlayerCommand> = {}
    for (const [pid, c] of this.cmds) {
      out[pid] = { ...c }
      this.cmds.set(pid, { ...c, attackPressed: false, dodge: false, interactPressed: false, reload: false, flashlight: false, ability: false, hotbar: null, hotbarCycle: 0 })
    }
    return out
  }

  /** Called each frame with the events the host just produced. */
  pump(events: SimEvent[], dt: number) {
    // Persist the durable world to the room store every 20 s (and soon after events that matter).
    this.persistT -= dt
    if (events.some((e) => e.type === 'chapter' || e.type === 'felled' || e.type === 'achievement' || e.type === 'bestiary')) this.persistT = Math.min(this.persistT, 2)
    if (this.persistT <= 0) {
      this.persistT = 20
      this.persistNow()
    }
    this.pending.push(...events)
    this.sendT -= dt
    if (this.sendT > 0 || this.peers.size === 0) {
      if (this.peers.size === 0) this.pending.length = 0
      return
    }
    this.sendT = 0.05
    this.send({ t: 'snap', snap: makeSnapshot(this.world(), this.baseDecor, this.pending.splice(0)) })
  }

  /** Send the persistent world to the relay; it writes Redis with compare-and-set. */
  persistNow() {
    if (this.stale || !this.persistent || !this.room) return
    const w = this.world()
    if (!w) return
    this.send({ t: 'persist', ver: this.ver, save: serializeWorld(w) })
  }

  close() {
    this.persistNow()
    this.ws.close()
  }
}

export class NetClient {
  private ws: WebSocket
  pid = ''
  readonly room: string
  private sendT = 0
  private acc: PlayerCommand | null = null
  constructor(
    url: string,
    room: string,
    name: string,
    appearance: Appearance,
    private onWelcome: (seed: number, difficulty: World['difficulty'], pid: string, snap: Snapshot) => void,
    private onSnap: (snap: Snapshot) => void,
    private onStatus: (text: string) => void,
  ) {
    this.room = room.toUpperCase()
    const resume = safeGet(`hollow.net.pid.${this.room}`) ?? ''
    this.ws = new WebSocket(`${url}?role=join&room=${encodeURIComponent(this.room)}`)
    this.ws.onopen = () => this.ws.send(JSON.stringify({ t: 'hello', name, appearance, resume }))
    this.ws.onmessage = (m) => {
      const msg = JSON.parse(String(m.data)) as Msg & { reason?: string }
      if (msg.t === 'welcome') {
        this.pid = msg.pid
        safeSet(`hollow.net.pid.${this.room}`, msg.pid)
        this.onWelcome(msg.seed, msg.difficulty, msg.pid, msg.snap)
      } else if (msg.t === 'snap') this.onSnap(msg.snap)
      else if (msg.t === 'error') this.onStatus(msg.message)
      else if ((msg as { t: string }).t === 'kick') this.onStatus(msg.reason ?? 'The host turned you away.')
    }
    this.ws.onclose = () => this.onStatus('Disconnected from the host.')
    this.ws.onerror = () => this.onStatus(`Could not reach the relay at ${url}.`)
  }

  /** Accumulate input every frame; send ~30 times a second. */
  sendCommand(cmd: PlayerCommand, dt: number) {
    if (this.acc) {
      for (const k of ['attackPressed', 'dodge', 'interactPressed', 'reload', 'flashlight', 'ability'] as const) cmd[k] = cmd[k] || this.acc[k]
      if (cmd.hotbar === null) cmd.hotbar = this.acc.hotbar
    }
    this.acc = cmd
    this.sendT -= dt
    if (this.sendT > 0 || this.ws.readyState !== WebSocket.OPEN) return
    this.sendT = 1 / 30
    this.ws.send(JSON.stringify({ t: 'cmd', cmd: this.acc }))
    this.acc = null
  }

  action(name: string, args: unknown[]) {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ t: 'action', name, args }))
  }

  close() {
    this.ws.close()
  }
}

export function applyTo(w: World, snap: Snapshot, baseDecor: number) {
  applySnapshot(w, snap, baseDecor)
}

function safeGet(k: string) {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
function safeSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* ignore */
  }
}
