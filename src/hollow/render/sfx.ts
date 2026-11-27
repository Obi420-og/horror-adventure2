// Procedural, spatial sound for The Hollow. Synthesised effects (footsteps by
// material, weapons, impacts) plus positional playback of the recorded effects,
// with distance attenuation, stereo panning, wall occlusion and zone reverb.

import { audio } from '../../audio/AudioEngine'
import { Zone } from '../engine/grid'
import type { World } from '../sim/types'

let noiseBuf: AudioBuffer | null = null
let reverb: ConvolverNode | null = null
let reverbSend: GainNode | null = null

function ensure(): { ctx: AudioContext; out: GainNode } | null {
  const ctx = audio.context
  const out = audio.sfxOutput
  if (!ctx || !out) return null
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (!reverb) {
    reverb = ctx.createConvolver()
    const len = Math.floor(ctx.sampleRate * 2.2)
    const ir = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
    }
    reverb.buffer = ir
    reverbSend = ctx.createGain()
    reverbSend.gain.value = 0.1
    reverbSend.connect(reverb)
    reverb.connect(out)
  }
  return { ctx, out }
}

export function setReverbForZone(zone: number) {
  if (!reverbSend || !audio.context) return
  const amt = zone === Zone.CHAPEL ? 0.55 : zone === Zone.FACILITY ? 0.38 : zone === Zone.INTERIOR ? 0.16 : 0.04
  reverbSend.gain.setTargetAtTime(amt, audio.context.currentTime, 0.4)
}

interface Voice {
  gain: GainNode
  input: AudioNode
}

function voice(ctx: AudioContext, out: GainNode, vol: number, pan: number, muffled: boolean): Voice {
  const gain = ctx.createGain()
  gain.gain.value = vol
  let node: AudioNode = gain
  if (muffled) {
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 650
    node.connect(lp)
    node = lp
  }
  if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner()
    p.pan.value = pan
    node.connect(p)
    node = p
  }
  node.connect(out)
  if (reverbSend) node.connect(reverbSend)
  return { gain, input: gain }
}

function noiseBurst(ctx: AudioContext, dest: AudioNode, t: number, dur: number, freq: number, q: number, type: BiquadFilterType, peak: number) {
  const src = ctx.createBufferSource()
  src.buffer = noiseBuf
  src.loop = true
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.01, dur / 4))
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f)
  f.connect(g)
  g.connect(dest)
  src.start(t, Math.random() * 0.5)
  src.stop(t + dur + 0.05)
  return f
}

function tone(ctx: AudioContext, dest: AudioNode, t: number, dur: number, f0: number, f1: number, type: OscillatorType, peak: number) {
  const o = ctx.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(f0, t)
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g)
  g.connect(dest)
  o.start(t)
  o.stop(t + dur + 0.05)
}

const STEP: Record<string, [number, number, BiquadFilterType]> = {
  tile: [2400, 2, 'bandpass'],
  wood: [600, 3, 'bandpass'],
  stone: [1500, 1.5, 'bandpass'],
  dirt: [400, 0.8, 'lowpass'],
  grass: [3000, 0.6, 'highpass'],
  water: [900, 1, 'bandpass'],
}

