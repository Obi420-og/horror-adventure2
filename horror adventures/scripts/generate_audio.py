#!/usr/bin/env python3
"""
Synthesised soundtrack and sound design for THE BELL OF ASHFALL.
Everything is generated from oscillators and noise; no samples are used.
Outputs seamless loops as 128 kbps MP3 plus sound effects.
"""
from __future__ import annotations

import math
import os
import subprocess
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "assets" / "audio"
OUT.mkdir(parents=True, exist_ok=True)
FFMPEG = ROOT / "node_modules" / "ffmpeg-static" / "ffmpeg"
SR = 44100
TAU = 2 * math.pi
rng_global = np.random.default_rng(1962)


def midi(m: int) -> float:
    return 440.0 * 2 ** ((m - 69) / 12)


NOTE = {
    "D1": midi(26), "D2": midi(38), "A2": midi(45), "Bb2": midi(46),
    "C3": midi(48), "D3": midi(50), "Eb3": midi(51), "E3": midi(52),
    "F3": midi(53), "G3": midi(55), "A3": midi(57), "Bb3": midi(58),
    "B3": midi(59), "C4": midi(60), "D4": midi(62), "Eb4": midi(63),
    "E4": midi(64), "F4": midi(65), "G4": midi(67), "A4": midi(69),
    "Bb4": midi(70), "B4": midi(71), "C5": midi(72), "D5": midi(74),
    "Eb5": midi(75), "E5": midi(76), "F5": midi(77), "A5": midi(81),
}

# ---------------------------------------------------------------------------
# primitives
# ---------------------------------------------------------------------------


def n_samples(dur: float) -> int:
    return int(dur * SR)


def tarr(dur: float) -> np.ndarray:
    return np.arange(n_samples(dur), dtype=np.float64) / SR


def fade_edges(x: np.ndarray, fade_in=0.01, fade_out=0.02) -> np.ndarray:
    n = len(x)
    a = int(fade_in * SR)
    b = int(fade_out * SR)
    if a > 0:
        x[:a] *= np.linspace(0, 1, a) ** 2
    if b > 0:
        x[-b:] *= np.linspace(1, 0, b) ** 2
    return x


def env_exp(n: int, attack=0.005, decay=2.0, release=0.0) -> np.ndarray:
    t = np.arange(n) / SR
    env = np.minimum(t / max(attack, 1e-5), 1.0)
    env *= np.exp(-t * decay)
    if release > 0:
        r = int(release * SR)
        if r > 0 and r < n:
            env[-r:] *= np.linspace(1, 0, r) ** 2
    return env


def soft_clip(x: np.ndarray, drive=1.2) -> np.ndarray:
    return np.tanh(x * drive) / math.tanh(drive)


def normalize(x: np.ndarray, peak=0.89) -> np.ndarray:
    m = np.max(np.abs(x))
    if m > 0:
        x = x * (peak / m)
    return x


def stereo(mono: np.ndarray, pan: float = 0.0) -> np.ndarray:
    pan = max(-1.0, min(1.0, pan))
    a = (pan + 1) * math.pi / 4
    return np.stack([mono * math.cos(a), mono * math.sin(a)], axis=1)


def white(n: int, seed=None) -> np.ndarray:
    rng = np.random.default_rng(seed)
    return rng.standard_normal(n).astype(np.float64)


def band_noise(dur: float, lo: float, hi: float, seed=1, tilt=0.0, width=2.0) -> np.ndarray:
    """FFT-shaped noise. Smooth edges to avoid ringing."""
    n = n_samples(dur)
    x = white(n, seed)
    spec = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    f = np.maximum(f, 0.5)
    lo = max(lo, 1.0)
    hi = max(hi, lo * 1.05)
    lo_mask = 1 / (1 + (lo / f) ** width)
    hi_mask = 1 / (1 + (f / hi) ** width)
    mask = lo_mask * hi_mask
    if tilt:
        mask *= (f / 1000.0) ** tilt
    spec *= mask
    out = np.fft.irfft(spec, n)
    m = np.max(np.abs(out))
    if m > 0:
        out /= m
    return out


def fft_filter(x: np.ndarray, lo: float, hi: float, width=2.0, tilt=0.0) -> np.ndarray:
    n = len(x)
    spec = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    f = np.maximum(f, 0.5)
    lo = max(lo, 1.0)
    hi = max(hi, lo * 1.05)
    mask = (1 / (1 + (lo / f) ** width)) * (1 / (1 + (f / hi) ** width))
    if tilt:
        mask *= (f / 1000.0) ** tilt
    return np.fft.irfft(spec * mask, n)


def convolve_fft(x: np.ndarray, ir: np.ndarray) -> np.ndarray:
    n = len(x) + len(ir) - 1
    nfft = 1 << (n - 1).bit_length()
    X = np.fft.rfft(x, nfft)
    H = np.fft.rfft(ir, nfft)
    y = np.fft.irfft(X * H, nfft)[: len(x)]
    return y


def make_ir(dur=2.6, decay=3.4, seed=7, predelay=0.02, lowpass=7000) -> np.ndarray:
    """Synthetic stereo impulse response with early reflections."""
    n = n_samples(dur)
    rng = np.random.default_rng(seed)
    t = np.arange(n) / SR
    # decorrelated channels
    channels = []
    for ch in range(2):
        x = rng.standard_normal(n) * np.exp(-t * decay)
        # roll off the top end
        spec = np.fft.rfft(x)
        f = np.fft.rfftfreq(n, 1 / SR)
        spec *= 1 / (1 + (f / lowpass) ** 2.2)
        x = np.fft.irfft(spec, n)
        # early reflections
        for _ in range(9):
            pos = int(rng.uniform(0.008, 0.13) * SR)
            if pos < n:
                x[pos] += rng.uniform(-0.8, 0.8)
        # pre-delay
        pd = int(predelay * SR)
        if pd > 0:
            x = np.concatenate([np.zeros(pd), x])[:n]
        channels.append(x)
    ir = np.stack(channels, axis=1)
    ir /= np.max(np.abs(ir))
    return ir


def reverb(x: np.ndarray, ir: np.ndarray, mix=0.3, send=1.0) -> np.ndarray:
    n = len(x)
    wet = np.zeros_like(x)
    padding = np.zeros((len(ir) + n, 2), dtype=np.float64)
    for ch in range(2):
        wet[:, ch] = convolve_fft(x[:, ch], ir[:, ch])[:n]
    m = np.max(np.abs(wet))
    if m > 0:
        wet /= m
    wet *= np.max(np.abs(x)) if np.max(np.abs(x)) > 0 else 1.0
    return x * (1 - mix) + wet * mix * send


def pad_layer(dur, freqs, amp=0.12, attack=4.0, release=4.0, bright=1.0, detune=0.0035, seed=1):
    """Slow, breathing additive pad. Returns stereo."""
    n = n_samples(dur)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    rng = np.random.default_rng(seed)
    for i, f in enumerate(freqs):
        for k, det in enumerate((-detune, 0.0, detune)):
            fv = f * (1 + det)
            # slow phase drift
            drift = 0.15 * np.sin(TAU * rng.uniform(0.03, 0.09) * t + rng.uniform(0, TAU))
            sig = np.zeros(n)
            maxh = max(2, int(min(18, 4200 / max(fv, 1))))
            for h in range(1, maxh + 1):
                w = 1.0 / h ** 1.65
                if h * fv > 5000:
                    break
                sig += w * np.sin(TAU * h * fv * t + drift * h + rng.uniform(0, TAU))
            env = np.ones(n)
            a = int(attack * SR)
            r = int(release * SR)
            if a > 0:
                env[:a] *= np.sin(np.linspace(0, math.pi / 2, a)) ** 2
            if r > 0:
                env[-r:] *= np.cos(np.linspace(0, math.pi / 2, r)) ** 2
            # slow swell
            env *= 1 + 0.12 * np.sin(TAU * rng.uniform(0.04, 0.08) * t + rng.uniform(0, TAU))
            pan = (-0.5 + (k / 2)) * 0.8
            out += stereo(sig * env, pan) * (amp / max(len(freqs), 1))
    return out


