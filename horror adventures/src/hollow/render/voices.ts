// Voices. Monsters speak through a small formant synthesiser (Web Audio): a
// glottal sawtooth and breath noise shaped by three formant filters, roughened
// by ring modulation and static, with per-archetype profiles from the bestiary.
// The narrator and the Ghost Girl use recorded TTS clips when present
// (public/assets/voice/*.mp3) and fall back to the browser's speech voice.
// Jumpscares get a layered scream sting.

import { audio } from '../../audio/AudioEngine'
import type { VoiceProfile } from '../content/guide'

type Mood = 'idle' | 'alert' | 'stalk' | 'hurt' | 'mimic' | 'death'

let noise: AudioBuffer | null = null
let verb: ConvolverNode | null = null

function setup(): { ctx: AudioContext; out: GainNode } | null {
  const ctx = audio.context
  const out = audio.sfxOutput
  if (!ctx || !out) return null
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (!verb) {
    verb = ctx.createConvolver()
    const len = Math.floor(ctx.sampleRate * 2.8)
    const ir = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4)
    }
    verb.buffer = ir
    verb.connect(out)
  }
  return { ctx, out }
}

/** Per-mood shape: duration, syllables, loudness, pitch curve, breathiness. */
const MOODS: Record<Mood, { dur: number; syl: number; vol: number; pitch: [number, number]; breath: number; formantShift: number }> = {
  idle: { dur: 0.7, syl: 3, vol: 0.35, pitch: [1, 0.92], breath: 0, formantShift: 1 },
  alert: { dur: 0.65, syl: 1, vol: 0.9, pitch: [0.9, 1.5], breath: 0.1, formantShift: 1.1 },
  stalk: { dur: 1.3, syl: 4, vol: 0.3, pitch: [1, 1], breath: 0.9, formantShift: 1 },
  hurt: { dur: 0.7, syl: 1, vol: 1, pitch: [1.6, 0.7], breath: 0.15, formantShift: 1.15 },
  mimic: { dur: 0.9, syl: 2, vol: 0.55, pitch: [1.25, 1.15], breath: 0.3, formantShift: 1.05 },
  death: { dur: 1.6, syl: 1, vol: 0.9, pitch: [1.2, 0.35], breath: 0.25, formantShift: 0.9 },
}

