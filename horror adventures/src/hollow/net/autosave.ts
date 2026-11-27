// Event-driven auto-save. Meaningful progress (a guide chapter, a monster
// beaten or survived, medicine crafted, a pack upgrade, a structure finished,
// an achievement…) schedules a save a couple of seconds later, coalescing
// bursts; a fallback timer saves every 45 s regardless. Each save writes the
// local save immediately, then (when the API is configured) the player's
// profile and inventory, and the solo world, to Upstash Redis with versioned
// compare-and-set writes. Online rooms are persisted by the relay instead.

import type { SimEvent, World } from '../sim/types'
import { loadProfile, saveWorld, serializeWorld, updateProfile } from '../sim/save'
import { cloudAvailable, saveProfileCloud, saveWorldCloud } from './cloud'
import type { NetHost } from './session'

export type SaveState = 'idle' | 'saving' | 'saved' | 'local' | 'error'
export interface SaveStatus {
  state: SaveState
  at: number
  detail?: string
}

const MILESTONES = new Set(['milestone', 'guide', 'bestiary', 'achievement', 'chapter', 'lore', 'levelup', 'ending'])
const DEBOUNCE = 2.5
const FALLBACK = 45

export class AutoSaver {
  private due = Infinity
  private fallback = FALLBACK
  private busy = false
  private again = false

  constructor(
    private world: () => World,
    private mode: 'local' | 'host' | 'client',
    private mainId: string,
    private onStatus: (s: SaveStatus) => void,
    private host?: NetHost,
  ) {}

  /** Feed this frame's events; returns true if a save was scheduled. */
  observe(events: SimEvent[]) {
    for (const e of events) {
      const pid = (e as SimEvent & { pid?: string }).pid
      if (pid && pid !== this.mainId && this.mode === 'client') continue
      if (MILESTONES.has(e.type)) {
        this.due = Math.min(this.due, DEBOUNCE)
        return true
      }
    }
    return false
  }

  tick(dt: number, paused: boolean) {
    if (paused) return
    this.due -= dt
    this.fallback -= dt
    if (this.due <= 0 || this.fallback <= 0) void this.saveNow()
  }

  async saveNow() {
    this.due = Infinity
    this.fallback = FALLBACK
    if (this.busy) {
      this.again = true
      return
    }
    this.busy = true
    this.onStatus({ state: 'saving', at: Date.now() })
    const w = this.world()
    let local = false
    try {
      if (this.mode !== 'client') {
        local = saveWorld(w)
        this.host?.persistNow()
      } else updateProfile(w)
      if (!(await cloudAvailable())) {
        this.onStatus({ state: local ? 'local' : 'error', at: Date.now(), detail: local ? 'Saved on this device' : 'Could not save' })
        return
      }
      const me = w.players.find((p) => p.id === this.mainId)
      const profile = { ...loadProfile(), appearance: me?.appearance, level: me?.level, savedAt: Date.now() }
      const inventory = me ? { inv: me.inv, scrip: me.scrip, bagTier: me.bagTier, worldSeed: w.seed } : null
      await saveProfileCloud(profile, inventory)
      if (this.mode === 'local') await saveWorldCloud(serializeWorld(w))
      this.onStatus({ state: 'saved', at: Date.now(), detail: 'Saved to the cloud' })
    } catch (err) {
      this.onStatus({ state: local ? 'local' : 'error', at: Date.now(), detail: local ? 'Saved on this device (cloud unreachable)' : String((err as Error).message ?? err) })
    } finally {
      this.busy = false
      if (this.again) {
        this.again = false
        this.due = DEBOUNCE
      }
    }
  }
}