def organ_layer(dur, freqs, amp=0.1, attack=2.0, release=2.5):
    n = n_samples(dur)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for f in freqs:
        sig = np.zeros(n)
        for h, w in [(1, 1.0), (2, 0.5), (3, 0.32), (4, 0.18), (6, 0.1), (8, 0.05)]:
            sig += w * np.sin(TAU * h * f * t + 0.2 * np.sin(TAU * 0.13 * t))
        env = np.ones(n)
        a = int(attack * SR)
        r = int(release * SR)
        if a:
            env[:a] *= np.linspace(0, 1, a)
        if r:
            env[-r:] *= np.linspace(1, 0, r)
        out += stereo(sig * env, 0.0) * (amp / len(freqs))
    return out


def choir_layer(dur, freqs, amp=0.08, attack=3.5, release=4.0, seed=3):
    """Formant-shaped additive voices. The vowels are in the harmonics."""
    n = n_samples(dur)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    rng = np.random.default_rng(seed)
    for i, f in enumerate(freqs):
        for v in range(3):
            det = rng.uniform(-0.007, 0.007)
            fv = f * (1 + det)
            vib = 0.004 * np.sin(TAU * rng.uniform(4.2, 5.6) * t + rng.uniform(0, TAU))
            sig = np.zeros(n)
            for h in range(1, 28):
                fh = fv * h
                if fh > 4200:
                    break
                form = (
                    math.exp(-((fh - 650) ** 2) / (2 * 170**2))
                    + 0.7 * math.exp(-((fh - 1150) ** 2) / (2 * 230**2))
                    + 0.3 * math.exp(-((fh - 2600) ** 2) / (2 * 380**2))
                )
                if form < 0.02:
                    continue
                sig += (form / h**0.25) * np.sin(TAU * h * fv * t * (1 + vib) + rng.uniform(0, TAU))
            env = np.ones(n)
            a = int(attack * SR)
            r = int(release * SR)
            if a:
                env[:a] *= np.sin(np.linspace(0, math.pi / 2, a)) ** 2
            if r:
                env[-r:] *= np.cos(np.linspace(0, math.pi / 2, r)) ** 2
            pan = rng.uniform(-0.7, 0.7)
            out += stereo(sig * env, pan) * (amp / (len(freqs) * 3))
    return out


def piano_note(freq, dur=6.0, amp=0.2, bright=1.0):
    n = n_samples(dur)
    t = np.arange(n) / SR
    # two slightly detuned strings and inharmonic partials
    sig = np.zeros(n)
    ratios = [(1.0, 1.0, 1.0), (2.003, 0.52, 1.55), (3.009, 0.28, 2.1), (4.02, 0.14, 2.8),
              (5.04, 0.08, 3.4), (6.07, 0.045, 4.2), (8.11, 0.02, 5.2)]
    for ratio, a, d in ratios:
        sig += a * np.exp(-t * d) * np.sin(TAU * freq * ratio * t + 0.3 * np.sin(TAU * 0.7 * t))
    sig += 0.06 * np.exp(-t * 70) * white(n, seed=int(freq) + 3)
    env = np.minimum(t / 0.004, 1.0) * np.exp(-t * 0.18)
    sig *= env * amp * bright
    return sig


def pluck(freq, dur=4.0, amp=0.12):
    n = n_samples(dur)
    t = np.arange(n) / SR
    sig = np.sin(TAU * freq * t) + 0.4 * np.sin(TAU * 2.002 * freq * t) + 0.15 * np.sin(TAU * 3.01 * freq * t)
    sig *= np.exp(-t * 1.4) * np.minimum(t / 0.003, 1.0) * amp
    return sig


def saw_lead(freq, dur=4.0, amp=0.08, vibrato=5.0):
    n = n_samples(dur)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for h in range(1, 14):
        sig += (1 / h**1.2) * np.sin(TAU * h * freq * t + 0.4 * np.sin(TAU * vibrato * t) * h)
    env = np.minimum(t / 0.4, 1.0) * np.minimum((dur - t) / 0.6, 1.0).clip(0, 1)
    return sig * env * amp


def bell_sound(freq=73.4, dur=12.0, amp=0.9, seed=2, strike=True):
    n = n_samples(dur)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    # partials (ratio, amplitude, decay multiplier)
    parts = [
        (0.5, 0.42, 0.55), (1.0, 0.75, 0.8), (1.19, 0.3, 1.0), (1.5, 0.38, 0.9),
        (2.0, 0.45, 1.2), (2.5, 0.24, 1.35), (3.01, 0.18, 1.5), (4.1, 0.1, 1.7),
        (5.4, 0.06, 1.9), (6.8, 0.035, 2.2),
    ]
    for ratio, a, d in parts:
        f = freq * ratio
        phase = 0.9 * np.exp(-t * 2.0) * np.sin(TAU * f * 1.41 * t + seed)
        sig += a * np.exp(-t * (0.55 * d) * (1.7 if freq > 60 else 1.0)) * np.sin(TAU * f * t + phase)
    if strike:
        strike_n = min(n, int(0.16 * SR))
        st = np.zeros(n)
        noise = white(strike_n, seed + 10)
        st[:strike_n] = noise * np.exp(-np.arange(strike_n) / (SR * 0.015))
        sig += st * 0.5
    # sub thump
    sub = np.sin(TAU * (freq * 0.5) * t) * np.exp(-t * 0.9) * 0.25
    sig += sub
    sig *= amp
    return sig


def heartbeat(dur=2.0, bpm=58, amp=0.5):
    n = n_samples(dur)
    out = np.zeros(n)
    period = 60.0 / bpm
    for offset, strength in [(0.0, 1.0), (0.27, 0.62)]:
        start = int(offset * SR)
        length = int(0.32 * SR)
        if start + length > n:
            continue
        t = np.arange(length) / SR
        f = 72 * np.exp(-t * 12) + 33
        phase = TAU * np.cumsum(f) / SR
        thump = np.sin(phase) * np.exp(-t * 15) * strength
        thump += white(length, seed=41 + int(offset * 10)) * np.exp(-t * 45) * 0.2 * strength
        out[start : start + length] += thump
    return out * amp


def breath(dur=3.0, amp=0.15, seed=8):
    n = n_samples(dur)
    t = np.arange(n) / SR
    x = white(n, seed)
    x = fft_filter(x, 300, 2500, width=2)
    env = np.sin(np.linspace(0, math.pi, n)) ** 2
    env *= 1 + 0.3 * np.sin(TAU * 2.3 * t)
    return x * env * amp


def creak(dur=2.0, amp=0.2, seed=4, pitch=1.0):
    n = n_samples(dur)
    t = np.arange(n) / SR
    # a resonant sweep with noisy excitation
    f0 = np.linspace(90 * pitch, 160 * pitch, n) * (1 + 0.05 * np.sin(TAU * 0.7 * t))
    phase = TAU * np.cumsum(f0) / SR
    tone = np.sin(phase) + 0.5 * np.sin(phase * 2.01) + 0.2 * np.sin(phase * 3.03)
    noise = white(n, seed) * 0.4
    env = np.sin(np.linspace(0, math.pi, n)) ** 2
    return (tone * 0.4 + noise) * env * amp


def drip(amp=0.12, seed=6):
    dur = 0.7
    n = n_samples(dur)
    t = np.arange(n) / SR
    f = 1200 * np.exp(-t * 25) + 500
    phase = TAU * np.cumsum(f) / SR
    sig = np.sin(phase) * np.exp(-t * 18)
    sig += white(n, seed) * 0.03 * np.exp(-t * 80)
    return sig * amp


def crow(amp=0.12, seed=9):
    dur = 0.55
    n = n_samples(dur)
    t = np.arange(n) / SR
    f = 700 + 250 * np.sin(TAU * 9 * t) - 300 * t
    phase = TAU * np.cumsum(f) / SR
    sig = np.sin(phase) * np.exp(-t * 7) * (0.5 + 0.5 * np.sin(TAU * 28 * t))
    sig += white(n, seed) * 0.15 * np.exp(-t * 20)
    return sig * amp