/** Synthesise one vocalisation positioned by `pan`, dulled by walls when `muffled`. */
export function playVocal(v: VoiceProfile, mood: Mood, vol: number, pan: number, muffled: boolean) {
  const a = setup()
  if (!a) return
  const { ctx, out } = a
  const m = MOODS[mood]
  const t0 = ctx.currentTime + 0.01
  const dur = m.dur * (0.85 + Math.random() * 0.3)
  // Mimicry borrows a human-ish register; everything else uses the creature's.
  const f0 = mood === 'mimic' ? 190 + Math.random() * 60 : v.f0 * (0.92 + Math.random() * 0.16)
  const formants = mood === 'mimic' ? [700, 1220, 2600] : v.formants.map((f) => f * m.formantShift)
  const breath = Math.min(1, v.breath * 0.5 + m.breath)

  // Output chain: master gain → (lowpass if muffled) → pan → out + reverb.
  const master = ctx.createGain()
  master.gain.value = 0
  let node: AudioNode = master
  if (muffled) {
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 700
    node.connect(lp)
    node = lp
  }
  const pn = ctx.createStereoPanner ? ctx.createStereoPanner() : null
  if (pn) {
    pn.pan.value = Math.max(-1, Math.min(1, pan))
    node.connect(pn)
    node = pn
  }
  node.connect(out)
  const send = ctx.createGain()
  send.gain.value = 0.15 + v.space * 0.6
  node.connect(send)
  send.connect(verb!)

  // Sources: glottal saw + breath noise.
  const glot = ctx.createOscillator()
  glot.type = 'sawtooth'
  glot.frequency.setValueAtTime(f0 * m.pitch[0], t0)
  glot.frequency.exponentialRampToValueAtTime(Math.max(30, f0 * m.pitch[1] * v.glide), t0 + dur)
  // A little vibrato makes it organic.
  const vib = ctx.createOscillator()
  vib.frequency.value = 5 + Math.random() * 3
  const vibG = ctx.createGain()
  vibG.gain.value = f0 * 0.03
  vib.connect(vibG)
  vibG.connect(glot.frequency)
  const glotG = ctx.createGain()
  glotG.gain.value = 1 - breath
  glot.connect(glotG)
  const br = ctx.createBufferSource()
  br.buffer = noise
  br.loop = true
  const brG = ctx.createGain()
  brG.gain.value = breath * 1.4
  br.connect(brG)

  // Rasp: ring-modulate the voice with a low oscillator.
  const mix = ctx.createGain()
  if (v.rasp > 0) {
    const ring = ctx.createGain()
    ring.gain.value = 1 - v.rasp * 0.5
    const lfo = ctx.createOscillator()
    lfo.type = 'square'
    lfo.frequency.value = 28 + Math.random() * 40
    const depth = ctx.createGain()
    depth.gain.value = v.rasp * 0.5
    lfo.connect(depth)
    depth.connect(ring.gain)
    glotG.connect(ring)
    brG.connect(ring)
    ring.connect(mix)
    lfo.start(t0)
    lfo.stop(t0 + dur + 0.1)
  } else {
    glotG.connect(mix)
    brG.connect(mix)
  }

  // Three formants in parallel.
  formants.forEach((f, i) => {
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(f, t0)
    // Syllables: formants wobble between vowels.
    for (let s = 1; s <= m.syl; s++) bp.frequency.linearRampToValueAtTime(f * (s % 2 ? 0.78 : 1.12), t0 + (dur * s) / m.syl)
    bp.Q.value = 6 + i * 3
    const g = ctx.createGain()
    g.gain.value = [1, 0.6, 0.3][i]
    mix.connect(bp)
    bp.connect(g)
    g.connect(master)
  })

  // Envelope with syllable pulses.
  const peak = vol * m.vol * 0.9
  master.gain.setValueAtTime(0.0001, t0)
  for (let s = 0; s < m.syl; s++) {
    const st = t0 + (dur * s) / m.syl
    const en = t0 + (dur * (s + 1)) / m.syl
    master.gain.exponentialRampToValueAtTime(peak, st + Math.min(0.05, (en - st) / 3))
    master.gain.exponentialRampToValueAtTime(m.syl > 1 ? peak * 0.15 : peak * 0.6, en - 0.01)
  }
  master.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.08)

  // Static crackle (radio-born things).
  if (v.crackle > 0) {
    const cr = ctx.createBufferSource()
    cr.buffer = noise
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 3000
    const cg = ctx.createGain()
    cg.gain.setValueAtTime(0.0001, t0)
    for (let i = 0; i < 10; i++) {
      const tt = t0 + Math.random() * dur
      cg.gain.setValueAtTime(v.crackle * vol * 0.25, tt)
      cg.gain.setValueAtTime(0.0001, tt + 0.02)
    }
    cr.connect(hp)
    hp.connect(cg)
    cg.connect(node)
    cr.start(t0, Math.random())
    cr.stop(t0 + dur + 0.1)
  }
  glot.start(t0)
  vib.start(t0)
  br.start(t0, Math.random())
  glot.stop(t0 + dur + 0.1)
  vib.stop(t0 + dur + 0.1)
  br.stop(t0 + dur + 0.1)
}

