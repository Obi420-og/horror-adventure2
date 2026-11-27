import type { Settings } from '../game/types'

const MUSIC_BASE = 0.7
const HEARTBEAT_BASE = 0.5

type Deck = {
  el: HTMLAudioElement
  gain: GainNode
  source: MediaElementAudioSourceNode | null
  track: string | null
  target: number
  stopTimer: number | null
}

function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/'
  return `${base}${path.replace(/^\/+/, '')}`
}

class AudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private musicBus: GainNode | null = null
  private sfxBus: GainNode | null = null
  private heartbeatGain: GainNode | null = null
  private decks: Deck[] = []
  private active = 0
  private pendingTrack: { track: string; loop: boolean } | null = null
  private settings: Settings | null = null
  private unlocked = false
  private unlockPromise: Promise<void> | null = null
  private buffers = new Map<string, AudioBuffer>()
  private bufferPromises = new Map<string, Promise<AudioBuffer | null>>()
  private heartbeatSource: AudioBufferSourceNode | null = null
  private tension = 0

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', () => void this.unlock(), { once: true })
      window.addEventListener('keydown', () => void this.unlock(), { once: true })
    }
  }

  async unlock(): Promise<void> {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') {
        await this.ctx.resume().catch(() => undefined)
      }
      const alreadyPlaying = this.decks.some(
        (deck) => deck.track === this.pendingTrack?.track && !deck.el.paused,
      )
      if (this.pendingTrack && !alreadyPlaying) {
        const { track, loop } = this.pendingTrack
        this.pendingTrack = null
        this.playMusic(track, loop)
      }
      return
    }
    if (this.unlockPromise) return this.unlockPromise
    this.unlockPromise = this.setup()
    return this.unlockPromise
  }

  private async setup(): Promise<void> {
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      this.ctx = new Ctor()
      await this.ctx.resume()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.settings ? (this.settings.muted ? 0 : this.settings.master) : 0.8
      this.master.connect(this.ctx.destination)

      this.musicBus = this.ctx.createGain()
      this.musicBus.gain.value = (this.settings?.music ?? 0.7) * MUSIC_BASE
      this.musicBus.connect(this.master)

      this.sfxBus = this.ctx.createGain()
      this.sfxBus.gain.value = this.settings?.sfx ?? 0.8
      this.sfxBus.connect(this.master)

      this.heartbeatGain = this.ctx.createGain()
      this.heartbeatGain.gain.value = 0
      this.heartbeatGain.connect(this.sfxBus)

      this.decks = [this.makeDeck(), this.makeDeck()]
      this.unlocked = true

      // Load the small sound effects in the background.
      for (const name of ['click', 'choose', 'page', 'bell-toll', 'bell-hand', 'stinger', 'whisper', 'door', 'water', 'static', 'heartbeat', 'bell-crack', 'scare']) {
        void this.loadSfx(name)
      }
      this.startHeartbeat()
      this.applyTension()

      // A context created before a gesture starts suspended. Start the resume
      // and try the pending track immediately, while the gesture is still warm.
      const resume = this.ctx.resume().catch(() => undefined)
      if (this.pendingTrack) {
        const { track, loop } = this.pendingTrack
        this.pendingTrack = null
        this.playMusic(track, loop)
      }
      await resume

      // If the first attempt was blocked, try once more now that the context
      // has resumed. This is the path that recovers on iOS.
      if (this.pendingTrack) {
        const { track, loop } = this.pendingTrack
        const alreadyPlaying = this.decks.some((deck) => deck.track === track && !deck.el.paused)
        if (!alreadyPlaying) {
          this.pendingTrack = null
          this.playMusic(track, loop)
        }
      }
    } catch (error) {
      console.warn('Audio unavailable', error)
    }
  }

  private makeDeck(): Deck {
    const el = new Audio()
    el.preload = 'auto'
    el.crossOrigin = 'anonymous'
    el.setAttribute('playsinline', 'true')
    const source = this.ctx!.createMediaElementSource(el)
    const gain = this.ctx!.createGain()
    gain.gain.value = 0
    source.connect(gain)
    gain.connect(this.musicBus!)
    return { el, gain, source, track: null, target: 0, stopTimer: null }
  }

  setSettings(settings: Settings) {
    this.settings = settings
    if (!this.ctx || !this.master || !this.musicBus || !this.sfxBus) return
    const now = this.ctx.currentTime
    this.master.gain.cancelScheduledValues(now)
    this.master.gain.setTargetAtTime(settings.muted ? 0 : settings.master, now, 0.15)
    this.musicBus.gain.setTargetAtTime(settings.music * MUSIC_BASE, now, 0.15)
    this.sfxBus.gain.setTargetAtTime(settings.sfx, now, 0.15)
  }

  get isReady() {
    return this.unlocked
  }

  playMusic(track: string | null, loop = true) {
    if (!track) {
      this.stopMusic()
      return
    }
    if (!this.ctx || !this.unlocked) {
      this.pendingTrack = { track, loop }
      return
    }
    const current = this.decks[this.active]
    if (current.track === track && !current.el.paused) {
      current.target = 1
      return
    }
    const nextIndex = (this.active + 1) % 2
    const next = this.decks[nextIndex]
    const old = this.decks[this.active]
    if (next.stopTimer) {
      window.clearTimeout(next.stopTimer)
      next.stopTimer = null
    }
    next.el.pause()
    next.el.src = assetUrl(`assets/audio/${track}.mp3`)
    next.el.loop = loop
    next.el.volume = 1
    next.track = track
    next.target = 1
    next.gain.gain.cancelScheduledValues(this.ctx.currentTime)
    next.gain.gain.setValueAtTime(0, this.ctx.currentTime)
    void next.el.play().catch(() => {
      // Autoplay may still be blocked; the next gesture retries.
      this.pendingTrack = { track, loop }
    })
    const now = this.ctx.currentTime
    next.gain.gain.linearRampToValueAtTime(1, now + 2.4)
    old.gain.gain.cancelScheduledValues(now)
    old.gain.gain.setValueAtTime(old.gain.gain.value, now)
    old.gain.gain.linearRampToValueAtTime(0, now + 2.2)
    if (old.stopTimer) window.clearTimeout(old.stopTimer)
    old.stopTimer = window.setTimeout(() => {
      if (this.decks[this.active] !== old) {
        old.el.pause()
        old.track = null
      }
    }, 2500)
    this.active = nextIndex
  }

  stopMusic(seconds = 2.2) {
    if (!this.ctx) return
    const old = this.decks[this.active]
    if (!old || old.el.paused) return
    const now = this.ctx.currentTime
    old.gain.gain.cancelScheduledValues(now)
    old.gain.gain.setValueAtTime(old.gain.gain.value, now)
    old.gain.gain.linearRampToValueAtTime(0, now + seconds)
    if (old.stopTimer) window.clearTimeout(old.stopTimer)
    old.stopTimer = window.setTimeout(() => {
      old.el.pause()
      old.track = null
    }, (seconds + 0.1) * 1000)
  }

  private async loadSfx(name: string): Promise<AudioBuffer | null> {
    if (!this.ctx) return null
    if (this.buffers.has(name)) return this.buffers.get(name)!
    const existing = this.bufferPromises.get(name)
    if (existing) return existing
    const promise = (async () => {
      try {
        const res = await fetch(assetUrl(`assets/audio/${name}.mp3`))
        if (!res.ok) return null
        const data = await res.arrayBuffer()
        const buffer = await this.ctx!.decodeAudioData(data)
        this.buffers.set(name, buffer)
        return buffer
      } catch {
        return null
      }
    })()
    this.bufferPromises.set(name, promise)
    return promise
  }

  playSfx(name: string, volume = 1, rate = 1, pan = 0, muffled = false) {
    if (!this.ctx || !this.unlocked || !this.sfxBus) return
    void this.loadSfx(name).then((buffer) => {
      if (!buffer || !this.ctx || !this.sfxBus) return
      const source = this.ctx.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = rate
      const gain = this.ctx.createGain()
      gain.gain.value = volume
      let node: AudioNode = source
      if (muffled) {
        const lp = this.ctx.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = 700
        node.connect(lp)
        node = lp
      }
      if (pan !== 0 && this.ctx.createStereoPanner) {
        const p = this.ctx.createStereoPanner()
        p.pan.value = Math.max(-1, Math.min(1, pan))
        node.connect(p)
        node = p
      }
      node.connect(gain)
      gain.connect(this.sfxBus)
      source.start()
    })
  }

  /** The shared audio context and effects bus, for procedural sound (null until unlocked). */
  get context(): AudioContext | null {
    return this.ctx
  }
  get sfxOutput(): GainNode | null {
    return this.sfxBus
  }

  /** Preload extra sound effects (used by The Hollow). */
  preload(names: string[]) {
    for (const n of names) void this.loadSfx(n)
  }

  setTension(level: number) {
    this.tension = Math.max(0, Math.min(10, level))
    this.applyTension()
  }

  private applyTension() {
    if (!this.ctx || !this.heartbeatGain) return
    const target = this.tension <= 2 ? 0 : Math.min(1, (this.tension - 2) / 8) * HEARTBEAT_BASE
    this.heartbeatGain.gain.setTargetAtTime(target, this.ctx.currentTime, 1.8)
    if (this.heartbeatSource) {
      this.heartbeatSource.playbackRate.setTargetAtTime(0.85 + this.tension * 0.035, this.ctx.currentTime, 2)
    }
  }

  private startHeartbeat() {
    void this.loadSfx('heartbeat').then((buffer) => {
      if (!buffer || !this.ctx || !this.heartbeatGain || this.heartbeatSource) return
      const source = this.ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.loopEnd = buffer.duration
      source.connect(this.heartbeatGain)
      source.start()
      this.heartbeatSource = source
      this.heartbeatSource.playbackRate.value = 1
    })
  }

  stopAll() {
    this.stopMusic(0.5)
    this.setTension(0)
  }
}

export const audio = new AudioEngine()
export { assetUrl }