export function synth(name: string, vol: number, pan: number, muffled: boolean, material = 'dirt') {
  const a = ensure()
  if (!a) return
  const { ctx, out } = a
  const v = voice(ctx, out, vol, pan, muffled)
  const d = v.input
  const t = ctx.currentTime
  switch (name) {
    case 'step': {
      const [f, q, type] = STEP[material] ?? STEP.dirt
      noiseBurst(ctx, d, t, material === 'water' ? 0.18 : 0.07, f * (0.9 + Math.random() * 0.2), q, type, 0.5)
      if (material === 'wood') tone(ctx, d, t, 0.06, 140, 90, 'sine', 0.2)
      break
    }
    case 'swing':
    case 'swing_heavy':
      noiseBurst(ctx, d, t, name === 'swing' ? 0.16 : 0.28, 900, 0.7, 'bandpass', 0.35)
      break
    case 'impact':
      noiseBurst(ctx, d, t, 0.12, 300, 1, 'lowpass', 0.8)
      tone(ctx, d, t, 0.12, 110, 50, 'sine', 0.6)
      break
    case 'gunshot':
      noiseBurst(ctx, d, t, 0.35, 1800, 0.5, 'lowpass', 1)
      tone(ctx, d, t, 0.2, 160, 40, 'triangle', 0.8)
      break
    case 'shotgun':
      noiseBurst(ctx, d, t, 0.55, 1200, 0.5, 'lowpass', 1)
      tone(ctx, d, t, 0.3, 120, 30, 'triangle', 0.9)
      break
    case 'nail':
      noiseBurst(ctx, d, t, 0.06, 3200, 2, 'bandpass', 0.5)
      tone(ctx, d, t, 0.05, 900, 300, 'square', 0.12)
      break
    case 'turret':
      noiseBurst(ctx, d, t, 0.1, 2200, 1, 'bandpass', 0.5)
      break
    case 'lantern':
      tone(ctx, d, t, 0.5, 300, 900, 'sine', 0.3)
      tone(ctx, d, t, 0.5, 452, 1350, 'sine', 0.15)
      break
    case 'throw':
      noiseBurst(ctx, d, t, 0.2, 700, 0.8, 'bandpass', 0.25)
      break
    case 'fire':
      noiseBurst(ctx, d, t, 0.15, 2500, 1, 'bandpass', 0.6)
      noiseBurst(ctx, d, t, 1.4, 500, 0.5, 'lowpass', 0.5)
      break
    case 'salt':
      noiseBurst(ctx, d, t, 0.5, 5000, 0.8, 'highpass', 0.5)
      break
    case 'reload':
      tone(ctx, d, t, 0.04, 2000, 1500, 'square', 0.15)
      tone(ctx, d, t + 0.08, 0.05, 1200, 900, 'square', 0.15)
      break
    case 'empty':
      tone(ctx, d, t, 0.03, 2500, 2000, 'square', 0.12)
      break
    case 'hurt':
      tone(ctx, d, t, 0.25, 220, 90, 'sawtooth', 0.25)
      noiseBurst(ctx, d, t, 0.1, 400, 1, 'lowpass', 0.5)
      break
    case 'block':
      tone(ctx, d, t, 0.15, 900, 600, 'triangle', 0.4)
      noiseBurst(ctx, d, t, 0.08, 3000, 2, 'bandpass', 0.4)
      break
    case 'dodge':
      noiseBurst(ctx, d, t, 0.2, 500, 0.6, 'lowpass', 0.3)
      break
    case 'alert':
      tone(ctx, d, t, 0.35, 180, 120, 'sawtooth', 0.12)
      break
    case 'bite':
      noiseBurst(ctx, d, t, 0.08, 1500, 3, 'bandpass', 0.5)
      break
    case 'claw':
      noiseBurst(ctx, d, t, 0.2, 2200, 1.2, 'bandpass', 0.5)
      tone(ctx, d, t, 0.2, 90, 50, 'sine', 0.4)
      break
    case 'break':
      noiseBurst(ctx, d, t, 0.45, 800, 0.7, 'lowpass', 0.8)
      tone(ctx, d, t, 0.3, 200, 60, 'triangle', 0.3)
      break
    case 'hammer':
    case 'metal':
      tone(ctx, d, t, 0.18, 1400 + Math.random() * 400, 900, 'triangle', 0.3)
      noiseBurst(ctx, d, t, 0.05, 3000, 2, 'bandpass', 0.4)
      break
    case 'wood':
      tone(ctx, d, t, 0.12, 240, 160, 'triangle', 0.4)
      noiseBurst(ctx, d, t, 0.08, 900, 1.5, 'bandpass', 0.4)
      break
    case 'stone':
      noiseBurst(ctx, d, t, 0.15, 1100, 1, 'bandpass', 0.6)
      tone(ctx, d, t, 0.1, 400, 200, 'square', 0.1)
      break
    case 'rummage':
      for (let i = 0; i < 3; i++) noiseBurst(ctx, d, t + i * 0.09, 0.06, 1200 + i * 500, 1.5, 'bandpass', 0.25)
      break
    case 'pickup':
      tone(ctx, d, t, 0.08, 700, 1100, 'sine', 0.15)
      break
    case 'craft':
      tone(ctx, d, t, 0.1, 500, 700, 'triangle', 0.2)
      tone(ctx, d, t + 0.1, 0.12, 700, 900, 'triangle', 0.2)
      break
    case 'use':
      noiseBurst(ctx, d, t, 0.2, 1800, 1, 'bandpass', 0.2)
      break
    case 'trap':
      tone(ctx, d, t, 0.1, 1800, 400, 'square', 0.3)
      noiseBurst(ctx, d, t, 0.15, 900, 1, 'lowpass', 0.6)
      break
    case 'groan':
      tone(ctx, d, t, 2.4, 70, 45, 'sawtooth', 0.06)
      break
    case 'clang':
      tone(ctx, d, t, 1.8, 310, 290, 'triangle', 0.08)
      tone(ctx, d, t, 1.6, 523, 500, 'sine', 0.05)
      break
    case 'founder':
      // The Founder's Hatchet: a whoosh with a bright ringing edge.
      noiseBurst(ctx, d, t, 0.22, 1800, 1.2, 'bandpass', 0.35)
      tone(ctx, d, t + 0.03, 0.5, 2200, 1900, 'sine', 0.12)
      tone(ctx, d, t + 0.03, 0.4, 3300, 3100, 'triangle', 0.05)
      break
    case 'chime':
      // Clockwork rattle: a tinny bell over a ratchet.
      tone(ctx, d, t, 0.25, 1760 + Math.random() * 200, 1700, 'triangle', 0.35)
      tone(ctx, d, t + 0.05, 0.2, 2637, 2600, 'sine', 0.18)
      noiseBurst(ctx, d, t, 0.12, 4000, 4, 'bandpass', 0.25)
      break
    case 'flare':
      noiseBurst(ctx, d, t, 0.9, 2500, 0.6, 'highpass', 0.3)
      noiseBurst(ctx, d, t, 0.5, 600, 1, 'bandpass', 0.2)
      break
    case 'breath':
      noiseBurst(ctx, d, t, 1.2, 600, 0.8, 'bandpass', 0.12)
      break
  }
}