/** A layered scream sting for jumpscares: shrieking voices, a noise tear, a sub thump. */
export function playScream(intensity = 1) {
  const a = setup()
  if (!a) return
  const { ctx, out } = a
  const t0 = ctx.currentTime + 0.005
  const vol = Math.min(1.2, 0.7 + intensity * 0.4)
  const master = ctx.createGain()
  master.gain.setValueAtTime(0.0001, t0)
  master.gain.exponentialRampToValueAtTime(vol, t0 + 0.02)
  master.gain.exponentialRampToValueAtTime(vol * 0.5, t0 + 0.5)
  master.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4)
  master.connect(out)
  const send = ctx.createGain()
  send.gain.value = 0.5
  master.connect(send)
  send.connect(verb!)
  // Shriek: detuned saws through a screaming formant, pitch bending up then sagging.
  for (const det of [-1, 0, 1, 2]) {
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    const base = 620 + det * 37 + Math.random() * 30
    o.frequency.setValueAtTime(base * 0.7, t0)
    o.frequency.exponentialRampToValueAtTime(base * 1.35, t0 + 0.12)
    o.frequency.exponentialRampToValueAtTime(base * 0.8, t0 + 1.3)
    const vib = ctx.createOscillator()
    vib.frequency.value = 9 + det
    const vg = ctx.createGain()
    vg.gain.value = 25
    vib.connect(vg)
    vg.connect(o.frequency)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 2400 + det * 300
    bp.Q.value = 3
    const g = ctx.createGain()
    g.gain.value = 0.22
    o.connect(bp)
    bp.connect(g)
    g.connect(master)
    o.start(t0)
    vib.start(t0)
    o.stop(t0 + 1.5)
    vib.stop(t0 + 1.5)
  }
  // Tearing noise.
  const n = ctx.createBufferSource()
  n.buffer = noise
  const nf = ctx.createBiquadFilter()
  nf.type = 'bandpass'
  nf.frequency.setValueAtTime(5000, t0)
  nf.frequency.exponentialRampToValueAtTime(900, t0 + 0.9)
  const ng = ctx.createGain()
  ng.gain.setValueAtTime(0.6, t0)
  ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9)
  n.connect(nf)
  nf.connect(ng)
  ng.connect(master)
  n.start(t0)
  n.stop(t0 + 1)
  // Sub thump.
  const th = ctx.createOscillator()
  th.type = 'sine'
  th.frequency.setValueAtTime(90, t0)
  th.frequency.exponentialRampToValueAtTime(30, t0 + 0.35)
  const tg = ctx.createGain()
  tg.gain.setValueAtTime(1.2, t0)
  tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45)
  th.connect(tg)
  tg.connect(out)
  th.start(t0)
  th.stop(t0 + 0.5)
}

// ——— Recorded lines (narrator, Ghost Girl) ———

const clips = new Map<string, Promise<AudioBuffer | null>>()
function loadClip(name: string): Promise<AudioBuffer | null> {
  const ctx = audio.context
  if (!ctx) return Promise.resolve(null)
  let p = clips.get(name)
  if (!p) {
    const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/'
    p = fetch(`${base}assets/voice/${name}.mp3`)
      .then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('audio') ? r.arrayBuffer() : null))
      .then((b) => (b ? ctx.decodeAudioData(b) : null))
      .catch(() => null)
    clips.set(name, p)
  }
  return p
}

/** Play a recorded line through a character filter; fall back to the browser voice. */
export function speakLine(clip: string | undefined, text: string, who: 'ghost' | 'narrator', vol = 0.9) {
  const a = setup()
  const fallback = () => speakFallback(text, who, vol)
  if (!a || !clip) return fallback()
  void loadClip(clip).then((buf) => {
    if (!buf) return fallback()
    const { ctx, out } = a
    const src = ctx.createBufferSource()
    src.buffer = buf
    const g = ctx.createGain()
    g.gain.value = vol
    let node: AudioNode = src
    if (who === 'ghost') {
      // Thin, distant, slightly wrong: high-pass, a touch of pitch, lots of room.
      src.playbackRate.value = 1.04
      const hp = ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 260
      node.connect(hp)
      node = hp
      const send = ctx.createGain()
      send.gain.value = 0.55
      hp.connect(send)
      send.connect(verb!)
    } else {
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 5200
      node.connect(lp)
      node = lp
      const send = ctx.createGain()
      send.gain.value = 0.2
      lp.connect(send)
      send.connect(verb!)
    }
    node.connect(g)
    g.connect(out)
    src.start()
  })
}

function speakFallback(text: string, who: 'ghost' | 'narrator', vol: number) {
  try {
    if (typeof speechSynthesis === 'undefined') return
    const u = new SpeechSynthesisUtterance(text.replace(/[“”]/g, ''))
    u.volume = Math.min(1, vol)
    u.pitch = who === 'ghost' ? 1.6 : 0.6
    u.rate = who === 'ghost' ? 0.95 : 0.82
    speechSynthesis.cancel()
    speechSynthesis.speak(u)
  } catch {
    /* no speech available */
  }
}