def metal_hit(amp=0.2, seed=11, f=180):
    dur = 2.4
    n = n_samples(dur)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for ratio, a in [(1, 1), (2.76, 0.6), (5.4, 0.3), (8.9, 0.16)]:
        sig += a * np.sin(TAU * f * ratio * t + 0.5 * np.sin(TAU * f * ratio * 0.3 * t)) * np.exp(-t * (3 + ratio))
    sig += white(n, seed) * np.exp(-t * 30) * 0.4
    return sig * amp


def thunder(amp=0.15):
    dur = 6
    x = band_noise(dur, 18, 140, seed=21)
    t = np.arange(n_samples(dur)) / SR
    env = np.minimum(t / 0.4, 1.0) * np.exp(-t * 0.7)
    return x * env * amp


class Mix:
    def __init__(self, dur):
        self.n = n_samples(dur)
        self.buf = np.zeros((self.n, 2))

    def add(self, sig, start=0.0, gain=1.0, pan=0.0):
        if sig.ndim == 1:
            sig = stereo(sig, pan)
        s = int(start * SR)
        if s >= self.n:
            return
        end = min(self.n, s + len(sig))
        self.buf[s:end] += sig[: end - s] * gain

    def add_loop(self, sig, gain=1.0):
        if sig.ndim == 1:
            sig = stereo(sig, 0.0)
        if len(sig) < self.n:
            reps = int(np.ceil(self.n / len(sig)))
            sig = np.tile(sig, (reps, 1))[: self.n]
        self.buf += sig[: self.n] * gain


def make_loop(x: np.ndarray, crossfade=4.0) -> np.ndarray:
    n = int(crossfade * SR)
    if len(x) <= n * 2:
        return x
    body = x[:-n].copy()
    fade = np.linspace(0, 1, n)[:, None]
    body[:n] = body[:n] * fade + x[-n:] * (1 - fade)
    return body