/** Play a world event sound positioned relative to the listener. */
export function playWorldSound(w: World, listener: { x: number; y: number }, kind: 'synth' | 'sample', name: string, x: number, y: number, vol = 1, opts: { rate?: number; material?: string } = {}) {
  const dx = x - listener.x
  const dy = y - listener.y
  const d = Math.hypot(dx, dy)
  const maxD = kind === 'sample' ? 620 : 420
  if (d > maxD) return
  const att = Math.pow(1 - d / maxD, 1.6)
  const pan = Math.max(-1, Math.min(1, dx / 260))
  const muffled = d > 40 && !w.grid.los(listener.x, listener.y, x, y)
  const v = vol * att * (muffled ? 0.65 : 1)
  if (v < 0.01) return
  if (kind === 'synth') synth(name, v, pan, muffled, opts.material)
  else audio.playSfx(name, v, opts.rate ?? 1, pan, muffled)
}

/** Procedural ambience: distant metal, groaning, breathing. */
let ambientT = 6
export function ambientTick(dt: number, zone: number, night: boolean, sanity: number) {
  ambientT -= dt
  if (ambientT > 0) return
  ambientT = 7 + Math.random() * 14 - (sanity < 40 ? 4 : 0)
  const pan = Math.random() * 2 - 1
  const roll = Math.random()
  if (zone === Zone.FACILITY) synth(roll < 0.5 ? 'clang' : 'groan', 0.6, pan, true)
  else if (night) synth(roll < 0.4 ? 'groan' : roll < 0.7 ? 'clang' : 'breath', 0.5, pan, true)
  else if (roll < 0.3) synth('clang', 0.35, pan, true)
  if (sanity < 40 && Math.random() < 0.4) synth('breath', 0.4, Math.random() < 0.5 ? -0.6 : 0.6, false)
}