def master_eq(x: np.ndarray, profile="music") -> np.ndarray:
    """Gentle master tilt: remove sub rumble, restore midrange presence."""
    out = np.empty_like(x)
    n = len(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    f = np.maximum(f, 0.5)
    hp = 1.0 / (1.0 + (32.0 / f) ** 4)
    if profile == "music":
        low = 1.0 + (10 ** (-3.2 / 20) - 1.0) / (1.0 + (f / 170.0) ** 2)
        pres = 1.0 + (10 ** (3.2 / 20) - 1.0) * np.exp(-0.5 * (np.log2(f / 1100.0) / 1.05) ** 2)
        high = 1.0 + (10 ** (0.8 / 20) - 1.0) / (1.0 + (5200.0 / f) ** 2)
    elif profile == "sfx":
        low = 1.0 + (10 ** (-1.2 / 20) - 1.0) / (1.0 + (f / 150.0) ** 2)
        pres = 1.0 + (10 ** (1.6 / 20) - 1.0) * np.exp(-0.5 * (np.log2(f / 1400.0) / 1.2) ** 2)
        high = 1.0 + (10 ** (0.5 / 20) - 1.0) / (1.0 + (6000.0 / f) ** 2)
    else:
        low = pres = high = 1.0
    gain = hp * low * pres * high
    for ch in range(2):
        spec = np.fft.rfft(x[:, ch])
        out[:, ch] = np.fft.irfft(spec * gain, n)
    return out


def encode(wav: np.ndarray, name: str, bitrate="128k", loop=True, profile="music"):
    wav = np.asarray(wav, dtype=np.float64)
    wav = np.nan_to_num(wav)
    wav = np.stack([wav[:, 0], wav[:, 1]], axis=1) if wav.ndim == 1 else wav
    wav -= wav.mean(axis=0, keepdims=True)
    wav = normalize(wav, 0.89)
    wav = soft_clip(wav, 1.05)
    wav = master_eq(wav, profile)
    wav = normalize(wav, 0.74)
    if loop:
        wav = make_loop(wav, 3.0)
    raw = OUT / (name + ".wav")
    mp3 = OUT / (name + ".mp3")
    pcm = (np.clip(wav, -1, 1) * 32767).astype(np.int16)
    import wave

    with wave.open(str(raw), "wb") as f:
        f.setnchannels(2)
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes(pcm.tobytes())
    subprocess.run(
        [str(FFMPEG), "-y", "-hide_banner", "-loglevel", "error", "-i", str(raw),
         "-codec:a", "libmp3lame", "-b:a", bitrate, str(mp3)],
        check=True,
    )
    raw.unlink(missing_ok=True)
    print(f"  {mp3.name:24s} {mp3.stat().st_size/1024:7.0f} KB  {len(wav)/SR:5.1f}s")


# ---------------------------------------------------------------------------
# shared textures
# ---------------------------------------------------------------------------


def wind(dur, amp=0.08, seed=1):
    n = n_samples(dur)
    l = band_noise(dur, 30, 700, seed=seed)
    r = band_noise(dur, 30, 700, seed=seed + 1)
    t = np.arange(n) / SR
    mod = 0.55 + 0.45 * np.sin(TAU * 0.045 * t + 0.8) * np.sin(TAU * 0.017 * t + 2.0)
    mod = np.clip(mod, 0.2, 1.0)
    return np.stack([l * mod, r * mod], axis=1) * amp


def room_tone(dur, amp=0.02, freq=60, seed=3):
    t = tarr(dur)
    hum = np.sin(TAU * freq * t) * 0.6 + np.sin(TAU * freq * 2 * t) * 0.25
    hum *= 1 + 0.08 * np.sin(TAU * 0.1 * t)
    air = band_noise(dur, 200, 1800, seed=seed) * 0.4
    return stereo(hum * 0.5 + air, 0.0) * amp


def heartbeat_bed(dur, bpm=60, amp=0.05, start=0.0):
    n = n_samples(dur)
    out = np.zeros((n, 2))
    period = 60 / bpm
    t0 = start
    while t0 < dur - 1:
        hb = heartbeat(min(2.0, dur - t0), bpm=60 / period, amp=1.0)
        s = int(t0 * SR)
        e = min(n, s + len(hb))
        out[s:e, 0] += hb[: e - s] * amp
        out[s:e, 1] += hb[: e - s] * amp
        t0 += period
    return out


# ---------------------------------------------------------------------------
# tracks
# ---------------------------------------------------------------------------


def track_title():
    dur = 60.0
    m = Mix(dur)
    m.add_loop(wind(dur, 0.10, 11))
    m.add_loop(band_noise(dur, 1800, 6000, seed=12) * 0.012)
    # drone
    m.add(pad_layer(dur, [NOTE["D1"], NOTE["D2"]], amp=0.10, attack=6, release=6, seed=1), 0, 1)
    # chords
    chords = [
        (0.0, 17.0, [NOTE["D3"], NOTE["F3"], NOTE["A3"], NOTE["D4"]]),
        (14.0, 17.0, [NOTE["Bb2"], NOTE["D3"], NOTE["F3"], NOTE["Bb3"]]),
        (28.0, 17.0, [NOTE["F3"], NOTE["A3"], NOTE["C4"], NOTE["F4"]]),
        (42.0, 18.0, [NOTE["D3"], NOTE["A3"], NOTE["D4"], NOTE["F4"]]),
    ]
    for start, cdur, freqs in chords:
        m.add(pad_layer(cdur, freqs, amp=0.085, attack=5, release=6, seed=int(start) + 7), start)
    # choir enters quietly
    m.add(choir_layer(26, [NOTE["F3"], NOTE["A3"], NOTE["D4"]], amp=0.09, attack=8, release=8, seed=5), 28)
    # cello
    for note, start, cdur in [("D3", 6, 20), ("F3", 18, 16), ("E3", 34, 14), ("D3", 43, 16)]:
        m.add(stereo(saw_lead(NOTE[note], cdur, amp=0.075, vibrato=4.1), -0.2), start)
    # piano motif
    piano_notes = [
        ("D4", 4.5, 0.55, 0.16), ("A4", 6.2, 0.5, 0.11), ("F4", 8.6, 0.65, 0.14),
        ("Bb3", 17.6, 0.6, 0.13), ("D4", 19.4, 0.5, 0.10), ("F4", 21.0, 0.7, 0.12),
        ("A3", 29.4, 0.6, 0.12), ("C4", 31.4, 0.5, 0.10), ("E4", 33.0, 0.75, 0.11),
        ("F4", 35.0, 0.6, 0.09), ("D4", 43.2, 0.7, 0.14), ("A3", 46.0, 0.6, 0.10),
        ("D3", 49.0, 1.0, 0.12),
    ]
    for note, start, pdur, amp in piano_notes:
        m.add(stereo(piano_note(NOTE[note], pdur + 3, amp=amp * 1.7), 0.1), start)
    # distant bells
    m.add(stereo(bell_sound(73.4, 13, amp=0.16, seed=3), -0.1), 1.0)
    m.add(stereo(bell_sound(73.4, 15, amp=0.10, seed=4), 0.2), 40.0)
    # airy high note
    m.add(stereo(saw_lead(NOTE["D5"], 18, amp=0.02, vibrato=3.2), 0.4), 27)
    x = reverb(m.buf, make_ir(2.8, 2.6, seed=31), mix=0.32)
    encode(x, "theme-title", "128k", loop=True)


def track_ward_dusk():
    dur = 46.0
    m = Mix(dur)
    m.add_loop(room_tone(dur, 0.05, 60))
    m.add_loop(wind(dur, 0.02, 21))
    m.add_loop(band_noise(dur, 900, 5000, seed=22) * 0.008)
    chords = [
        (0, 13, [NOTE["D2"], NOTE["F3"], NOTE["A3"]]),
        (12, 13, [NOTE["Bb2"], NOTE["D3"], NOTE["F3"]]),
        (24, 13, [NOTE["G2"] if "G2" in NOTE else NOTE["D2"], NOTE["Bb2"], NOTE["D3"]]),
        (36, 12, [NOTE["A2"], NOTE["C3"], NOTE["E3"]]),
    ]
    for start, cdur, freqs in chords:
        m.add(pad_layer(cdur, freqs, amp=0.10, attack=4, release=4, seed=start + 1), start)
    # piano fragments
    for note, start, amp in [("A3", 3.5, 0.08), ("F4", 7.0, 0.06), ("D4", 18.0, 0.08), ("E4", 30.0, 0.05), ("D3", 38.0, 0.08)]:
        m.add(stereo(piano_note(NOTE[note], 5, amp=amp), -0.1), start)
    # drips
    rng = np.random.default_rng(5)
    for start in [2.0, 7.3, 8.1, 14.8, 19.2, 22.6, 27.4, 31.0, 35.5, 40.2]:
        m.add(stereo(drip(0.07, seed=int(start * 10)), rng.uniform(-0.6, 0.6)), start)
    # metal creak / gurney
    for start in [10.0, 25.5, 41.0]:
        m.add(stereo(creak(2.4, 0.035, seed=int(start), pitch=1.4), 0.3), start)
    # distant bell
    m.add(stereo(bell_sound(73.4, 10, amp=0.06, seed=9), 0.2), 0.5)
    x = reverb(m.buf, make_ir(3.0, 3.0, seed=32, lowpass=5000), mix=0.34)
    encode(x, "ward-dusk", "128k")


def track_choir_dusk():
    dur = 48.0
    m = Mix(dur)
    m.add_loop(wind(dur, 0.03, 31))
    m.add_loop(room_tone(dur, 0.02, 50, seed=4))
    chords = [
        (0, 15, [NOTE["D3"], NOTE["F3"], NOTE["A3"], NOTE["D4"]]),
        (13, 15, [NOTE["Bb2"], NOTE["D3"], NOTE["F3"], NOTE["Bb3"]]),
        (26, 14, [NOTE["G2"] if "G2" in NOTE else NOTE["D2"], NOTE["Bb2"], NOTE["D3"], NOTE["G3"]]),
        (38, 12, [NOTE["A2"], NOTE["C3"], NOTE["E3"], NOTE["A3"]]),
    ]
    for start, cdur, freqs in chords:
        m.add(organ_layer(cdur, freqs, amp=0.12, attack=2.5, release=3), start)
        m.add(choir_layer(cdur, [f * 2 for f in freqs], amp=0.045, attack=4, release=4, seed=start + 2), start)
    # solo voice
    m.add(choir_layer(12, [NOTE["D5"], NOTE["F5"]], amp=0.05, attack=3, release=4, seed=12), 25)
    # candle crackle
    rng = np.random.default_rng(6)
    for _ in range(46):
        start = rng.uniform(1, dur - 1)
        n = int(0.02 * SR)
        sig = white(n, int(start * 100)) * np.exp(-np.arange(n) / (SR * 0.004))
        m.add(stereo(sig, 0.0), start, 0.012)
    for start in [9.0, 33.0]:
        m.add(stereo(creak(2.8, 0.025, seed=int(start), pitch=0.7), 0.2), start)
    m.add(stereo(bell_sound(73.4, 12, amp=0.07, seed=13), 0.0), 0.5)
    x = reverb(m.buf, make_ir(3.2, 2.2, seed=33, lowpass=6000), mix=0.40)
    encode(x, "choir-dusk", "128k")


def track_orchard_dusk():
    dur = 48.0
    m = Mix(dur)
    m.add_loop(wind(dur, 0.13, 41))
    m.add_loop(band_noise(dur, 200, 1400, seed=42) * 0.02)
    chords = [
        (0, 14, [NOTE["D2"], NOTE["A2"], NOTE["D3"]]),
        (12, 14, [NOTE["Bb2"], NOTE["D3"], NOTE["F3"]]),
        (24, 14, [NOTE["G2"] if "G2" in NOTE else NOTE["D2"], NOTE["Bb2"], NOTE["D3"]]),
        (36, 12, [NOTE["D2"], NOTE["A2"], NOTE["F3"]]),
    ]
    for start, cdur, freqs in chords:
        m.add(pad_layer(cdur, freqs, amp=0.11, attack=4.5, release=5, seed=start + 9), start)
    # creaking branches
    rng = np.random.default_rng(8)
    for _ in range(8):
        start = rng.uniform(2, dur - 4)
        m.add(stereo(creak(rng.uniform(2, 4), rng.uniform(0.025, 0.06), seed=int(start), pitch=rng.uniform(0.4, 1.5)), rng.uniform(-0.8, 0.8)), start)
    # fiddle motif
    fiddle_notes = [("D4", 4, 5), ("F4", 9, 4), ("E4", 13, 5), ("D4", 18, 7), ("C4", 26, 5), ("D4", 31, 6), ("A3", 38, 8)]
    for note, start, pdur in fiddle_notes:
        m.add(stereo(saw_lead(NOTE[note], pdur, amp=0.045, vibrato=3.8), rng.uniform(-0.4, 0.4)), start)
    # crows
    for start in [7.0, 23.0, 35.5, 44.0]:
        m.add(stereo(crow(0.06, seed=int(start)), 0.4), start)
    # low thunder
    m.add(thunder(0.08), 16)
    m.add(thunder(0.05), 39)
    # piano fragments
    for note, start, amp in [("D3", 2.0, 0.07), ("A3", 21.0, 0.05), ("D4", 33.0, 0.06)]:
        m.add(stereo(piano_note(NOTE[note], 6, amp=amp), 0.2), start)
    x = reverb(m.buf, make_ir(2.6, 2.8, seed=34), mix=0.25)
    encode(x, "orchard-dusk", "128k")


def track_tide_dusk():
    dur = 48.0
    m = Mix(dur)
    m.add_loop(wind(dur, 0.06, 51))
    m.add_loop(band_noise(dur, 60, 500, seed=52) * 0.06)  # water body
    # lapping
    n = n_samples(dur)
    t = np.arange(n) / SR
    lap = band_noise(dur, 80, 700, seed=53) * (0.5 + 0.5 * np.sin(TAU * 0.13 * t + 1)) ** 2
    m.add_loop(stereo(lap, 0.3) * 0.06)
    m.add(pad_layer(dur, [NOTE["D1"], NOTE["D2"]], amp=0.17, attack=7, release=7, seed=3), 0)
    chords = [
        (0, 17, [NOTE["D3"], NOTE["A3"], NOTE["D4"]]),
        (15, 17, [NOTE["Bb2"], NOTE["D3"], NOTE["F3"]]),
        (30, 18, [NOTE["F3"], NOTE["A3"], NOTE["C4"], NOTE["F4"]]),
    ]
    for start, cdur, freqs in chords:
        m.add(pad_layer(cdur, freqs, amp=0.1, attack=5, release=5, seed=start + 4), start)
    # foghorn
    for start in [7.0, 27.0, 42.0]:
        f = NOTE["D2"] * 0.5
        t = tarr(7)
        horn = (np.sin(TAU * f * t) + 0.4 * np.sin(TAU * f * 2.01 * t) + 0.2 * np.sin(TAU * f * 3 * t))
        horn *= np.minimum(t / 1.2, 1) * np.minimum((7 - t) / 2.0, 1).clip(0, 1)
        m.add(stereo(horn * 0.035, 0.1), start)
    # piano
    for note, start, amp in [("A3", 3, 0.09), ("D4", 15, 0.07), ("F4", 26, 0.06), ("D3", 38, 0.08)]:
        m.add(stereo(piano_note(NOTE[note], 7, amp=amp), -0.1), start)
    m.add(stereo(bell_sound(73.4, 13, amp=0.08, seed=14), 0.1), 1.0)
    x = reverb(m.buf, make_ir(3.2, 2.5, seed=35), mix=0.36)
    encode(x, "tide-dusk", "128k")


def track_ward_night():
    dur = 48.0
    m = Mix(dur)
    m.add_loop(room_tone(dur, 0.045, 60))
    m.add_loop(wind(dur, 0.04, 61))
    m.add(pad_layer(dur, [NOTE["D2"], NOTE["Eb3"], NOTE["A2"]], amp=0.13, attack=5, release=5, seed=6), 0)
    m.add(pad_layer(28, [NOTE["D3"], NOTE["Eb4"], NOTE["B3"]], amp=0.08, attack=6, release=5, seed=7), 12)
    m.add_loop(heartbeat_bed(dur, 62, amp=0.075))
    # metallic scrapes and hits
    for start, f in [(5.0, 120), (13.5, 260), (22.0, 180), (31.5, 90), (40.0, 300)]:
        m.add(stereo(metal_hit(0.05, seed=int(start), f=f), rng_global.uniform(-0.7, 0.7)), start)
    for start in [8.0, 18.5, 27.0, 37.0, 44.0]:
        m.add(stereo(creak(2.2, 0.03, seed=int(start), pitch=0.5), -0.4), start)
    # whispers
    for start in [10.0, 20.0, 33.0, 42.0]:
        m.add(stereo(breath(3.0, 0.09, seed=int(start)), rng_global.uniform(-0.8, 0.8)), start)
    # piano dissonance
    for note, start, amp in [("Eb4", 12, 0.05), ("A3", 24, 0.06), ("D4", 36, 0.05)]:
        m.add(stereo(piano_note(NOTE[note], 5, amp=amp), -0.2), start)
    m.add(stereo(bell_sound(73.4, 12, amp=0.09, seed=17), 0.0), 0.3)
    x = reverb(m.buf, make_ir(2.8, 3.2, seed=36), mix=0.3)
    encode(x, "ward-night", "128k")


def track_choir_night():
    dur = 50.0
    m = Mix(dur)
    m.add_loop(wind(dur, 0.04, 71))
    m.add_loop(room_tone(dur, 0.015, 50, seed=8))
    m.add(organ_layer(dur, [NOTE["D2"], NOTE["Eb3"], NOTE["A2"]], amp=0.14, attack=3, release=4), 0)
    m.add(choir_layer(30, [NOTE["D4"], NOTE["Eb4"], NOTE["A4"]], amp=0.075, attack=6, release=6, seed=9), 5)
    m.add(choir_layer(18, [NOTE["D5"], NOTE["Eb5"]], amp=0.045, attack=5, release=5, seed=10), 28)
    m.add_loop(heartbeat_bed(dur, 52, amp=0.065))
    # rope creak / breathing
    for start in [3.0, 12.0, 21.0, 30.0, 39.0, 46.0]:
        m.add(stereo(creak(2.6, 0.04, seed=int(start), pitch=0.9), 0.5), start)
    for start in [7.0, 17.0, 26.0, 35.0, 44.0]:
        m.add(stereo(breath(2.5, 0.08, seed=int(start)), rng_global.uniform(-0.8, 0.8)), start)
    m.add(stereo(bell_sound(73.4, 14, amp=0.12, seed=18), 0.0), 0.5)
    x = reverb(m.buf, make_ir(3.4, 2.3, seed=37, lowpass=6500), mix=0.42)
    encode(x, "choir-night", "128k")


def track_orchard_night():
    dur = 48.0
    m = Mix(dur)
    m.add_loop(wind(dur, 0.14, 81))
    m.add_loop(band_noise(dur, 40, 300, seed=82) * 0.03)
    m.add(pad_layer(dur, [NOTE["D2"], NOTE["A2"], NOTE["Eb3"]], amp=0.11, attack=5, release=5, seed=11), 0)
    m.add_loop(heartbeat_bed(dur, 70, amp=0.085))
    # low ostinato
    for i in range(int(dur / 0.75)):
        start = i * 0.75
        f = NOTE["D2"] if i % 4 != 3 else NOTE["Bb2"]
        m.add(stereo(saw_lead(f, 0.55, amp=0.03, vibrato=0), 0.0), start)
    # tool hits / creaks
    for start, f in [(4.0, 90), (11.0, 300), (17.0, 140), (25.0, 210), (34.0, 80), (43.0, 260)]:
        m.add(stereo(metal_hit(0.04, seed=int(start), f=f), rng_global.uniform(-0.8, 0.8)), start)
    for start in [6.0, 19.0, 29.0, 38.0]:
        m.add(stereo(creak(3.0, 0.05, seed=int(start), pitch=0.6), rng_global.uniform(-0.6, 0.6)), start)
    # crow
    for start in [14.0, 40.0]:
        m.add(stereo(crow(0.08, seed=int(start)), 0.3), start)
    m.add(stereo(bell_sound(73.4, 12, amp=0.09, seed=19), 0.0), 0.5)
    x = reverb(m.buf, make_ir(2.6, 3.0, seed=38), mix=0.24)
    encode(x, "orchard-night", "128k")


def track_finale():
    dur = 52.0
    m = Mix(dur)
    m.add_loop(wind(dur, 0.10, 91))
    m.add_loop(band_noise(dur, 30, 250, seed=92) * 0.06)
    m.add(pad_layer(dur, [NOTE["D1"], NOTE["D2"]], amp=0.22, attack=4, release=6, seed=12), 0)
    m.add(pad_layer(30, [NOTE["D3"], NOTE["Eb4"], NOTE["A3"], NOTE["B3"]], amp=0.15, attack=5, release=6, seed=13), 4)
    m.add(choir_layer(34, [NOTE["D4"], NOTE["Eb4"], NOTE["A4"]], amp=0.12, attack=6, release=7, seed=14), 8)
    m.add_loop(heartbeat_bed(dur, 76, amp=0.11))
    # tolls
    for start in [0.0, 9.0, 18.0, 27.0, 36.0]:
        m.add(stereo(bell_sound(73.4, 15, amp=0.18, seed=int(start) + 20), rng_global.uniform(-0.2, 0.2)), start)
    # rising cluster
    for start, note in [(14, "D4"), (18, "Eb4"), (22, "A4"), (26, "Bb4"), (30, "D5"), (34, "Eb5")]:
        m.add(stereo(saw_lead(NOTE[note], 18, amp=0.035, vibrato=4.4), rng_global.uniform(-0.6, 0.6)), start)
    # metal / crack
    for start in [22.0, 38.0, 45.0]:
        m.add(stereo(metal_hit(0.06, seed=int(start), f=rng_global.uniform(80, 320)), rng_global.uniform(-0.7, 0.7)), start)
    for start in [6.0, 16.0, 31.0, 43.0]:
        m.add(stereo(breath(3.0, 0.1, seed=int(start)), rng_global.uniform(-0.8, 0.8)), start)
    # piano hits
    for note, start in [("D3", 5.0), ("A3", 15.0), ("Bb3", 25.0), ("D4", 40.0)]:
        m.add(stereo(piano_note(NOTE[note], 7, amp=0.10), 0.0), start)
    x = reverb(m.buf, make_ir(3.0, 2.8, seed=39), mix=0.35)
    encode(x, "finale", "128k")


def track_ending_dawn():
    dur = 56.0
    m = Mix(dur)
    m.add_loop(wind(dur, 0.045, 101))
    # warm D major / Bm / G / A
    chords = [
        (0, 16, [NOTE["D3"], NOTE["F3"] * 0 + NOTE["A3"], NOTE["D4"]]),
        (14, 16, [NOTE["B3"], NOTE["D4"], NOTE["F4"] * 0 + NOTE["A3"]]),
        (28, 16, [NOTE["G2"] if "G2" in NOTE else NOTE["D2"], NOTE["B3"], NOTE["D4"], NOTE["G4"] if "G4" in NOTE else NOTE["D4"]]),
        (42, 14, [NOTE["A2"], NOTE["C4"], NOTE["E4"], NOTE["A4"]]),
    ]
    for start, cdur, freqs in chords:
        m.add(pad_layer(cdur, freqs, amp=0.11, attack=5, release=5, seed=start + 15), start)
        m.add(choir_layer(cdur, [f * 2 for f in freqs], amp=0.035, attack=6, release=6, seed=start + 16), start)
    # cello
    for note, start, cdur in [("D3", 2, 18), ("A3", 19, 16), ("F3", 35, 18)]:
        m.add(stereo(saw_lead(NOTE[note], cdur, amp=0.045, vibrato=4.0), 0.1), start)
    # piano melody
    melody = [
        ("D4", 2.0, 0.11), ("F4", 4.0, 0.09), ("A4", 6.0, 0.10), ("D5", 9.0, 0.09),
        ("C5", 14.0, 0.07), ("A4", 16.5, 0.08), ("F4", 19.0, 0.09),
        ("G4", 26.0, 0.08), ("B4", 28.0, 0.09), ("D5", 31.0, 0.08),
        ("A4", 38.0, 0.09), ("F4", 41.0, 0.07), ("D4", 45.0, 0.10), ("A3", 49.0, 0.08),
    ]
    for note, start, amp in melody:
        m.add(stereo(piano_note(NOTE[note], 6, amp=amp, bright=0.9), 0.1), start)
    # birds / air
    m.add_loop(band_noise(dur, 2500, 7000, seed=102) * 0.006)
    # final bell, soft and human
    m.add(stereo(bell_sound(73.4, 14, amp=0.10, seed=25), 0.2), 38)
    x = reverb(m.buf, make_ir(3.4, 2.0, seed=40, lowpass=8000), mix=0.38)
    encode(x, "ending-dawn", "128k", loop=False)


def track_ending_dark():
    dur = 48.0
    m = Mix(dur)
    m.add_loop(wind(dur, 0.07, 111))
    m.add(pad_layer(dur, [NOTE["D1"], NOTE["D2"]], amp=0.18, attack=6, release=8, seed=17), 0)
    m.add(pad_layer(26, [NOTE["D3"], NOTE["A3"], NOTE["Eb3"]], amp=0.07, attack=7, release=7, seed=18), 8)
    m.add_loop(heartbeat_bed(dur, 48, amp=0.04))
    for note, start, amp in [("D4", 6, 0.07), ("A3", 16, 0.06), ("Eb4", 27, 0.05), ("D3", 38, 0.07)]:
        m.add(stereo(piano_note(NOTE[note], 7, amp=amp), 0.1), start)
    for start in [1.0, 30.0]:
        m.add(stereo(bell_sound(73.4, 15, amp=0.09, seed=int(start) + 30), 0.1), start)
    for start in [12.0, 40.0]:
        m.add(stereo(breath(3.4, 0.06, seed=int(start)), -0.5), start)
    x = reverb(m.buf, make_ir(3.2, 2.5, seed=41), mix=0.36)
    encode(x, "ending-dark", "128k", loop=False)


def track_ending_keeper():
    dur = 50.0
    m = Mix(dur)
    m.add_loop(wind(dur, 0.055, 121))
    m.add(pad_layer(dur, [NOTE["D2"], NOTE["A2"], NOTE["D3"]], amp=0.11, attack=6, release=7, seed=19), 0)
    m.add_loop(heartbeat_bed(dur, 46, amp=0.035))
    # the title motif, slower and lower
    melody = [("D4", 3, 0.09), ("A4", 7, 0.07), ("F4", 11, 0.08), ("D3", 18, 0.09), ("A3", 25, 0.07), ("F4", 31, 0.08), ("E4", 38, 0.07), ("D4", 43, 0.09)]
    for note, start, amp in melody:
        m.add(stereo(piano_note(NOTE[note], 7, amp=amp), 0.1), start)
    m.add(choir_layer(20, [NOTE["F3"], NOTE["A3"], NOTE["D4"]], amp=0.035, attack=7, release=8, seed=20), 22)
    for start in [5.0, 34.0]:
        m.add(stereo(bell_sound(73.4, 14, amp=0.08, seed=int(start) + 40), -0.1), start)
    # handbell
    m.add(stereo(bell_sound(440, 5, amp=0.025, seed=28), 0.4), 47.0)
    x = reverb(m.buf, make_ir(3.4, 2.2, seed=42), mix=0.38)
    encode(x, "ending-keeper", "128k", loop=False)


def track_ending_hollow():
    dur = 50.0
    m = Mix(dur)
    m.add_loop(band_noise(dur, 20, 160, seed=131) * 0.08)
    m.add_loop(wind(dur, 0.04, 132))
    m.add(pad_layer(dur, [NOTE["D1"], NOTE["Eb3"]], amp=0.16, attack=8, release=8, seed=21), 0)
    m.add_loop(heartbeat_bed(dur, 42, amp=0.06))
    for start in [4.0, 14.0, 24.0, 36.0]:
        m.add(stereo(breath(4.0, 0.09, seed=int(start)), rng_global.uniform(-0.7, 0.7)), start)
    # reversed-feeling choir swells
    for start, dur_ in [(8, 14), (28, 16)]:
        ch = choir_layer(dur_, [NOTE["D3"], NOTE["Eb3"], NOTE["A3"]], amp=0.055, attack=dur_ * 0.6, release=4, seed=start)
        m.add(ch[::-1], start)
    for start in [2.0, 38.0]:
        m.add(stereo(bell_sound(36.7, 16, amp=0.10, seed=int(start) + 50), 0.0), start)
    x = reverb(m.buf, make_ir(3.6, 2.0, seed=43), mix=0.4)
    encode(x, "ending-hollow", "128k", loop=False)


# ---------------------------------------------------------------------------
# SFX
# ---------------------------------------------------------------------------


def sfx_bell_toll():
    dur = 18.0
    m = Mix(dur)
    m.add(stereo(bell_sound(73.4, 18, amp=0.75, seed=60), 0.0), 0)
    m.add(stereo(bell_sound(36.7, 16, amp=0.35, seed=61), 0.0), 0)
    m.add(stereo(metal_hit(0.2, seed=62, f=90), 0.05), 0.02)
    x = reverb(m.buf, make_ir(4.2, 1.7, seed=63, lowpass=6500), mix=0.45)
    encode(x, "bell-toll", "192k", loop=False, profile="sfx")


def sfx_bell_hand():
    dur = 5.0
    m = Mix(dur)
    m.add(stereo(bell_sound(440, 5, amp=0.35, seed=64), 0.0), 0)
    m.add(stereo(bell_sound(880, 3, amp=0.12, seed=65), 0.0), 0.0)
    x = reverb(m.buf, make_ir(2.2, 3.0, seed=66, lowpass=9000), mix=0.35)
    encode(x, "bell-hand", "160k", loop=False, profile="sfx")


def sfx_bell_crack():
    dur = 5.0
    m = Mix(dur)
    m.add(stereo(metal_hit(0.28, seed=67, f=73), 0.0), 0)
    m.add(stereo(band_noise(1.0, 800, 6000, seed=68) * 0.3, 0.0), 0)
    m.add(stereo(bell_sound(73.4, 4, amp=0.25, seed=69), 0.0), 0.0)
    x = reverb(m.buf, make_ir(2.4, 2.8, seed=70), mix=0.3)
    encode(x, "bell-crack", "160k", loop=False, profile="sfx")


def sfx_heartbeat():
    m = Mix(2.0)
    m.add(stereo(heartbeat(2.0, bpm=60, amp=0.7), 0.0), 0.0)
    encode(m.buf, "heartbeat", "128k", loop=False, profile="sfx")


def sfx_click():
    dur = 0.22
    n = n_samples(dur)
    t = np.arange(n) / SR
    sig = np.sin(TAU * 320 * t) * np.exp(-t * 55) * 0.4
    sig += white(n, 71) * np.exp(-t * 140) * 0.25
    m = Mix(dur)
    m.add(stereo(sig, 0.0), 0)
    encode(m.buf, "click", "128k", loop=False, profile="sfx")


def sfx_choose():
    dur = 1.2
    m = Mix(dur)
    t = tarr(dur)
    thud = np.sin(TAU * (55 * np.exp(-t * 4) + 28) * t) * np.exp(-t * 7) * 0.5
    m.add(stereo(thud, 0.0), 0)
    rev = breath(0.9, 0.25, seed=72)[::-1]
    m.add(stereo(rev, 0.0), 0.03)
    m.add(stereo(bell_sound(220, 1.5, amp=0.04, seed=73), 0.0), 0.02)
    x = reverb(m.buf, make_ir(1.4, 4.0, seed=74), mix=0.25)
    encode(x, "choose", "128k", loop=False, profile="sfx")


def sfx_page():
    dur = 0.8
    m = Mix(dur)
    x = band_noise(dur, 1200, 7000, seed=75)
    t = tarr(dur)
    env = np.sin(np.linspace(0, math.pi, n_samples(dur))) ** 2
    m.add(stereo(x * env * 0.18, 0.1), 0.05)
    encode(m.buf, "page", "128k", loop=False, profile="sfx")


def sfx_stinger():
    dur = 5.0
    m = Mix(dur)
    m.add(pad_layer(5, [NOTE["D1"], NOTE["Eb3"], NOTE["A2"]], amp=0.3, attack=0.4, release=3, seed=76), 0)
    m.add(stereo(metal_hit(0.18, seed=77, f=73), 0.0), 0.05)
    x = reverb(m.buf, make_ir(2.8, 2.4, seed=78), mix=0.35)
    encode(x, "stinger", "160k", loop=False, profile="sfx")


def sfx_whisper():
    dur = 5.0
    m = Mix(dur)
    for i, start in enumerate([0.2, 1.1, 2.4, 3.3]):
        n = n_samples(1.2)
        t = np.arange(n) / SR
        noise = white(n, 80 + i)
        noise = fft_filter(noise, 400, 3000, width=2)
        env = np.sin(np.linspace(0, math.pi, n)) ** 2
        mod = 0.4 + 0.6 * np.abs(np.sin(TAU * (3.1 + i * 0.7) * t))
        m.add(stereo(noise * env * mod * 0.22, rng_global.uniform(-0.8, 0.8)), start)
    x = reverb(m.buf, make_ir(2.8, 2.8, seed=81), mix=0.4)
    encode(x, "whisper", "128k", loop=False, profile="sfx")


def sfx_door():
    dur = 4.0
    m = Mix(dur)
    m.add(stereo(creak(3.8, 0.35, seed=82, pitch=0.5), -0.4), 0.0)
    m.add(stereo(metal_hit(0.06, seed=83, f=110), 0.3), 2.4)
    x = reverb(m.buf, make_ir(2.6, 2.6, seed=84), mix=0.3)
    encode(x, "door", "128k", loop=False, profile="sfx")


def sfx_water():
    dur = 4.0
    m = Mix(dur)
    m.add(stereo(band_noise(dur, 60, 1200, seed=85) * 0.3, 0.2), 0.0)
    m.add(stereo(drip(0.3, seed=86), -0.3), 1.2)
    m.add(stereo(drip(0.2, seed=87), 0.4), 2.6)
    x = reverb(m.buf, make_ir(2.4, 3.0, seed=88), mix=0.28)
    encode(x, "water", "128k", loop=False, profile="sfx")


def sfx_static():
    dur = 2.0
    m = Mix(dur)
    x = band_noise(dur, 500, 8000, seed=89, width=1.2)
    t = tarr(dur)
    env = (0.5 + 0.5 * np.sin(TAU * 13 * t)) * np.minimum(t / 0.1, 1) * np.minimum((dur - t) / 0.1, 1).clip(0, 1)
    m.add(stereo(x * env * 0.15, 0.0), 0)
    encode(m.buf, "static", "128k", loop=False, profile="sfx")


# ---------------------------------------------------------------------------


def track_salt_dusk():
    dur = 48.0
    m = Mix(dur)
    m.add_loop(wind(dur, 0.09, 301))
    m.add_loop(band_noise(dur, 60, 500, seed=302) * 0.07)
    n = n_samples(dur)
    t = np.arange(n) / SR
    lap = band_noise(dur, 90, 750, seed=303) * (0.5 + 0.5 * np.sin(TAU * 0.11 * t + 1.2)) ** 2
    m.add_loop(stereo(lap, 0.3) * 0.06)
    m.add(pad_layer(dur, [NOTE["D2"], NOTE["A2"], NOTE["D3"]], amp=0.16, attack=7, release=7, seed=304), 0)
    chords = [
        (0, 17, [NOTE["D3"], NOTE["F3"], NOTE["A3"]]),
        (15, 17, [NOTE["Bb2"], NOTE["D3"], NOTE["F3"]]),
        (30, 18, [NOTE["A2"], NOTE["C3"], NOTE["E3"]]),
    ]
    for start, cdur, freqs in chords:
        m.add(pad_layer(cdur, freqs, amp=0.1, attack=5, release=5, seed=start + 305), start)
    # foghorn
    for start in [6.0, 28.0, 43.0]:
        f = NOTE["A2"] * 0.5
        ht = tarr(7)
        horn = np.sin(TAU * f * ht) + 0.5 * np.sin(TAU * f * 2.01 * ht) + 0.2 * np.sin(TAU * f * 3 * ht)
        horn *= np.minimum(ht / 1.2, 1) * np.minimum((7 - ht) / 2, 1).clip(0, 1)
        m.add(stereo(horn * 0.04, 0.15), start)
    for note, start, amp in [("A3", 3, 0.08), ("D4", 14, 0.06), ("F4", 26, 0.07), ("D3", 39, 0.08)]:
        m.add(stereo(piano_note(NOTE[note], 7, amp=amp), -0.1), start)
    m.add(stereo(bell_sound(73.4, 13, amp=0.07, seed=306), 0.1), 1.0)
    m.add(stereo(creak(3.0, 0.035, seed=307, pitch=0.7), 0.4), 20)
    x = reverb(m.buf, make_ir(3.2, 2.5, seed=308), mix=0.36)
    encode(x, "salt-dusk", "128k")


def track_salt_night():
    dur = 50.0
    m = Mix(dur)
    m.add_loop(wind(dur, 0.08, 311))
    m.add_loop(band_noise(dur, 50, 500, seed=312) * 0.06)
    m.add(pad_layer(dur, [NOTE["D2"], NOTE["A2"], NOTE["Eb3"]], amp=0.14, attack=6, release=7, seed=313), 0)
    m.add_loop(heartbeat_bed(dur, 62, amp=0.085))
    for start in [4.0, 14.0, 24.0, 36.0, 45.0]:
        m.add(stereo(creak(3.0, 0.04, seed=int(start), pitch=0.5), rng_global.uniform(-0.7, 0.7)), start)
    for start in [8.0, 20.0, 32.0, 43.0]:
        m.add(stereo(breath(3.2, 0.08, seed=int(start)), rng_global.uniform(-0.8, 0.8)), start)
    for start, f in [(12.0, 120), (28.0, 220), (40.0, 160)]:
        m.add(stereo(metal_hit(0.035, seed=int(start), f=f), rng_global.uniform(-0.6, 0.6)), start)
    for note, start, amp in [("A3", 9, 0.06), ("F4", 22, 0.05), ("D4", 35, 0.06)]:
        m.add(stereo(piano_note(NOTE[note], 6, amp=amp), -0.2), start)
    m.add(stereo(bell_sound(73.4, 14, amp=0.1, seed=314), 0.0), 10.0)
    x = reverb(m.buf, make_ir(3.4, 2.5, seed=315), mix=0.36)
    encode(x, "salt-night", "128k")


def track_hush_dusk():
    dur = 48.0
    m = Mix(dur)
    m.add_loop(wind(dur, 0.06, 321))
    static = band_noise(dur, 700, 6000, seed=322) * (0.5 + 0.5 * np.sin(TAU * 0.23 * tarr(dur)))
    m.add_loop(stereo(static, 0.1) * 0.035)
    m.add_loop(room_tone(dur, 0.035, 60, seed=323))
    m.add(pad_layer(dur, [NOTE["D2"], NOTE["A2"]], amp=0.13, attack=6, release=7, seed=324), 0)
    m.add(pad_layer(30, [NOTE["D3"], NOTE["F3"], NOTE["C4"]], amp=0.075, attack=6, release=6, seed=325), 10)
    # signal beeps
    for start in [3.0, 9.5, 17.0, 31.0, 40.0]:
        beep = np.zeros(n_samples(0.7))
        tt = np.arange(len(beep)) / SR
        beep += np.sin(TAU * 880 * tt) * np.exp(-tt * 3) * 0.06
        m.add(stereo(beep, rng_global.uniform(-0.4, 0.4)), start)
    for note, start, amp in [("A3", 6, 0.07), ("D4", 18, 0.05), ("F4", 33, 0.05)]:
        m.add(stereo(piano_note(NOTE[note], 6, amp=amp), -0.1), start)
    m.add(stereo(creak(2.6, 0.03, seed=326, pitch=0.8), 0.2), 23)
    x = reverb(m.buf, make_ir(2.8, 2.8, seed=327), mix=0.3)
    encode(x, "hush-dusk", "128k")


def track_hush_night():
    dur = 50.0
    m = Mix(dur)
    m.add_loop(wind(dur, 0.07, 331))
    static = band_noise(dur, 800, 7000, seed=332) * (0.45 + 0.55 * np.abs(np.sin(TAU * 0.17 * tarr(dur))))
    m.add_loop(stereo(static, -0.2) * 0.04)
    m.add(pad_layer(dur, [NOTE["D2"], NOTE["Eb3"], NOTE["A2"]], amp=0.16, attack=6, release=7, seed=333), 0)
    m.add_loop(heartbeat_bed(dur, 56, amp=0.075))
    for start in [5.0, 16.0, 27.0, 40.0]:
        m.add(stereo(metal_hit(0.04, seed=int(start), f=140), rng_global.uniform(-0.7, 0.7)), start)
        m.add(stereo(breath(3.0, 0.09, seed=int(start) + 1), rng_global.uniform(-0.8, 0.8)), start + 1.2)
    for start in [10.0, 22.0, 36.0, 46.0]:
        m.add(stereo(creak(2.8, 0.03, seed=int(start), pitch=0.4), rng_global.uniform(-0.6, 0.6)), start)
    m.add(stereo(bell_sound(73.4, 14, amp=0.07, seed=334), 0.0), 12.0)
    x = reverb(m.buf, make_ir(3.2, 2.6, seed=335), mix=0.35)
    encode(x, "hush-night", "128k")


def track_chase():
    dur = 36.0
    m = Mix(dur)
    m.add_loop(band_noise(dur, 40, 300, seed=341) * 0.05)
    n = n_samples(dur)
    t = np.arange(n) / SR
    # pulsing root
    beat = 60 / 128
    for i in range(int(dur / beat)):
        start = i * beat
        f = NOTE["D2"] if i % 4 else NOTE["A2"]
        env = np.minimum(tarr(beat * 0.9) / 0.01, 1) * np.exp(-tarr(beat * 0.9) * 4)
        m.add(stereo(np.sin(TAU * f * tarr(beat * 0.9)) * env * 0.12, 0.0), start)
        if i % 2 == 0:
            m.add(stereo(metal_hit(0.03, seed=int(start * 10), f=180), 0.2), start)
    m.add_loop(heartbeat_bed(dur, 128, amp=0.09))
    # dissonant string stabs
    for start in [3.0, 7.5, 12.0, 18.0, 23.5, 29.0, 33.0]:
        m.add(pad_layer(2.4, [NOTE["D3"], NOTE["Eb4"], NOTE["A3"]], amp=0.22, attack=0.15, release=1.4, seed=int(start)), start)
    # rising noise
    riser = band_noise(6, 500, 9000, seed=342)
    rt = np.arange(len(riser)) / SR
    riser = riser * np.minimum(rt / 5, 1) ** 2 * 0.15
    m.add(stereo(riser, 0.0), 28)
    m.add(pad_layer(dur, [NOTE["D1"], NOTE["A2"]], amp=0.1, attack=3, release=4, seed=343), 0)
    x = reverb(m.buf, make_ir(2.2, 3.2, seed=344), mix=0.25)
    encode(x, "chase", "128k")


def sfx_scare():
    dur = 3.2
    m = Mix(dur)
    n = n_samples(dur)
    tt = np.arange(n) / SR
    # high screech
    f = 1600 * np.exp(-tt * 1.4) + 220
    phase = TAU * np.cumsum(f) / SR
    screech = (np.sin(phase) + 0.5 * np.sin(phase * 1.41) + 0.3 * np.sin(phase * 2.03))
    screech *= np.exp(-tt * 4) * np.minimum(tt / 0.005, 1) * 0.3
    # noise burst
    noise = white(n, 351) * np.exp(-tt * 18) * 0.5
    # low hit
    sub = np.sin(TAU * 38 * tt) * np.exp(-tt * 2.2) * 0.5
    # metallic ring
    ring = np.sin(TAU * 900 * tt) * np.exp(-tt * 3) * 0.08
    m.add(stereo(screech + noise + sub + ring, 0.0), 0)
    x = reverb(m.buf, make_ir(2.8, 3.0, seed=352, lowpass=9000), mix=0.3)
    encode(x, "scare", "192k", loop=False, profile="sfx")


def main():
    import sys

    only = sys.argv[1] if len(sys.argv) > 1 else "all"
    tasks = {
        "title": track_title,
        "ward-dusk": track_ward_dusk,
        "choir-dusk": track_choir_dusk,
        "orchard-dusk": track_orchard_dusk,
        "tide-dusk": track_tide_dusk,
        "ward-night": track_ward_night,
        "choir-night": track_choir_night,
        "orchard-night": track_orchard_night,
        "salt-dusk": track_salt_dusk,
        "salt-night": track_salt_night,
        "hush-dusk": track_hush_dusk,
        "hush-night": track_hush_night,
        "chase": track_chase,
        "scare": sfx_scare,
        "finale": track_finale,
        "ending-dawn": track_ending_dawn,
        "ending-dark": track_ending_dark,
        "ending-keeper": track_ending_keeper,
        "ending-hollow": track_ending_hollow,
        "bell-toll": sfx_bell_toll,
        "bell-hand": sfx_bell_hand,
        "bell-crack": sfx_bell_crack,
        "heartbeat": sfx_heartbeat,
        "click": sfx_click,
        "choose": sfx_choose,
        "page": sfx_page,
        "stinger": sfx_stinger,
        "whisper": sfx_whisper,
        "door": sfx_door,
        "water": sfx_water,
        "static": sfx_static,
    }
    for name, fn in tasks.items():
        if only in ("all", name):
            print(name)
            fn()
    print("done")


if __name__ == "__main__":
    main()
