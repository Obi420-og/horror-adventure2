#!/usr/bin/env python3
"""
Procedural matte paintings for THE BELL OF ASHFALL.
Rendered with Pillow + NumPy: layered fog, light bloom, film grain and
hand-placed silhouettes. No external image assets are used.
"""
from __future__ import annotations

import math
import os
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "assets" / "img"
OUT.mkdir(parents=True, exist_ok=True)

W, H = 1920, 1080
SS = 2  # supersampling factor for drawn masks

# --------------------------------------------------------------------------
# small math / image helpers
# --------------------------------------------------------------------------


def clamp(x, lo=0.0, hi=1.0):
    return max(lo, min(hi, x))


def smooth(t):
    t = clamp(t)
    return t * t * (3.0 - 2.0 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def mix(c1, c2, t):
    return tuple(lerp(c1[i], c2[i], t) for i in range(3))


def rgba(hexstr):
    hexstr = hexstr.lstrip("#")
    return tuple(int(hexstr[i : i + 2], 16) for i in (0, 2, 4))


def np_img(img: Image.Image) -> np.ndarray:
    return np.asarray(img.convert("RGB")).astype(np.float32) / 255.0


def to_img(arr: np.ndarray) -> Image.Image:
    return Image.fromarray(np.clip(arr * 255.0, 0, 255).astype(np.uint8), "RGB")


def gradient(w, h, stops):
    """Vertical gradient from (position, color) stops."""
    ys = np.linspace(0, 1, h)
    stops = sorted(stops, key=lambda s: s[0])
    out = np.zeros((h, w, 3), np.float32)
    for ch in range(3):
        vals = np.interp(ys, [s[0] for s in stops], [s[1][ch] for s in stops])
        out[:, :, ch] = vals[:, None]
    return out


def fbm(seed, w=W, h=H, base=180, octaves=5, stretch_x=1.0, persistence=0.55):
    """Smooth fractal noise, stretched horizontally for fog banks."""
    rng = np.random.default_rng(seed)
    total = np.zeros((h, w), np.float32)
    amp = 1.0
    norm = 0.0
    scale = base
    for _ in range(octaves):
        gw = max(2, int(w / (scale * stretch_x)))
        gh = max(2, int(h / scale))
        grid = rng.random((gh, gw)).astype(np.float32)
        lay = np.asarray(
            Image.fromarray((grid * 255).astype(np.uint8), "L").resize(
                (w, h), Image.BICUBIC
            ),
            np.float32,
        ) / 255.0
        total += lay * amp
        norm += amp
        amp *= persistence
        scale = max(8, scale // 2)
    total /= max(norm, 1e-6)
    lo, hi = total.min(), total.max()
    return (total - lo) / max(hi - lo, 1e-6)


def screen(base: np.ndarray, layer: np.ndarray, alpha=1.0):
    return 1.0 - (1.0 - base) * (1.0 - np.clip(layer * alpha, 0, 1))


def add_glow(img: np.ndarray, x, y, radius, color, strength=1.0, ratio=1.0):
    yy, xx = np.mgrid[0 : img.shape[0], 0 : img.shape[1]]
    d = np.sqrt(((xx - x) / ratio) ** 2 + (yy - y) ** 2) / max(radius, 1)
    fall = np.exp(-(d**2) * 2.6) * strength
    col = np.array(color, np.float32)
    if col.max() > 1.2:
        col = col / 255.0
    return screen(img, fall[:, :, None] * col[None, None, :])


def radial_mask(w, h, x, y, r, softness=0.6):
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt((xx - x) ** 2 + (yy - y) ** 2) / max(r, 1)
    a = np.clip(1 - (d - softness) / max(1 - softness, 1e-4), 0, 1)
    return (a * a * (3 - 2 * a)).astype(np.float32)


def mask_from_draw(draw_fn, w=W, h=H, ss=SS, blur=0.0, offset=(0, 0)):
    mask = Image.new("L", (w * ss, h * ss), 0)
    d = ImageDraw.Draw(mask)
    draw_fn(d, ss)
    mask = mask.resize((w, h), Image.LANCZOS)
    if blur:
        mask = mask.filter(ImageFilter.GaussianBlur(blur))
    if offset != (0, 0):
        mask = ImageChops.offset(mask, *offset)
    return np.asarray(mask, np.float32) / 255.0


def paste(base, mask, color, alpha=1.0, blend="normal"):
    col = np.array(color, np.float32)
    if col.max() > 1.2:
        col = col / 255.0
    m = np.clip(mask * alpha, 0, 1)[:, :, None]
    if blend == "screen":
        return base * (1 - m) + screen(base, col[None, None, :]) * m
    if blend == "multiply":
        return base * (1 - m) + base * col * m
    return base * (1 - m) + col * m


def paste_gradient(base, mask, top_color, bottom_color, alpha=1.0):
    if max(top_color) > 1.2:
        top_color = tuple(c / 255 for c in top_color)
    if max(bottom_color) > 1.2:
        bottom_color = tuple(c / 255 for c in bottom_color)
    h = base.shape[0]
    t = np.linspace(0, 1, h)[:, None, None]
    col = np.array(top_color, np.float32) * (1 - t) + np.array(bottom_color, np.float32) * t
    m = np.clip(mask * alpha, 0, 1)[:, :, None]
    return base * (1 - m) + col * m


def fog(img, color, density=0.4, seed=1, horizon=0.55, thickness=0.45, stretch=2.2, alpha=1.0):
    h, w = img.shape[:2]
    n = fbm(seed, w, h, base=220, octaves=5, stretch_x=stretch)
    yy = np.linspace(0, 1, h)[:, None]
    band = np.exp(-((yy - horizon) ** 2) / max(thickness**2, 1e-5))
    band = band * 0.85 + 0.15
    m = np.clip((n * 0.75 + 0.25) * band * density * alpha, 0, 1)
    return paste(img, m, color, 1.0)


def vignette(img, strength=0.55, power=2.2):
    h, w = img.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    nx = (xx - w / 2) / (w / 2)
    ny = (yy - h / 2) / (h / 2)
    d = np.sqrt(nx**2 + ny**2) / math.sqrt(2)
    v = 1 - strength * np.clip(d, 0, 1) ** power
    return img * v[:, :, None]


def grain(img, amount=0.035, seed=5, chroma=0.006):
    rng = np.random.default_rng(seed)
    h, w = img.shape[:2]
    g = rng.normal(0, 1, (h, w)).astype(np.float32)
    g = np.asarray(Image.fromarray(((g * 0.5 + 0.5) * 255).astype(np.uint8)).filter(
        ImageFilter.GaussianBlur(0.35)
    ), np.float32) / 255.0 - 0.5
    img = img + g[:, :, None] * amount
    if chroma:
        cr = rng.normal(0, 1, (h, w)).astype(np.float32)
        cb = rng.normal(0, 1, (h, w)).astype(np.float32)
        img[:, :, 0] += cr * chroma
        img[:, :, 2] += cb * chroma
    return img


def bloom(img, threshold=0.62, radius=38, strength=0.55):
    lum = img.max(axis=2)
    bright = np.clip((lum - threshold) / max(1 - threshold, 1e-4), 0, 1)[:, :, None]
    high = img * bright
    out = np.zeros_like(img)
    for ch in range(3):
        im = Image.fromarray((np.clip(high[:, :, ch], 0, 1) * 255).astype(np.uint8), "L")
        im = im.filter(ImageFilter.GaussianBlur(radius))
        out[:, :, ch] = np.asarray(im, np.float32) / 255.0
    return screen(img, out, strength)


def grade(img, shadows=(0.02, 0.035, 0.045), highlights=(0.05, 0.035, 0.015), contrast=1.04, sat=0.92):
    img = img * contrast + (1 - contrast) * 0.5
    lum = img.mean(axis=2, keepdims=True)
    sh = np.array(shadows, np.float32)[None, None, :]
    hi = np.array(highlights, np.float32)[None, None, :]
    img = img + sh * (1 - lum) ** 2 + hi * lum**2
    gray = img.mean(axis=2, keepdims=True)
    img = gray + (img - gray) * sat
    return img


def finish(img, seed=1, vig=0.6, grain_amt=0.032, bloom_amt=0.5, threshold=0.6, chroma_shift=1.2):
    img = np.clip(img, 0, 1)
    img = bloom(img, threshold=threshold, radius=42, strength=bloom_amt)
    img = grade(img)
    img = vignette(img, vig)
    # subtle chromatic aberration towards the edges
    if chroma_shift:
        yy, xx = np.mgrid[0:H, 0:W]
        edge = (np.abs(xx - W / 2) / (W / 2)) ** 3
        shift = (edge * chroma_shift).astype(np.int32)
        r = np.take_along_axis(img[:, :, 0], (xx - shift).clip(0, W - 1), axis=1)
        img[:, :, 0] = r
        b = np.take_along_axis(img[:, :, 2], (xx + shift).clip(0, W - 1), axis=1)
        img[:, :, 2] = b
    img = grain(img, grain_amt, seed=seed * 7 + 3)
    img = np.clip(img, 0, 1) ** (1 / 1.06)
    return to_img(img)


def save(img: Image.Image, name: str, quality=88):
    path = OUT / name
    img.save(path, "JPEG", quality=quality, subsampling=1, optimize=True)
    print(f"  wrote {path.relative_to(ROOT)}  {path.stat().st_size/1024:.0f} KB")


# --------------------------------------------------------------------------
# shared scenery
# --------------------------------------------------------------------------


def moon(img, x, y, r, color=(220, 212, 192), strength=1.0, rings=True):
    color = tuple(c / 255.0 if c > 1.2 else c for c in color)
    img = add_glow(img, x, y, r * 2.8, color, 0.22 * strength, ratio=1.0)
    m = radial_mask(W, H, x, y, r, 0.94)
    disc = paste(img, m, color, 0.92 * strength)
    # mottled lunar surface
    n = fbm(99 + int(x), W, H, base=60, octaves=5)
    disc = paste(disc, m * np.clip((n - 0.42) * 1.6, 0, 1), (0.33, 0.31, 0.27), 0.22 * strength)
    rng = np.random.default_rng(123)
    for _ in range(10):
        mx = x + rng.uniform(-0.55, 0.55) * r
        my = y + rng.uniform(-0.55, 0.55) * r
        rr = rng.uniform(0.08, 0.26) * r
        cm = radial_mask(W, H, mx, my, rr, 0.4) * rng.uniform(0.05, 0.16)
        disc = paste(disc, cm, (0.35, 0.33, 0.29), 0.5)
    # soft halo just beyond the limb
    limb = np.clip((radial_mask(W, H, x, y, r * 1.35, 0.75) - m), 0, 1) * 0.18
    disc = screen(disc, limb[:, :, None] * np.array(color, np.float32))
    return disc


def tree(draw, x, ground, height, width, seed, color, ss=SS, lean=0.0, branches=True):
    """Recursive crooked silhouette tree."""
    rng = random.Random(seed)

    def branch(x0, y0, ang, length, thick, depth):
        x1 = x0 + math.sin(ang) * length
        y1 = y0 - math.cos(ang) * length
        draw.line([(x0 * ss, y0 * ss), (x1 * ss, y1 * ss)], fill=color, width=max(1, int(thick * ss)))
        if depth <= 0:
            return
        n = 2 if depth > 1 else rng.choice([2, 3])
        for i in range(n):
            spread = rng.uniform(0.38, 0.8) * (1 if i % 2 == 0 else -1)
            na = ang + spread + rng.uniform(-0.12, 0.12)
            nl = length * rng.uniform(0.58, 0.76)
            branch(x1, y1, na, nl, max(1, thick * 0.6), depth - 1)

    branch(x, ground, lean + rng.uniform(-0.08, 0.08), height * 0.42, width, 4 if branches else 3)
    return None


def silhouette_figure(draw, x, y, h, color, ss=2, coat=True, hat=False, child=False):
    """A small human silhouette, feet at y."""
    hh = h
    hw = hh * (0.15 if not child else 0.13)
    draw.ellipse([(x - hw * 0.36) * ss, (y - hh) * ss, (x + hw * 0.36) * ss, (y - hh + hh * 0.16) * ss], fill=color)
    # body / coat
    pts = [
        (x - hw * 0.7, y - hh * 0.83),
        (x - hw * 1.25, y - hh * 0.06),
        (x - hw * 0.55, y),
        (x + hw * 0.55, y),
        (x + hw * 1.25, y - hh * 0.06),
        (x + hw * 0.7, y - hh * 0.83),
    ]
    draw.polygon([(px * ss, py * ss) for px, py in pts], fill=color)
    if hat:
        draw.rectangle(
            [(x - hw * 1.1) * ss, (y - hh * 1.02) * ss, (x + hw * 1.1) * ss, (y - hh * 0.96) * ss], fill=color
        )
        draw.rectangle(
            [(x - hw * 0.55) * ss, (y - hh * 1.2) * ss, (x + hw * 0.55) * ss, (y - hh * 1.0) * ss], fill=color
        )


def birds(draw, rng, count, x0, x1, y0, y1, color, ss=SS, scale=1.0):
    for _ in range(count):
        x = rng.uniform(x0, x1)
        y = rng.uniform(y0, y1)
        s = rng.uniform(4, 11) * scale
        draw.line([(x * ss, y * ss), ((x - s) * ss, (y - s * 0.45) * ss)], fill=color, width=max(1, int(1.5 * ss)))
        draw.line([(x * ss, y * ss), ((x + s) * ss, (y - s * 0.45) * ss)], fill=color, width=max(1, int(1.5 * ss)))


def reeds(draw, rng, y_base, x0, x1, count, color, ss=SS, height=90):
    for _ in range(count):
        x = rng.uniform(x0, x1)
        hgt = rng.uniform(height * 0.35, height)
        lean = rng.uniform(-0.22, 0.22)
        draw.line(
            [(x * ss, y_base * ss), ((x + lean * hgt) * ss, (y_base - hgt) * ss)],
            fill=color,
            width=max(1, int(rng.uniform(1, 2.6) * ss)),
        )
        if rng.random() < 0.25:
            hx = x + lean * hgt
            draw.ellipse(
                [(hx - 3) * ss, (y_base - hgt - 10) * ss, (hx + 3) * ss, (y_base - hgt) * ss],
                fill=color,
            )


def dark_shape(img, fn, color=(0.015, 0.018, 0.02), alpha=1.0, blur=0.7):
    m = mask_from_draw(fn, blur=blur)
    return paste(img, m, color, alpha)


# --------------------------------------------------------------------------
# 1. TITLE — the tower across the water
# --------------------------------------------------------------------------


def art_title():
    print("title")
    img = gradient(W, H, [
        (0.0, (0.012, 0.028, 0.034)),
        (0.22, (0.035, 0.06, 0.065)),
        (0.42, (0.10, 0.13, 0.13)),
        (0.54, (0.30, 0.30, 0.26)),
        (0.60, (0.34, 0.31, 0.25)),
        (0.64, (0.13, 0.15, 0.145)),
        (0.72, (0.035, 0.05, 0.052)),
        (1.0, (0.008, 0.014, 0.016)),
    ])
    # storm clouds above the fog
    n = fbm(201, W, H, base=320, octaves=6, stretch_x=2.4)
    cloud_mask = np.clip((n - 0.45) * 2.2, 0, 1)
    yy = np.linspace(0, 1, H)[:, None]
    cloud_mask = cloud_mask * np.clip(1.4 - yy * 2.2, 0, 1) * 0.8
    img = paste(img, cloud_mask, (0.035, 0.055, 0.06), 0.75)

    img = moon(img, 1380, 315, 100, (200, 196, 180), 0.8)

    # ragged clouds crossing the moon
    n2 = fbm(202, W, H, base=170, octaves=5, stretch_x=2.8)
    band = np.exp(-((np.linspace(0, 1, H)[:, None] - 0.30) ** 2) / (2 * 0.05 ** 2))
    cross = np.clip((n2 - 0.5) * 3.0, 0, 1) * band * 0.7
    img = paste(img, cross, (0.11, 0.13, 0.13), 0.65)

    img = fog(img, (0.47, 0.48, 0.43), 0.52, seed=11, horizon=0.58, thickness=0.20, stretch=3.2)

    # distant hills
    hill = mask_from_draw(
        lambda d, s: d.polygon(
            [(0, 710 * s), (300, 640 * s), (560, 675 * s), (820, 615 * s), (1080, 655 * s),
             (1390, 605 * s), (1660, 645 * s), (1920, 610 * s), (1920, 820 * s), (0, 820 * s)],
            fill=255,
        ), blur=2
    )
    img = paste(img, hill, (0.075, 0.09, 0.09), 0.9)
    img = fog(img, (0.48, 0.49, 0.45), 0.40, seed=12, horizon=0.63, thickness=0.10, stretch=4.0)

    # the chapel on the headland
    def chapel(d, s):
        b = 760
        # nave
        d.polygon([(820 * s, b * s), (820 * s, 615 * s), (895 * s, 565 * s), (1000 * s, 565 * s),
                   (1080 * s, 615 * s), (1080 * s, b * s)], fill=255)
        d.polygon([(800 * s, 625 * s), (940 * s, 540 * s), (1100 * s, 620 * s)], fill=255)
        # tower
        d.rectangle([(860 * s, 430 * s), (950 * s, 640 * s)], fill=255)
        # spire
        d.polygon([(850 * s, 438 * s), (905 * s, 330 * s), (960 * s, 438 * s)], fill=255)
        d.line([(905 * s, 332 * s), (905 * s, 292 * s)], fill=255, width=3 * s)
        d.line([(893 * s, 305 * s), (917 * s, 305 * s)], fill=255, width=3 * s)
        # bell opening (arch)
        d.rectangle([(888 * s, 390 * s), (922 * s, 438 * s)], fill=0)
        d.ellipse([(888 * s, 376 * s), (922 * s, 408 * s)], fill=0)
        # side annex
        d.polygon([(1080 * s, 660 * s), (1160 * s, 640 * s), (1160 * s, b * s), (1080 * s, b * s)], fill=255)
        # buttresses
        for bx in (820, 1000, 1080):
            d.rectangle([((bx - 7) * s, 630 * s), ((bx + 7) * s, b * s)], fill=255)

    img = dark_shape(img, chapel, (0.012, 0.018, 0.019), 0.97, blur=0.5)

    # warm bell glimmer
    img = add_glow(img, 905, 408, 26, (1.0, 0.62, 0.24), 0.5)
    m = mask_from_draw(lambda d, s: d.rectangle([(892 * s, 396 * s), (918 * s, 432 * s)], fill=255), blur=0.8)
    img = paste(img, m, (0.95, 0.68, 0.34), 0.9, "screen")

    # water
    water_top = 760
    wm = mask_from_draw(lambda d, s: d.polygon([(0, water_top * s), (W * s, water_top * s), (W * s, H * s), (0, H * s)], fill=255), blur=1.5)
    water = gradient(W, H, [
        (0.0, (0.07, 0.085, 0.085)), (0.45, (0.04, 0.055, 0.058)),
        (0.7, (0.018, 0.028, 0.03)), (1.0, (0.006, 0.012, 0.014)),
    ])
    rng = np.random.default_rng(44)
    ripple = np.sin(np.linspace(0, 100, H)[:, None] * 1.2 + np.linspace(0, 8, W)[None, :]) * 0.5 + 0.5
    water = water + ripple[:, :, None] * 0.006
    img = img * (1 - wm[:, :, None]) + water * wm[:, :, None]
    # moon path
    path_mask = mask_from_draw(
        lambda d, s: d.polygon([(1290 * s, 770 * s), (1470 * s, 770 * s), (1700 * s, 1080 * s), (990 * s, 1080 * s)], fill=255),
        blur=30,
    )
    rngpath = np.clip((np.sin(np.linspace(0, 46, H)[:, None]) + 1) * 0.25 + 0.3, 0, 1)
    img = paste(img, path_mask * 0.35, (0.5, 0.47, 0.38), 0.5, "screen")

    # wooden jetty, left of the figure
    def jetty(d, s):
        top, bottom = 800, 1080
        pts = [(610, 800), (690, 800), (780, 1080), (560, 1080)]
        d.polygon([(x * s, y * s) for x, y in pts], fill=255)
        d.polygon([(560 * s, 800 * s), (740 * s, 800 * s), (820 * s, 1080 * s), (480 * s, 1080 * s)], fill=255)
        # planks
        for i in range(9):
            t = i / 8
            y = lerp(800, 1080, t ** 1.25)
            x0 = lerp(570, 490, t); x1 = lerp(730, 810, t)
            d.line([(x0 * s, y * s), (x1 * s, y * s)], fill=0, width=max(1, int(2 * s)))
        # posts
        for px in (600, 760):
            d.line([(px * s, 800 * s), ((px - 8) * s, 1080 * s)], fill=255, width=8 * s)
    img = paste(img, mask_from_draw(jetty, blur=1.2) * 0.45, (0.002, 0.003, 0.003), 0.9)

    # dead trees left and right foreground
    def trees(d, s):
        rng = random.Random(42)
        for i, (x, hh, lean) in enumerate([(115, 420, 0.16), (230, 300, -0.22), (1720, 380, -0.12), (1835, 300, 0.2)]):
            tree(d, x, 900 + rng.uniform(-20, 30), hh, 13, seed=100 + i, color=255, ss=s, lean=lean)
    img = dark_shape(img, trees, (0.008, 0.011, 0.011), 0.97, blur=0.5)

    # lonely figure at the end of the jetty
    fig = mask_from_draw(lambda d, s: silhouette_figure(d, 690, 858, 156, 255, ss=s, coat=True, hat=False), blur=0.6)
    img = paste(img, fig, (0.004, 0.006, 0.007), 0.98)
    # a single small lantern
    img = add_glow(img, 735, 835, 20, (1.0, 0.6, 0.25), 0.5)
    lm = mask_from_draw(lambda d, s: d.rectangle([(729 * s, 830 * s), (740 * s, 844 * s)], fill=255), blur=0.6)
    img = paste(img, lm, (1.0, 0.72, 0.35), 0.95, "screen")

    # foreground reeds
    rng2 = random.Random(7)
    img = dark_shape(img, lambda d, s: reeds(d, rng2, 1010, 0, 1920, 160, 255, ss=s, height=150), (0.006, 0.009, 0.009), 0.85, blur=0.6)

    # drifting cinders
    rng3 = np.random.default_rng(31)
    for _ in range(75):
        x = rng3.integers(0, W); y = rng3.integers(0, H)
        r = rng3.integers(1, 3)
        a = rng3.uniform(0.06, 0.3)
        m = radial_mask(W, H, x, y, r * 3, 0.2) * a
        img = screen(img, m[:, :, None] * np.array([0.7, 0.62, 0.45], np.float32))

    img = fog(img, (0.5, 0.51, 0.47), 0.25, seed=13, horizon=0.82, thickness=0.12, stretch=4.5)
    save(finish(img, seed=1, vig=0.78, grain_amt=0.032, bloom_amt=0.42, threshold=0.62), "title.jpg", 90)


# --------------------------------------------------------------------------
# 2. THE DROWNED WARD — hospital corridor
# --------------------------------------------------------------------------


def corridor_geometry():
    vx, vy = 960, 500
    return vx, vy


def art_ward(night=False):
    print("ward", "night" if night else "dusk")
    vx, vy = corridor_geometry()
    if not night:
        img = gradient(W, H, [
            (0.0, (0.08, 0.10, 0.095)),
            (0.32, (0.19, 0.21, 0.19)),
            (0.52, (0.25, 0.26, 0.23)),
            (0.62, (0.13, 0.15, 0.145)),
            (1.0, (0.05, 0.065, 0.062)),
        ])
    else:
        img = gradient(W, H, [
            (0.0, (0.018, 0.026, 0.03)),
            (0.3, (0.045, 0.052, 0.05)),
            (0.5, (0.07, 0.062, 0.05)),
            (0.65, (0.02, 0.028, 0.03)),
            (1.0, (0.006, 0.01, 0.012)),
        ])

    # ceiling, walls, floor masks
    def ceil(d, s):
        d.polygon([(0, 0), (W * s, 0), ((vx + 70) * s, (vy - 175) * s), ((vx - 70) * s, (vy - 175) * s)], fill=255)

    def floor(d, s):
        d.polygon([(0, H * s), (W * s, H * s), ((vx + 95) * s, (vy + 155) * s), ((vx - 95) * s, (vy + 155) * s)], fill=255)

    def leftwall(d, s):
        d.polygon([(0, 0), ((vx - 70) * s, (vy - 175) * s), ((vx - 95) * s, (vy + 155) * s), (0, H * s)], fill=255)

    def rightwall(d, s):
        d.polygon([(W * s, 0), ((vx + 70) * s, (vy - 175) * s), ((vx + 95) * s, (vy + 155) * s), (W * s, H * s)], fill=255)

    m_ceil = mask_from_draw(ceil, blur=1)
    m_floor = mask_from_draw(floor, blur=1)
    m_lw = mask_from_draw(leftwall, blur=1)
    m_rw = mask_from_draw(rightwall, blur=1)

    wall_col = (0.20, 0.215, 0.19) if not night else (0.055, 0.062, 0.058)
    img = paste(img, m_ceil, (0.10, 0.12, 0.115) if not night else (0.02, 0.027, 0.028), 0.9)
    img = paste(img, m_lw, wall_col, 0.85)
    img = paste(img, m_rw, (0.17, 0.18, 0.16) if not night else (0.045, 0.05, 0.047), 0.9)
    img = paste(img, m_floor, (0.085, 0.095, 0.09) if not night else (0.015, 0.023, 0.025), 0.95)

    # wall tile band
    yy = np.linspace(0, 1, H)[:, None]

    def tile_lines(d, s):
        # horizontal seam lines convergence
        for t in [0.08, 0.2, 0.32, 0.44]:
            y0 = lerp(H, vy + 155, t)
            d.line([(0, y0 * s), (W * s, y0 * s)], fill=255, width=max(1, int(1.2 * s)))
        # vertical tile lines on side walls
        for side in (-1, 1):
            x_near = 0 if side < 0 else W
            for u in [0.14, 0.30, 0.47, 0.62, 0.76, 0.87]:
                x_far = vx + side * 95
                xa = lerp(x_near, x_far, u)
                ya_t = lerp(0, vy - 175, u)
                ya_b = lerp(H, vy + 155, u)
                d.line([(xa * s, ya_t * s), (xa * s, ya_b * s)], fill=255, width=max(1, int(0.8 * s)))

    seam = mask_from_draw(tile_lines, blur=0.6)
    img = paste(img, seam * 0.35, (0.05, 0.062, 0.06) if not night else (0.01, 0.015, 0.016), 0.8)

    # doors along the corridor, both sides
    def door_quad(side, u0, u1, height, top_frac=0.18):
        near = 0 if side < 0 else W
        far = vx + side * 95
        top_near, bot_near = 0, H
        top_far, bot_far = vy - 175, vy + 155
        def pt(u, frac):
            x = lerp(near, far, u)
            top = lerp(top_near, top_far, u)
            bot = lerp(bot_near, bot_far, u)
            return x, lerp(top, bot, frac)
        return [pt(u0, top_frac), pt(u1, top_frac), pt(u1, 0.92), pt(u0, 0.92)]

    door_color = (0.075, 0.085, 0.08) if not night else (0.012, 0.018, 0.019)
    for side in (-1, 1):
        for u0, u1 in [(0.16, 0.28), (0.42, 0.51), (0.64, 0.71), (0.80, 0.85)]:
            quad = door_quad(side, u0, u1, 0)
            m = mask_from_draw(lambda d, s, q=quad: d.polygon([(x * s, y * s) for x, y in q], fill=255), blur=0.7)
            img = paste(img, m, door_color, 0.92)
            # door frame highlight
            m2 = mask_from_draw(lambda d, s, q=quad: d.line([(q[0][0] * s, q[0][1] * s), (q[1][0] * s, q[1][1] * s)], fill=255, width=2 * s), blur=0.5)
            img = paste(img, m2 * 0.4, (0.35, 0.35, 0.30) if not night else (0.2, 0.12, 0.08), 0.5, "screen")

    # ceiling lights
    light_positions = [(0.28, 0.07), (0.5, 0.45), (0.68, 0.7)]
    for i, (u, frac) in enumerate(light_positions):
        x = lerp(W / 2, vx, u)
        top = lerp(0, vy - 175, u)
        y = top + (vy + 155 - top) * frac * 0.18 + 18
        on = (i == 1) if not night else (i == 2)
        if not on:
            # dead fixture
            ww = lerp(300, 110, u);
            dd = lerp(60, 26, u)
            m = mask_from_draw(lambda d, s, x=x, y=y, ww=ww, dd=dd: d.rectangle([(x - ww / 2) * s, (y - dd / 2) * s, (x + ww / 2) * s, (y + dd / 2) * s], fill=255), blur=1.2)
            img = paste(img, m, (0.035, 0.04, 0.04), 0.9)
            continue
        ww = lerp(300, 110, u)
        dd = lerp(60, 26, u)
        col = (1.0, 0.83, 0.55) if not night else (1.0, 0.3, 0.18)
        m = mask_from_draw(lambda d, s, x=x, y=y, ww=ww, dd=dd: d.rectangle([(x - ww / 2) * s, (y - dd / 2) * s, (x + ww / 2) * s, (y + dd / 2) * s], fill=255), blur=2)
        img = paste(img, m, col, 0.95, "screen")
        img = add_glow(img, x, y + dd, 210 if not night else 270, col, 0.75 if not night else 0.55, ratio=1.8)

    # light shafts
    if not night:
        shaft = mask_from_draw(
            lambda d, s: d.polygon([(930 * s, 380 * s), (1010 * s, 380 * s), (1180 * s, 1080 * s), (820 * s, 1080 * s)], fill=255),
            blur=70,
        )
        img = screen(img, shaft[:, :, None] * np.array([0.20, 0.18, 0.12], np.float32) * 0.5)
    else:
        shaft = mask_from_draw(
            lambda d, s: d.polygon([(1040 * s, 250 * s), (1080 * s, 250 * s), (1260 * s, 1080 * s), (1010 * s, 1080 * s)], fill=255),
            blur=90,
        )
        img = screen(img, shaft[:, :, None] * np.array([0.28, 0.06, 0.03], np.float32) * 0.6)

    # far double doors
    def far_doors(d, s):
        d.rectangle([(905 * s, 465 * s), (1015 * s, 655 * s)], fill=255)
        d.line([(960 * s, 465 * s), (960 * s, 655 * s)], fill=0, width=3 * s)

    img = dark_shape(img, far_doors, (0.035, 0.04, 0.04) if not night else (0.004, 0.007, 0.008), 0.95, blur=0.8)
    img = add_glow(img, 960, 520, 42, (0.5, 0.75, 0.55) if not night else (1.0, 0.22, 0.12), 0.35)
    m = mask_from_draw(lambda d, s: d.rectangle([(948 * s, 500 * s), (972 * s, 526 * s)], fill=255), blur=2)
    img = paste(img, m, (0.6, 0.85, 0.65) if not night else (0.9, 0.2, 0.1), 0.8, "screen")

    # gurney silhouette left, wheelchair right
    def gurney(d, s):
        d.rectangle([(150 * s, 720 * s), (520 * s, 780 * s)], fill=255)
        d.line([(175 * s, 780 * s), (165 * s, 930 * s)], fill=255, width=7 * s)
        d.line([(495 * s, 780 * s), (505 * s, 930 * s)], fill=255, width=7 * s)
        d.ellipse([(148 * s, 900 * s), (185 * s, 937 * s)], fill=255)
        d.ellipse([(485 * s, 900 * s), (522 * s, 937 * s)], fill=255)
        # rumpled sheet
        d.polygon([(220 * s, 720 * s), (300 * s, 690 * s), (360 * s, 700 * s), (430 * s, 680 * s), (450 * s, 725 * s)], fill=255)

    def wheelchair(d, s):
        d.ellipse([(1390 * s, 780 * s), (1525 * s, 915 * s)], outline=255, width=9 * s)
        d.ellipse([(1430 * s, 820 * s), (1485 * s, 875 * s)], outline=255, width=5 * s)
        d.line([(1410 * s, 800 * s), (1390 * s, 700 * s)], fill=255, width=8 * s)
        d.line([(1490 * s, 800 * s), (1510 * s, 700 * s)], fill=255, width=8 * s)
        d.rectangle([(1400 * s, 710 * s), (1500 * s, 760 * s)], fill=255)
        d.line([(1405 * s, 750 * s), (1370 * s, 810 * s)], fill=255, width=5 * s)
        d.line([(1495 * s, 750 * s), (1530 * s, 810 * s)], fill=255, width=5 * s)
        d.line([(1380 * s, 700 * s), (1370 * s, 670 * s)], fill=255, width=4 * s)

    img = dark_shape(img, gurney, (0.012, 0.016, 0.016), 0.95, blur=0.8)
    img = dark_shape(img, wheelchair, (0.01, 0.013, 0.014), 0.95, blur=0.6)

    # water on floor
    if night:
        wy = 860
        water = np.zeros_like(img)
        wm = mask_from_draw(lambda d, s: d.rectangle([(0, wy * s), (W * s, H * s)], fill=255), blur=2)
        # perspective ripple bands
        ripple = (np.sin(np.linspace(0, 70, W)[None, :] + np.linspace(0, 8, H)[:, None]) * 0.5 + 0.5)
        water = water + np.array([0.02, 0.035, 0.042], np.float32) + ripple[:, :, None] * 0.012
        img = img * (1 - wm[:, :, None] * 0.95) + water * wm[:, :, None] * 0.95
        # reflection of red light
        ref = mask_from_draw(lambda d, s: d.polygon([(1030 * s, 870 * s), (1080 * s, 870 * s), (1210 * s, 1080 * s), (900 * s, 1080 * s)], fill=255), blur=35)
        img = screen(img, ref[:, :, None] * np.array([0.25, 0.04, 0.02], np.float32) * 0.9)
        # figure at the end of the hall
        def surgeon(d, s):
            hh = 420
            x = 960; y = 780
            draw = d
            # long apron body
            draw.polygon([((x - 55) * s, (y - hh * 0.78) * s), ((x - 95) * s, y * s), ((x + 95) * s, y * s), ((x + 55) * s, (y - hh * 0.78) * s)], fill=255)
            # narrow head
            draw.ellipse([((x - 30) * s, (y - hh * 0.97) * s), ((x + 30) * s, (y - hh * 0.8) * s)], fill=255)
            # long arms
            draw.line([((x - 52) * s, (y - hh * 0.68) * s), ((x - 120) * s, (y - hh * 0.28) * s)], fill=255, width=15 * s)
            draw.line([((x + 52) * s, (y - hh * 0.68) * s), ((x + 115) * s, (y - hh * 0.3) * s)], fill=255, width=15 * s)
            # hanging instrument
            draw.line([((x + 115) * s, (y - hh * 0.3) * s), ((x + 135) * s, (y - 12) * s)], fill=255, width=4 * s)
            draw.ellipse([((x + 125) * s, (y - 22) * s), ((x + 150) * s, (y - 2) * s)], fill=255)
        img = dark_shape(img, surgeon, (0.002, 0.004, 0.005), 0.98, blur=1.2)
        img = add_glow(img, 960, 560, 55, (1.0, 0.2, 0.1), 0.4)
        # handprints on wall
        def prints(d, s):
            rng = random.Random(5)
            for i in range(7):
                x = rng.choice([120, 260, 350, 1580, 1710, 1820]); y = rng.uniform(430, 700)
                d.ellipse([((x - 9) * s), ((y - 12) * s), ((x + 9) * s), ((y + 14) * s)], fill=255)
                for k in range(4):
                    d.line([((x - 8 + k * 5) * s, (y - 18) * s), ((x - 10 + k * 5) * s, (y - 30) * s)], fill=255, width=2 * s)
        img = dark_shape(img, prints, (0.16, 0.02, 0.015), 0.5, blur=1.1)

    # decayed ceiling / peeled paint
    def peel(d, s):
        rng = random.Random(77)
        for _ in range(26):
            x = rng.uniform(20, 1900); y = rng.uniform(0, 300)
            ww = rng.uniform(20, 90); hh = rng.uniform(10, 40)
            d.ellipse([(x * s), (y * s), ((x + ww) * s), ((y + hh) * s)], fill=255)
    img = paste(img, mask_from_draw(peel, blur=4) * 0.2, (0.03, 0.035, 0.032), 0.5)

    img = fog(img, (0.5, 0.52, 0.47) if not night else (0.22, 0.12, 0.09), 0.35 if not night else 0.42,
              seed=21, horizon=0.6, thickness=0.3, stretch=3.5)
    save(finish(img, seed=2 if not night else 22, vig=0.66, grain_amt=0.036, bloom_amt=0.55, threshold=0.58),
         "ward-night.jpg" if night else "ward-dusk.jpg", 89)


# --------------------------------------------------------------------------
# 3. THE HOLLOW CHOIR — church nave
# --------------------------------------------------------------------------


def arch_path(cx, base_y, width, height, peak, s):
    """Points for a simple gothic arch, window base at base_y."""
    hip = height - peak
    return [
        ((cx - width / 2) * s, base_y * s),
        ((cx - width / 2) * s, (base_y - hip) * s),
        (cx * s, (base_y - height) * s),
        ((cx + width / 2) * s, (base_y - hip) * s),
        ((cx + width / 2) * s, base_y * s),
    ]


def bezier(p0, p1, p2, p3, steps=24):
    pts = []
    for i in range(steps + 1):
        t = i / steps
        u = 1 - t
        x = u**3 * p0[0] + 3 * u**2 * t * p1[0] + 3 * u * t**2 * p2[0] + t**3 * p3[0]
        y = u**3 * p0[1] + 3 * u**2 * t * p1[1] + 3 * u * t**2 * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    return pts


def pointed_arch(cx, base, half, spring, apex, steps=22):
    """Outline of a gothic pointed arch, closed at the base."""
    left = bezier((cx - half, spring), (cx - half * 0.92, spring - (spring - apex) * 0.55),
                  (cx - half * 0.42, apex + (spring - apex) * 0.08), (cx, apex), steps)
    right = bezier((cx, apex), (cx + half * 0.42, apex + (spring - apex) * 0.08),
                   (cx + half * 0.92, spring - (spring - apex) * 0.55), (cx + half, spring), steps)
    pts = [(cx - half, base)] + left + right + [(cx + half, base)]
    return pts


def art_choir(night=False):
    print("choir", "night" if night else "dusk")
    vx = 960
    if not night:
        img = gradient(W, H, [
            (0.0, (0.025, 0.020, 0.017)),
            (0.25, (0.10, 0.075, 0.055)),
            (0.52, (0.17, 0.125, 0.085)),
            (0.7, (0.075, 0.055, 0.04)),
            (1.0, (0.012, 0.010, 0.009)),
        ])
        stone = (0.13, 0.105, 0.08)
        stone_light = (0.28, 0.22, 0.15)
        candle = (1.0, 0.68, 0.32)
    else:
        img = gradient(W, H, [
            (0.0, (0.008, 0.008, 0.012)),
            (0.25, (0.022, 0.018, 0.024)),
            (0.52, (0.035, 0.024, 0.026)),
            (0.7, (0.014, 0.010, 0.012)),
            (1.0, (0.003, 0.003, 0.005)),
        ])
        stone = (0.035, 0.028, 0.03)
        stone_light = (0.11, 0.075, 0.06)
        candle = (1.0, 0.35, 0.18)

    # masonry texture
    grime = fbm(303 if not night else 304, W, H, base=300, octaves=5)
    img = img * (0.86 + grime[:, :, None] * 0.24)

    # ---- floor and aisle -------------------------------------------------
    floor_mask = mask_from_draw(lambda d, s: d.polygon([(0, 760 * s), (W * s, 745 * s), (W * s, H * s), (0, H * s)], fill=255), blur=2)
    img = paste_gradient(img, floor_mask, (0.075, 0.058, 0.042) if not night else (0.012, 0.010, 0.012), (0.012, 0.010, 0.009), 0.96)
    aisle = mask_from_draw(lambda d, s: d.polygon([(835 * s, 765 * s), (1085 * s, 765 * s), (1450 * s, H * s), (470 * s, H * s)], fill=255), blur=2)
    img = paste(img, aisle, (0.11, 0.028, 0.028) if not night else (0.045, 0.009, 0.012), 0.6)

    # floor tiles
    def floor_lines(d, s):
        for i in range(7):
            t = i / 6
            y = lerp(780, H, t**1.7)
            d.line([(0, y * s), (W * s, y * s)], fill=255, width=max(1, int(1.2 * s)))
        for i in range(9):
            t = i / 8
            x_near = lerp(-300, W + 300, t)
            d.line([(W / 2 * s, 765 * s), (x_near * s, H * s)], fill=255, width=max(1, int(1.1 * s)))
    img = paste(img, mask_from_draw(floor_lines, blur=0.7) * 0.22, (0.01, 0.008, 0.007), 0.5)

    # ---- back wall -------------------------------------------------------
    back = mask_from_draw(lambda d, s: d.rectangle([(0, 0), (W * s, 770 * s)], fill=255))
    img = paste(img, back, stone, 0.55)

    # ---- ribbed vault ----------------------------------------------------
    def vault(d, s):
        d.polygon([(0, 0), (W * s, 0), (1150 * s, 250 * s), (770 * s, 250 * s)], fill=255)
        d.line([(0, 0), (950 * s, 740 * s)], fill=255, width=9 * s)
        d.line([(W * s, 0), (970 * s, 740 * s)], fill=255, width=9 * s)
        d.line([(360 * s, 0), (930 * s, 740 * s)], fill=255, width=5 * s)
        d.line([(1560 * s, 0), (990 * s, 740 * s)], fill=255, width=5 * s)
        d.line([(960 * s, 0), (960 * s, 240 * s)], fill=255, width=4 * s)
    img = paste(img, mask_from_draw(vault, blur=1.2) * 0.45, (0.02, 0.015, 0.012), 0.8)

    # ---- side colonnade --------------------------------------------------
    for side in (-1, 1):
        for i, (cx, ww) in enumerate([(170, 46), (410, 38), (640, 30)]):
            x = vx + side * cx
            if x < 0 or x > W:
                continue
            top = 270 + i * 40
            m = mask_from_draw(lambda d, s, x=x, ww=ww, top=top: d.rectangle([((x - ww / 2) * s, top * s), ((x + ww / 2) * s, 805 * s)], fill=255), blur=1.2)
            img = paste(img, m, stone, 0.85)
            edge = mask_from_draw(lambda d, s, x=x, ww=ww, top=top: d.line([((x - ww / 2) * s, top * s), ((x - ww / 2) * s, 805 * s)], fill=255, width=2 * s), blur=0.8)
            img = paste(img, edge * 0.35, stone_light, 0.5, "screen")
            # capital
            cap = mask_from_draw(lambda d, s, x=x, ww=ww, top=top: d.rectangle([((x - ww) * s, (top - 20) * s), ((x + ww) * s, top * s)], fill=255), blur=1)
            img = paste(img, cap, (0.16, 0.13, 0.1), 0.8)
            # pointed niche above
            apts = pointed_arch(x, top - 18, ww * 1.7, top - 130, top - 260, 14)
            nm = mask_from_draw(lambda d, s, apts=apts: d.polygon([(px * s, py * s) for px, py in apts], fill=255), blur=1.4)
            img = paste(img, nm, (0.012, 0.011, 0.012), 0.85)
            outline = mask_from_draw(lambda d, s, apts=apts: d.line([(px * s, py * s) for px, py in apts] + [(apts[0][0] * s, apts[0][1] * s)], fill=255, width=5 * s), blur=1)
            img = paste(img, outline * 0.5, stone_light, 0.55, "screen")

    # ---- big stained glass window ---------------------------------------
    base, half, spring, apex = 650, 185, 400, 250
    win_pts = pointed_arch(vx, base, half, spring, apex)
    win_mask = mask_from_draw(lambda d, s: d.polygon([(x * s, y * s) for x, y in win_pts], fill=255), blur=1.2)
    # outer stone arch
    outer = pointed_arch(vx, base, half + 42, spring + 20, apex - 44)
    outer_mask = mask_from_draw(lambda d, s: d.polygon([(x * s, y * s) for x, y in outer], fill=255), blur=1.5)
    img = paste(img, np.clip(outer_mask - win_mask, 0, 1), stone_light if not night else (0.09, 0.065, 0.055), 0.9)

    # glass colour field
    yy, xx = np.mgrid[0:H, 0:W]
    col_bands = np.digitize(xx, [vx - 145, vx - 95, vx - 45, vx + 5, vx + 55, vx + 105, vx + 155])
    row_bands = np.digitize(yy, [270, 330, 390, 450, 510, 570, 625])
    palette = [
        (0.06, 0.13, 0.30), (0.32, 0.07, 0.09), (0.60, 0.32, 0.09), (0.08, 0.24, 0.20),
        (0.26, 0.10, 0.32), (0.45, 0.22, 0.08), (0.05, 0.18, 0.32),
    ]
    if night:
        palette = [(c[0] * 0.9 + 0.1, c[1] * 0.15, c[2] * 0.12) for c in palette]
    glass = np.zeros_like(img)
    for i in range(len(palette)):
        m = ((col_bands % len(palette)) == i)
        base_c = np.array(palette[i], np.float32) * (0.7 + 0.5 * grime[:, :, None])
        glass = np.where(m[:, :, None], base_c, glass)
    # rose window over the upper field
    rose_cx, rose_cy, rose_r = vx, 355, 58
    dist = np.sqrt((xx - rose_cx) ** 2 + (yy - rose_cy) ** 2)
    ang = np.arctan2(yy - rose_cy, xx - rose_cx)
    rose_colors = [(0.52, 0.13, 0.1), (0.72, 0.45, 0.12), (0.12, 0.25, 0.36), (0.3, 0.18, 0.38)] if not night else [(0.55, 0.06, 0.05), (0.3, 0.03, 0.02), (0.09, 0.03, 0.03)]
    rose_idx = ((ang + math.pi) / (2 * math.pi) * len(rose_colors)).astype(int) % len(rose_colors)
    rose_rgb = np.array(rose_colors, np.float32)[rose_idx]
    glass = np.where((dist < rose_r + 6)[:, :, None], rose_rgb * 1.1, glass)
    # glass pane lines
    lines = np.zeros((H, W), np.float32)
    for xb in [vx - 145, vx - 95, vx - 45, vx + 5, vx + 55, vx + 105, vx + 155]:
        lines += np.exp(-((xx - xb) ** 2) / (2 * 2.0**2))
    for yb in [270, 330, 390, 450, 510, 570, 625]:
        lines += np.exp(-((yy - yb) ** 2) / (2 * 2.0**2))
    glass = glass * (1 - np.clip(lines, 0, 1)[:, :, None] * 0.55)
    # lead came and tracery
    tracery = mask_from_draw(lambda d, s: (
        d.line([(vx * s, 265 * s), (vx * s, 640 * s)], fill=255, width=7 * s),
        d.arc([((vx - 120) * s), (245 * s), ((vx + 120) * s), (465 * s)], 200, 340, fill=255, width=7 * s),
        d.arc([((vx - 58) * s), (297 * s), ((vx + 58) * s), (413 * s)], 0, 360, fill=255, width=5 * s),
    ), blur=0.8)
    glass = paste(glass, tracery, (0.005, 0.004, 0.004), 0.85)
    # glass brightness and bloom
    glass = glass * (1.25 if not night else 0.9)
    img = img * (1 - win_mask[:, :, None] * 0.96) + glass * win_mask[:, :, None] * 0.96
    img = add_glow(img, vx, 430, 430 if not night else 360, (1.0, 0.62, 0.3) if not night else (1.0, 0.16, 0.08), 0.42 if not night else 0.32, ratio=0.95)
    # stone border around window
    border = np.clip(mask_from_draw(lambda d, s: d.line([(x * s, y * s) for x, y in win_pts] + [(win_pts[0][0] * s, win_pts[0][1] * s)], fill=255, width=8 * s), blur=1.0) - 0, 0, 1)
    img = paste(img, border * 0.45, stone_light, 0.6, "screen")

    # light shaft
    shaft = mask_from_draw(lambda d, s: d.polygon([((vx - 150) * s, 360 * s), ((vx + 150) * s, 360 * s), ((vx + 520) * s, H * s), ((vx - 560) * s, H * s)], fill=255), blur=90)
    shaft_col = np.array([0.22, 0.16, 0.09], np.float32) if not night else np.array([0.16, 0.02, 0.015], np.float32)
    img = screen(img, shaft[:, :, None] * shaft_col * 0.9)

    # ---- organ pipes -----------------------------------------------------
    def organ(d, s):
        rng = random.Random(9)
        for i in range(12):
            x = 52 + i * 27
            hh = rng.uniform(140, 330)
            d.rectangle([x * s, (760 - hh) * s, (x + 16) * s, 760 * s], fill=255)
            d.ellipse([x * s, (760 - hh - 8) * s, (x + 16) * s, (760 - hh + 10) * s], fill=255)
        d.rectangle([30 * s, 738 * s, 410 * s, 805 * s], fill=255)
        d.line([(40 * s, 742 * s), (400 * s, 742 * s)], fill=0, width=2 * s)
    img = dark_shape(img, organ, (0.015, 0.012, 0.011) if not night else (0.004, 0.004, 0.005), 0.94, blur=1.1)
    # pipe highlights
    def organ_hl(d, s):
        rng = random.Random(10)
        for i in range(12):
            x = 50 + i * 27
            hh = rng.uniform(120, 300)
            d.line([(x * s, (760 - hh) * s), (x * s, 760 * s)], fill=255, width=2 * s)
    img = screen(img, mask_from_draw(organ_hl, blur=0.5)[:, :, None] * np.array([0.18, 0.14, 0.1], np.float32))

    # ---- altar -----------------------------------------------------------
    altar = mask_from_draw(lambda d, s: (
        d.rectangle([(720 * s), (640 * s), (1200 * s), (665 * s)], fill=255),
        d.rectangle([(740 * s), (665 * s), (1180 * s), (780 * s)], fill=255),
    ), blur=1.2)
    img = paste(img, altar, (0.09, 0.07, 0.055) if not night else (0.015, 0.012, 0.012), 0.85)
    img = paste(img, mask_from_draw(lambda d, s: d.rectangle([(755 * s, 648 * s), (1165 * s, 670 * s)], fill=255), blur=1) * 0.6,
                (0.35, 0.22, 0.12) if not night else (0.3, 0.06, 0.04), 0.5)
    # candles
    rng = random.Random(21)
    for i in range(9):
        x = 640 + i * 80
        y = 640
        hh = rng.uniform(22, 48)
        m = mask_from_draw(lambda d, s, x=x, y=y, hh=hh: d.rectangle([(x - 3) * s, (y - hh) * s, (x + 3) * s, y * s], fill=255), blur=0.4)
        img = paste(img, m, (0.62, 0.58, 0.48), 0.8)
        lit = (not night) or i in (2, 7)
        if lit:
            img = add_glow(img, x, y - hh, 42, candle, 0.45)
            fm = mask_from_draw(lambda d, s, x=x, y=y - hh: d.ellipse([(x - 5) * s, (y - 16) * s, (x + 5) * s, (y + 3) * s], fill=255), blur=2)
            img = paste(img, fm, (1.0, 0.78, 0.4) if not night else (1.0, 0.45, 0.25), 0.9, "screen")

    # ---- pews ------------------------------------------------------------
    def pews(d, s):
        rows = 8
        for i in range(rows):
            t = i / (rows - 1)
            y = lerp(790, 1040, t**1.7)
            half = lerp(330, 790, t**1.5)
            cx = W / 2
            d.polygon([((cx - half) * s, y * s), ((cx - half + 18) * s, (y + 16) * s),
                       ((cx + half - 18) * s, (y + 16) * s), ((cx + half) * s, y * s)], fill=255)
            d.rectangle([(cx - half) * s, (y + 8) * s, (cx + half) * s, (y + 26) * s], fill=255)
            back_y = y - lerp(22, 68, t)
            d.rectangle([(cx - half + 25) * s, back_y * s, (cx + half - 25) * s, (y - 2) * s], fill=255)
            d.rectangle([(cx - half + 42) * s, (y + 20) * s, (cx - half + 54) * s, (y + 58) * s], fill=255)
            d.rectangle([(cx + half - 54) * s, (y + 20) * s, (cx + half - 42) * s, (y + 58) * s], fill=255)
            if night and i < 5:
                for k in range(6):
                    hx = cx - half * 0.7 + k * half * 0.28 + rng.uniform(-12, 12)
                    silhouette_figure(d, hx, y + 10, lerp(42, 78, t), 255, ss=s, child=True)
    pew_mask = mask_from_draw(pews, blur=1.2)
    img = paste(img, pew_mask, (0.055, 0.043, 0.036) if not night else (0.006, 0.006, 0.008), 0.97)
    # subtle wood rim light
    rim = mask_from_draw(lambda d, s: [d.line([(420 * s, 792 * s), (1500 * s, 792 * s)], fill=255, width=2 * s),
                                        d.line([(390 * s, 855 * s), (1530 * s, 855 * s)], fill=255, width=2 * s),
                                        d.line([(340 * s, 930 * s), (1580 * s, 930 * s)], fill=255, width=2 * s)], blur=1.0)
    img = screen(img, rim[:, :, None] * np.array([0.18, 0.11, 0.06], np.float32) * 0.45)

    # ---- night figures ---------------------------------------------------
    if night:
        # choirmaster
        def choirmaster(d, s):
            x, y = vx, 780
            hh = 360
            d.polygon([((x - 44) * s, (y - hh * 0.82) * s), ((x - 105) * s, y * s),
                       ((x + 105) * s, y * s), ((x + 44) * s, (y - hh * 0.82) * s)], fill=255)
            d.ellipse([((x - 26) * s, (y - hh) * s), ((x + 26) * s, (y - hh * 0.8) * s)], fill=255)
            d.line([((x - 40) * s, (y - hh * 0.7) * s), ((x - 155) * s, (y - hh * 0.42) * s)], fill=255, width=14 * s)
            d.line([((x + 40) * s, (y - hh * 0.7) * s), ((x + 145) * s, (y - hh * 0.52) * s)], fill=255, width=14 * s)
            # tuning fork
            d.line([((x + 145) * s, (y - hh * 0.52) * s), ((x + 185) * s, (y - hh * 0.8) * s)], fill=255, width=5 * s)
            d.line([((x + 185) * s, (y - hh * 0.8) * s), ((x + 215) * s, (y - hh * 0.65) * s)], fill=255, width=5 * s)
            d.line([((x + 185) * s, (y - hh * 0.8) * s), ((x + 215) * s, (y - hh * 0.95) * s)], fill=255, width=5 * s)
            # rope through the figure
            d.line([((x - 18) * s, 0), ((x - 20) * s, (y - hh * 0.92) * s)], fill=255, width=4 * s)
        img = dark_shape(img, choirmaster, (0.0, 0.0, 0.001), 0.98, blur=0.8)
        img = add_glow(img, 1120, 400, 25, (1.0, 0.2, 0.1), 0.4)
        # choir gallery silhouettes in the upper arcades
        def gallery(d, s):
            rng = random.Random(33)
            for side in (-1, 1):
                for i in range(6):
                    x = vx + side * (260 + i * 42)
                    silhouette_figure(d, x, 560 + rng.uniform(-6, 6), 70, 255, ss=s, child=True)
        img = dark_shape(img, gallery, (0.002, 0.002, 0.003), 0.7, blur=1.2)

    # ---- dust motes ------------------------------------------------------
    rng = np.random.default_rng(4 if not night else 44)
    for _ in range(65 if not night else 45):
        x = rng.integers(250, 1700); y = rng.integers(150, 830)
        r = rng.uniform(0.6, 2.0)
        m = radial_mask(W, H, x, y, r * 4, 0.3) * rng.uniform(0.05, 0.22)
        img = screen(img, m[:, :, None] * np.array([0.9, 0.75, 0.5], np.float32))

    img = fog(img, (0.34, 0.27, 0.19) if not night else (0.1, 0.035, 0.035), 0.32 if not night else 0.36,
              seed=31, horizon=0.72, thickness=0.32, stretch=4)
    save(finish(img, seed=3 if not night else 33, vig=0.7, grain_amt=0.034, bloom_amt=0.5, threshold=0.55),
         "choir-night.jpg" if night else "choir-dusk.jpg", 89)


# --------------------------------------------------------------------------
# 4. THE RUST ORCHARD — field of crooked trees
# --------------------------------------------------------------------------


def art_orchard(night=False):
    print("orchard", "night" if night else "dusk")
    if not night:
        img = gradient(W, H, [
            (0, (0.10, 0.115, 0.13)),
            (0.25, (0.22, 0.19, 0.17)),
            (0.46, (0.55, 0.30, 0.16)),
            (0.53, (0.72, 0.42, 0.20)),
            (0.58, (0.28, 0.16, 0.10)),
            (1, (0.035, 0.03, 0.025)),
        ])
    else:
        img = gradient(W, H, [
            (0, (0.015, 0.02, 0.03)),
            (0.3, (0.04, 0.055, 0.07)),
            (0.52, (0.09, 0.11, 0.12)),
            (0.6, (0.03, 0.035, 0.04)),
            (1, (0.008, 0.012, 0.014)),
        ])
    # sun / moon
    if not night:
        img = add_glow(img, 1290, 560, 330, (1.0, 0.55, 0.22), 0.55, ratio=1.6)
        m = radial_mask(W, H, 1290, 552, 54, 0.65)
        img = paste(img, m, (1.0, 0.75, 0.42), 0.9, "screen")
    else:
        img = moon(img, 1400, 260, 95, (210, 215, 220), 0.85)

    img = fog(img, (0.55, 0.38, 0.27) if not night else (0.20, 0.24, 0.27), 0.4, seed=41, horizon=0.56, thickness=0.16, stretch=3)

    # distant tree line
    def treeline(d, s):
        rng = random.Random(12)
        for x in range(-20, 1950, 26):
            hh = rng.uniform(25, 80)
            d.polygon([(x * s, (590) * s), ((x + 16) * s, (590 - hh) * s), ((x + 34) * s, 590 * s)], fill=255)
        d.rectangle([0, 560 * s, W * s, 640 * s], fill=255)
    img = paste(img, mask_from_draw(treeline, blur=1.5), (0.055, 0.04, 0.035) if not night else (0.012, 0.016, 0.018), 0.85)

    # farmhouse silhouette right
    def farmhouse(d, s):
        d.rectangle([(1450 * s, 480 * s), (1810 * s, 640 * s)], fill=255)
        d.polygon([(1420 * s, 485 * s), (1630 * s, 370 * s), (1840 * s, 485 * s)], fill=255)
        d.rectangle([(1660 * s, 300 * s), (1700 * s, 380 * s)], fill=255)
        # porch
        d.rectangle([(1460 * s, 570 * s), (1800 * s, 650 * s)], fill=255)
        d.line([(1480 * s, 570 * s), (1480 * s, 650 * s)], fill=0, width=4 * s)
    img = dark_shape(img, farmhouse, (0.02, 0.015, 0.013) if not night else (0.004, 0.006, 0.008), 0.95, blur=0.7)
    # one lit window
    img = add_glow(img, 1730, 550, 38, (1.0, 0.58, 0.22), 0.5)
    wm = mask_from_draw(lambda d, s: d.rectangle([(1715 * s, 535 * s), (1745 * s, 562 * s)], fill=255), blur=1)
    img = paste(img, wm, (0.95, 0.66, 0.3), 0.9, "screen")

    # ground
    ground = mask_from_draw(lambda d, s: d.polygon([(0, 630 * s), (W * s, 620 * s), (W * s, H * s), (0, H * s)], fill=255), blur=2)
    img = paste_gradient(img, ground, (0.10, 0.075, 0.055) if not night else (0.02, 0.025, 0.027), (0.02, 0.018, 0.014), 0.95)

    # perspective rows of trees
    def trees(d, s):
        rng = random.Random(24)
        rows = 5
        for r in range(rows):
            t = r / (rows - 1)
            y = lerp(650, 1030, t**2)
            scale = lerp(0.25, 1.0, t**2)
            for k in range(5):
                spread = lerp(240, 1000, t)
                x = W / 2 + (k - 2) * spread / 2 + rng.uniform(-30, 30)
                if r == rows - 1 and k in (0, 4):
                    continue
                hh = rng.uniform(180, 320) * scale
                tree(d, x, y, hh, max(4, 13 * scale), seed=200 + r * 10 + k, color=255, ss=s,
                     lean=rng.uniform(-0.18, 0.18))
    img = dark_shape(img, trees, (0.012, 0.011, 0.01) if not night else (0.002, 0.004, 0.005), 0.97, blur=0.7)

    # scarecrow
    sx, sy = 960, 980

    def scarecrow(d, s):
        # pole
        d.rectangle([(sx - 7) * s, (sy - 430) * s, (sx + 7) * s, sy * s], fill=255)
        # crossbar
        d.rectangle([(sx - 155) * s, (sy - 330) * s, (sx + 155) * s, (sy - 310) * s], fill=255)
        # tattered coat
        d.polygon([((sx - 70) * s, (sy - 330) * s), ((sx - 130) * s, (sy - 110) * s),
                   ((sx - 90) * s, (sy - 90) * s), ((sx - 110) * s, (sy - 40) * s),
                   ((sx - 30) * s, (sy - 75) * s), ((sx) * s, (sy - 30) * s),
                   ((sx + 40) * s, (sy - 80) * s), ((sx + 115) * s, (sy - 35) * s),
                   ((sx + 95) * s, (sy - 100) * s), ((sx + 135) * s, (sy - 120) * s),
                   ((sx + 70) * s, (sy - 330) * s)], fill=255)
        # sleeves
        d.line([((sx - 145) * s, (sy - 320) * s), ((sx - 205) * s, (sy - 190) * s)], fill=255, width=22 * s)
        d.line([((sx + 145) * s, (sy - 320) * s), ((sx + 200) * s, (sy - 200) * s)], fill=255, width=22 * s)
        d.line([((sx - 205) * s, (sy - 190) * s), ((sx - 210) * s, (sy - 240) * s)], fill=255, width=4 * s)
        d.line([((sx + 200) * s, (sy - 200) * s), ((sx + 215) * s, (sy - 255) * s)], fill=255, width=4 * s)
        # burlap head
        d.ellipse([((sx - 44) * s, (sy - 425) * s), ((sx + 44) * s, (sy - 340) * s)], fill=255)
        # hat
        d.ellipse([((sx - 80) * s, (sy - 418) * s), ((sx + 80) * s, (sy - 398) * s)], fill=255)
        d.polygon([((sx - 48) * s, (sy - 412) * s), ((sx - 38) * s, (sy - 490) * s),
                   ((sx + 35) * s, (sy - 500) * s), ((sx + 50) * s, (sy - 410) * s)], fill=255)

    img = dark_shape(img, scarecrow, (0.005, 0.005, 0.004) if not night else (0.0, 0.001, 0.001), 0.98, blur=0.7)
    # rope / noose in hand
    def rope(d, s):
        d.arc([((sx - 250) * s, (sy - 260) * s), ((sx - 190) * s, (sy - 200) * s)], 20, 330, fill=255, width=3 * s)
    img = dark_shape(img, rope, (0.01, 0.009, 0.008), 0.9, blur=0.5)

    if night:
        # glowing eyes + red lantern
        for ex in (-16, 16):
            img = add_glow(img, sx + ex, sy - 390, 16, (1.0, 0.28, 0.12), 0.9)
            m = mask_from_draw(lambda d, s, ex=ex: d.ellipse([((sx + ex - 3) * s), ((sy - 393) * s), ((sx + ex + 3) * s), ((sy - 387) * s)], fill=255), blur=0.8)
            img = paste(img, m, (1.0, 0.55, 0.25), 0.95, "screen")
        img = add_glow(img, 300, 800, 80, (1.0, 0.35, 0.12), 0.7)
        lm = mask_from_draw(lambda d, s: d.rectangle([(285 * s, 790 * s), (315 * s, 830 * s)], fill=255), blur=1)
        img = paste(img, lm, (1.0, 0.6, 0.25), 0.9, "screen")

    # grass / weeds foreground
    rng = random.Random(8)
    img = dark_shape(img, lambda d, s: reeds(d, rng, 1060, 0, 1920, 260, 255, ss=s, height=180), (0.008, 0.008, 0.007), 0.9, blur=0.7)

    # crows
    def crows(d, s):
        rng2 = random.Random(14)
        birds(d, rng2, 14 if not night else 7, 300, 1750, 200, 480, 255, ss=s, scale=1.2)
    img = dark_shape(img, crows, (0.008, 0.008, 0.008), 0.9, blur=0.5)

    img = fog(img, (0.55, 0.40, 0.30) if not night else (0.22, 0.28, 0.31), 0.36, seed=44, horizon=0.78, thickness=0.22, stretch=4)
    save(finish(img, seed=4 if not night else 44, vig=0.7, grain_amt=0.033, bloom_amt=0.55, threshold=0.52),
         "orchard-night.jpg" if night else "orchard-dusk.jpg", 89)


# --------------------------------------------------------------------------
# 5. THE BLACK TIDE — reservoir, drowned chapel, rowboat
# --------------------------------------------------------------------------


def art_tide(night=False, dawn=False):
    mode = "dawn" if dawn else ("night" if night else "dusk")
    print("tide", mode)
    if dawn:
        img = gradient(W, H, [
            (0, (0.06, 0.09, 0.13)),
            (0.28, (0.30, 0.28, 0.30)),
            (0.46, (0.75, 0.52, 0.36)),
            (0.54, (0.95, 0.72, 0.45)),
            (0.60, (0.35, 0.28, 0.22)),
            (1, (0.05, 0.06, 0.07)),
        ])
    elif not night:
        img = gradient(W, H, [
            (0, (0.055, 0.075, 0.085)),
            (0.3, (0.19, 0.21, 0.21)),
            (0.5, (0.42, 0.40, 0.35)),
            (0.56, (0.55, 0.50, 0.42)),
            (0.6, (0.22, 0.23, 0.22)),
            (1, (0.03, 0.045, 0.05)),
        ])
    else:
        img = gradient(W, H, [
            (0, (0.005, 0.01, 0.016)),
            (0.28, (0.02, 0.035, 0.05)),
            (0.48, (0.05, 0.06, 0.07)),
            (0.56, (0.10, 0.10, 0.10)),
            (0.62, (0.015, 0.025, 0.032)),
            (1, (0.002, 0.005, 0.008)),
        ])
        img = moon(img, 1280, 300, 120, (215, 213, 198), 0.85)

    if dawn:
        img = add_glow(img, 1240, 545, 300, (1.0, 0.7, 0.4), 0.6, ratio=1.6)
        m = radial_mask(W, H, 1240, 548, 42, 0.7)
        img = paste(img, m, (1.0, 0.9, 0.7), 0.95, "screen")

    img = fog(img, (0.55, 0.56, 0.55) if not night else (0.16, 0.22, 0.26), 0.5 if not night else 0.35,
              seed=51, horizon=0.54, thickness=0.12, stretch=3.5)

    # distant hills
    def hills(d, s):
        d.polygon([(0, 560 * s), (200, 480 * s), (420, 520 * s), (640, 460 * s), (900, 510 * s),
                   (1120, 470 * s), (1400, 505 * s), (1700, 455 * s), (1920, 500 * s), (1920, 620 * s), (0, 620 * s)], fill=255)
    img = paste(img, mask_from_draw(hills, blur=3) * 0.7, (0.08, 0.09, 0.09) if not night else (0.01, 0.015, 0.02), 0.8)

    # drowned chapel
    def chapel(d, s):
        cx, base = 960, 650
        d.polygon([((cx - 120) * s, base * s), ((cx - 120) * s, 540 * s), ((cx - 80) * s, 510 * s),
                   ((cx - 40) * s, 540 * s), ((cx + 40) * s, 540 * s), ((cx + 80) * s, 505 * s),
                   ((cx + 120) * s, 540 * s), ((cx + 120) * s, base * s)], fill=255)
        # tower
        d.polygon([((cx - 35) * s, 550 * s), ((cx - 35) * s, 300 * s), ((cx) * s, 250 * s),
                   ((cx + 35) * s, 300 * s), ((cx + 35) * s, 550 * s)], fill=255)
        # broken spire
        d.polygon([((cx - 35) * s, 300 * s), ((cx - 12) * s, 225 * s), ((cx + 10) * s, 275 * s),
                   ((cx + 35) * s, 300 * s)], fill=255)
        # windows
        d.ellipse([((cx - 10) * s, 380 * s), ((cx + 10) * s, 420 * s)], fill=255)
        # lean-to
        d.polygon([((cx + 120) * s, 640 * s), ((cx + 260) * s, 610 * s), ((cx + 220) * s, 560 * s),
                   ((cx + 120) * s, 590 * s)], fill=255)
    img = dark_shape(img, chapel, (0.02, 0.022, 0.022) if not night else (0.002, 0.004, 0.005), 0.95, blur=0.8)
    # belfry glimmer
    if not dawn:
        img = add_glow(img, 960, 385, 40, (1.0, 0.5, 0.18) if night else (1.0, 0.65, 0.3), 0.65)
    wm = mask_from_draw(lambda d, s: d.polygon([(952 * s, 382 * s), (968 * s, 382 * s), (968 * s, 420 * s), (952 * s, 420 * s)], fill=255), blur=1)
    img = paste(img, wm, (1.0, 0.65, 0.28) if night else (0.85, 0.75, 0.5), 0.9, "screen")

    # water
    wm = mask_from_draw(lambda d, s: d.polygon([(0, 635 * s), (W * s, 625 * s), (W * s, H * s), (0, H * s)], fill=255), blur=2)
    yy, xx = np.mgrid[0:H, 0:W]
    water = np.zeros_like(img)
    if dawn:
        water += np.array([0.13, 0.15, 0.16], np.float32)
    elif night:
        water += np.array([0.015, 0.028, 0.036], np.float32)
    else:
        water += np.array([0.10, 0.12, 0.12], np.float32)
    # horizontal ripples
    ripple = np.sin(yy * 0.35 + np.sin(xx * 0.004) * 2.5) * 0.5 + 0.5
    water += ripple[:, :, None] * (0.012 if not night else 0.008)
    img = img * (1 - wm[:, :, None]) + water * wm[:, :, None]

    # light path on water
    if dawn or not night:
        col = (1.0, 0.65, 0.35) if dawn else (0.75, 0.7, 0.55)
        ref = mask_from_draw(lambda d, s: d.polygon([(1190 * s, 640 * s), (1290 * s, 640 * s), (1520 * s, 1080 * s), (900 * s, 1080 * s)], fill=255), blur=38)
        img = screen(img, ref[:, :, None] * np.array(col, np.float32) * 0.45)
    elif night:
        ref = mask_from_draw(lambda d, s: d.polygon([(1220 * s, 640 * s), (1340 * s, 640 * s), (1600 * s, 1080 * s), (950 * s, 1080 * s)], fill=255), blur=40)
        img = screen(img, ref[:, :, None] * np.array([0.35, 0.37, 0.33], np.float32) * 0.5)

    # dead posts
    def posts(d, s):
        rng = random.Random(28)
        for i in range(7):
            x = rng.uniform(120, 1800)
            y = rng.uniform(700, 900)
            hh = rng.uniform(50, 150)
            d.line([(x * s, y * s), ((x + rng.uniform(-8, 8)) * s, (y - hh) * s)], fill=255, width=7 * s)
    img = dark_shape(img, posts, (0.012, 0.012, 0.011), 0.9, blur=0.7)

    # rowboat with figure, foreground left
    def boat(d, s):
        # hull
        d.polygon([(280 * s, 930 * s), (800 * s, 900 * s), (860 * s, 960 * s), (330 * s, 990 * s)], fill=255)
        d.line([(280 * s, 930 * s), (860 * s, 960 * s)], fill=255, width=6 * s)
        # inner bench
        d.rectangle([(470 * s, 915 * s), (760 * s, 945 * s)], fill=255)
        # oars
        d.line([(380 * s, 950 * s), (150 * s, 1050 * s)], fill=255, width=5 * s)
        d.line([(820 * s, 945 * s), (1040 * s, 1030 * s)], fill=255, width=5 * s)
        silhouette_figure(d, 560, 905, 190, 255, ss=s, coat=True)
    img = dark_shape(img, boat, (0.008, 0.009, 0.009) if not night else (0.0, 0.002, 0.003), 0.97, blur=0.7)

    if night:
        # something vast moving under the surface
        def beneath(d, s):
            d.arc([(-300 * s), (860 * s), (900 * s), (1350 * s)], 190, 350, fill=255, width=20 * s)
            d.arc([(1100 * s), (900 * s), (2400 * s), (1400 * s)], 190, 355, fill=255, width=26 * s)
        img = paste(img, mask_from_draw(beneath, blur=18) * 0.35, (0.0, 0.008, 0.012), 0.6)
        # distant red light beneath tower
        img = add_glow(img, 960, 650, 130, (0.8, 0.1, 0.05), 0.35)

    # birds
    rng = random.Random(17)
    img = dark_shape(img, lambda d, s: birds(d, rng, 10, 700, 1500, 180, 420, 255, ss=s, scale=1.1), (0.01, 0.01, 0.01), 0.7, blur=0.6)

    # foreground reeds
    rng = random.Random(18)
    img = dark_shape(img, lambda d, s: reeds(d, rng, 1080, 0, 400, 80, 255, ss=s, height=260), (0.005, 0.007, 0.007), 0.9, blur=0.8)

    img = fog(img, (0.55, 0.56, 0.54) if not night else (0.14, 0.19, 0.22), 0.32, seed=55, horizon=0.8, thickness=0.16, stretch=4.5)
    save(finish(img, seed=5 if not night else (55 if not dawn else 66), vig=0.7, grain_amt=0.032,
                bloom_amt=0.5, threshold=0.55),
         "tide-dawn.jpg" if dawn else ("tide-night.jpg" if night else "tide-dusk.jpg"), 89)


# --------------------------------------------------------------------------
# 6. THE BELL — belfry interior
# --------------------------------------------------------------------------


def art_bell():
    print("bell")
    cx = 940
    img = gradient(W, H, [
        (0.0, (0.006, 0.006, 0.007)),
        (0.25, (0.028, 0.022, 0.017)),
        (0.55, (0.075, 0.055, 0.035)),
        (0.75, (0.045, 0.032, 0.022)),
        (1.0, (0.006, 0.006, 0.007)),
    ])
    # stone masonry
    grime = fbm(404, W, H, base=280, octaves=5)
    img = img * (0.8 + grime[:, :, None] * 0.4)
    # ---- louvered window, right -----------------------------------------
    wx, wy, ww, wh = 1450, 210, 280, 360
    img = add_glow(img, wx, wy + 120, 430, (1.0, 0.66, 0.34), 0.55, ratio=1.0)
    winmask = mask_from_draw(lambda d, s: d.rectangle([(wx * s, wy * s), ((wx + ww) * s, (wy + wh) * s)], fill=255), blur=1.2)
    win = gradient(W, H, [(0.0, (0.55, 0.34, 0.16)), (1.0, (0.18, 0.10, 0.05))])
    img = img * (1 - winmask[:, :, None]) + win * winmask[:, :, None]
    # louvers
    def louvers(d, s):
        for i in range(9):
            y = wy + 18 + i * 38
            d.rectangle([(wx + 8) * s, y * s, ((wx + ww - 8) * s), ((y + 12) * s)], fill=255)
        d.rectangle([(wx * s, wy * s), ((wx + 14) * s, (wy + wh) * s)], fill=255)
        d.rectangle([((wx + ww - 14) * s, wy * s), ((wx + ww) * s, (wy + wh) * s)], fill=255)
    img = paste(img, mask_from_draw(louvers, blur=1.0) * 0.7, (0.035, 0.025, 0.018), 0.9)
    # light shafts
    rays = mask_from_draw(lambda d, s: d.polygon([((wx + 30) * s, wy * s), ((wx + ww - 30) * s, wy * s),
                                                   ((cx + 450) * s, H * s), ((cx - 200) * s, H * s)], fill=255), blur=70)
    img = screen(img, rays[:, :, None] * np.array([0.3, 0.2, 0.09], np.float32) * 0.9)

    # ---- wooden yoke and beams ------------------------------------------
    def frame(d, s):
        d.polygon([(360 * s, 0), (1500 * s, 0), (1560 * s, 150 * s), (330 * s, 170 * s)], fill=255)
        d.rectangle([(430 * s, 140 * s), (1450 * s, 205 * s)], fill=255)
        d.polygon([(300 * s, 0), (390 * s, 0), (280 * s, 1080 * s), (160 * s, 1080 * s)], fill=255)
        d.polygon([(1600 * s, 0), (1690 * s, 0), (1770 * s, 1080 * s), (1650 * s, 1080 * s)], fill=255)
        d.rectangle([(520 * s, 170 * s), (560 * s, 270 * s)], fill=255)
        d.rectangle([(1320 * s, 170 * s), (1360 * s, 270 * s)], fill=255)
    img = paste(img, mask_from_draw(frame, blur=1.6), (0.035, 0.026, 0.018), 0.96)
    # wood grain / edge light
    grain_lines = mask_from_draw(lambda d, s: [d.line([(440 * s, (150 + i * 9) * s), (1440 * s, (150 + i * 9) * s)], fill=255, width=1 * s) for i in range(5)], blur=0.6)
    img = paste(img, grain_lines * 0.3, (0.14, 0.10, 0.06), 0.6)
    img = screen(img, mask_from_draw(lambda d, s: d.line([(440 * s, 205 * s), (1440 * s, 195 * s)], fill=255, width=3 * s), blur=1)[:, :, None] * np.array([0.18, 0.12, 0.07], np.float32))

    # ---- bell ------------------------------------------------------------
    top, lip_y = 248, 812
    def halfwidth(y):
        if y < 300:
            return 118 + (y - top) * 0.55
        if y < 400:
            return 146 + (y - 300) * 0.45
        if y < 560:
            return 191 + (y - 400) * 0.34
        if y < 700:
            return 245 + (y - 560) * 0.52
        return 318 + (y - 700) * 0.55

    ys = np.linspace(top, lip_y, 90)
    left = [(cx - halfwidth(y), y) for y in ys]
    right = [(cx + halfwidth(y), y) for y in reversed(ys)]
    def bellmask(d, s):
        d.polygon([(x * s, y * s) for x, y in left + right], fill=255)
        d.ellipse([((cx - 132) * s), ((top - 46) * s), ((cx + 132) * s), ((top + 42) * s)], fill=255)
        d.ellipse([((cx - 355) * s), ((lip_y - 30) * s), ((cx + 355) * s), ((lip_y + 62) * s)], fill=255)
        d.ellipse([((cx - 318) * s), ((lip_y - 8) * s), ((cx + 318) * s), ((lip_y + 36) * s)], fill=0)
    bm = mask_from_draw(bellmask, blur=0.8, ss=3)

    # bronze gradient + patina
    yy = np.linspace(0, 1, H)[:, None, None]
    bronze = np.array([0.06, 0.04, 0.022], np.float32) * (1 - yy) + np.array([0.26, 0.18, 0.09], np.float32) * yy
    bronze = bronze * (0.78 + grime[:, :, None] * 0.55)
    img = img * (1 - bm[:, :, None]) + bronze * bm[:, :, None]

    # rim and shoulder highlights
    def inside_edge(d, s):
        d.line([(x * s, y * s) for x, y in left[8:]], fill=255, width=8 * s)
        d.line([(x * s, y * s) for x, y in right[8:]], fill=255, width=5 * s)
    edge = mask_from_draw(inside_edge, blur=6) * bm
    img = screen(img, edge[:, :, None] * np.array([0.45, 0.32, 0.16], np.float32) * 0.55)
    # central specular
    spec = mask_from_draw(lambda d, s: d.polygon([((cx - 190) * s, 360 * s), ((cx - 110) * s, 365 * s), ((cx - 150) * s, 760 * s), ((cx - 250) * s, 755 * s)], fill=255), blur=42) * bm
    img = screen(img, spec[:, :, None] * np.array([0.38, 0.28, 0.15], np.float32) * 0.35)
    # lip rim
    lip_hi = mask_from_draw(lambda d, s: d.arc([((cx - 350) * s), ((lip_y - 20) * s), ((cx + 350) * s), ((lip_y + 55) * s)], 200, 340, fill=255, width=7 * s), blur=2) * bm
    img = screen(img, lip_hi[:, :, None] * np.array([0.6, 0.44, 0.22], np.float32) * 0.7)
    # engraved bands
    def bands(d, s):
        for y, w in [(470, 3), (485, 1.4), (650, 3), (665, 1.4)]:
            hw = halfwidth(y) - 8
            d.arc([((cx - hw) * s), ((y - 18) * s), ((cx + hw) * s), ((y + 30) * s)], 0, 180, fill=255, width=max(1, int(w * s)))
        # inscription ticks
        for i in range(23):
            a = -0.8 + i * 0.07
            x = cx + math.sin(a) * (halfwidth(700) - 28)
            y = 700 + math.cos(a) * 20
            d.line([(x * s, y * s), ((x + 2) * s, (y + 10) * s)], fill=255, width=2 * s)
    img = paste(img, mask_from_draw(bands, blur=0.7) * 0.7, (0.02, 0.012, 0.006), 0.9)
    # dents / patina stains
    def stains(d, s):
        rng = random.Random(5)
        for _ in range(28):
            x = cx + rng.uniform(-300, 300)
            y = rng.uniform(330, 800)
            rr = rng.uniform(2, 16)
            d.ellipse([((x - rr) * s), ((y - rr * 0.6) * s), ((x + rr) * s), ((y + rr * 0.6) * s)], fill=255)
    img = paste(img, mask_from_draw(stains, blur=3) * bm * 0.18, (0.02, 0.05, 0.045), 0.4)

    # ---- the crack -------------------------------------------------------
    crack_pts = [(cx + 188, 800), (cx + 170, 740), (cx + 196, 690), (cx + 166, 620),
                 (cx + 184, 560), (cx + 156, 500), (cx + 172, 438), (cx + 150, 380), (cx + 165, 330), (cx + 152, 285)]
    crack = mask_from_draw(lambda d, s: d.line([(x * s, y * s) for x, y in crack_pts], fill=255, width=3 * s, joint="curve"), blur=1.2)
    img = screen(img, crack[:, :, None] * np.array([0.9, 0.35, 0.12], np.float32) * 0.65)
    img = add_glow(img, cx + 170, 520, 55, (0.7, 0.2, 0.08), 0.22, ratio=0.35)

    # clapper and inner shadow
    inner = mask_from_draw(lambda d, s: d.ellipse([((cx - 300) * s), ((lip_y - 4) * s), ((cx + 300) * s), ((lip_y + 28) * s)], fill=255), blur=8)
    img = paste(img, inner, (0.005, 0.004, 0.003), 0.95)
    def clapper(d, s):
        d.line([((cx) * s, (lip_y + 10) * s), ((cx) * s, 940 * s)], fill=255, width=13 * s)
        d.ellipse([((cx - 46) * s), (920 * s), ((cx + 46) * s), (1000 * s)], fill=255)
        d.ellipse([((cx - 22) * s), (945 * s), ((cx + 22) * s), (990 * s)], fill=0)
    img = dark_shape(img, clapper, (0.008, 0.007, 0.006), 0.95, blur=1.2)

    # yoke straps and chain
    def chains(d, s):
        d.line([((cx - 120) * s, 200 * s), ((cx - 90) * s, 285 * s)], fill=255, width=10 * s)
        d.line([((cx + 120) * s, 200 * s), ((cx + 90) * s, 285 * s)], fill=255, width=10 * s)
        for i in range(6):
            y = 300 + i * 11
            d.ellipse([((cx - 26) * s), (y * s), ((cx + 26) * s), ((y + 7) * s)], outline=255, width=3 * s)
    img = paste(img, mask_from_draw(chains, blur=1.2) * 0.5, (0.02, 0.016, 0.011), 0.8)

    # ---- rope and handbell foreground -----------------------------------
    def rope(d, s):
        rng = random.Random(77)
        x = 580
        for i in range(10):
            d.line([((x + i * 2) * s, (205 + i * 2) * s), ((x + i * 4) * s, 1080 * s)], fill=255, width=max(1, int(2.5 * s)))
        d.line([(x * s, 600 * s), ((x + 80) * s, 720 * s)], fill=255, width=3 * s)
    img = dark_shape(img, rope, (0.02, 0.016, 0.011), 0.8, blur=1.6)
    def handbell(d, s):
        x, y = 1560, 470
        d.line([(x * s, 0), ((x - 10) * s, (y - 55) * s)], fill=255, width=4 * s)
        d.ellipse([((x - 22) * s), ((y - 62) * s), ((x + 12) * s), ((y - 36) * s)], fill=255)
        d.polygon([((x - 28) * s, (y - 42) * s), ((x + 18) * s, (y - 42) * s),
                   ((x + 46) * s, (y + 82) * s), ((x - 52) * s, (y + 82) * s)], fill=255)
        d.ellipse([((x - 58) * s), (y + 70 * s), ((x + 52) * s), (y + 102 * s)], fill=255)
        d.ellipse([((x - 46) * s), (y + 78 * s), ((x + 40) * s), (y + 95 * s)], fill=0)
        d.line([((x - 6) * s, (y + 92) * s), ((x - 6) * s, (y + 124) * s)], fill=255, width=5 * s)
    img = dark_shape(img, handbell, (0.004, 0.004, 0.004), 0.92, blur=1.2)

    # floor and puddle
    floor = mask_from_draw(lambda d, s: d.polygon([(0, 930 * s), (W * s, 910 * s), (W * s, H * s), (0, H * s)], fill=255), blur=3)
    img = paste_gradient(img, floor, (0.035, 0.026, 0.018), (0.006, 0.006, 0.007), 0.85)
    wet = mask_from_draw(lambda d, s: d.ellipse([(330 * s, 950 * s), (1300 * s, 1080 * s)], fill=255), blur=22)
    img = screen(img, wet[:, :, None] * np.array([0.12, 0.1, 0.07], np.float32) * 0.35)
    # warm rim on floor from window
    floor_glow = mask_from_draw(lambda d, s: d.polygon([(1180 * s, 930 * s), (1740 * s, 920 * s), (1900 * s, 1080 * s), (980 * s, 1080 * s)], fill=255), blur=45)
    img = screen(img, floor_glow[:, :, None] * np.array([0.18, 0.12, 0.06], np.float32) * 0.55)

    # dust
    rng = np.random.default_rng(78)
    for _ in range(130):
        x = rng.integers(200, 1800); y = rng.integers(120, 980)
        m = radial_mask(W, H, x, y, rng.uniform(1.2, 4.5), 0.2) * rng.uniform(0.08, 0.4)
        img = screen(img, m[:, :, None] * np.array([0.9, 0.76, 0.5], np.float32))
    img = fog(img, (0.3, 0.23, 0.14), 0.26, seed=71, horizon=0.72, thickness=0.4, stretch=3)
    img = add_glow(img, cx, 600, 500, (0.7, 0.45, 0.2), 0.16, ratio=0.9)
    save(finish(img, seed=6, vig=0.78, grain_amt=0.034, bloom_amt=0.6, threshold=0.5), "bell.jpg", 90)


# --------------------------------------------------------------------------
# 7. ENDING BACKDROP — the morning after (reuse tide, warmer)
# --------------------------------------------------------------------------


def art_ending_dark():
    print("ending dark")
    img = gradient(W, H, [
        (0, (0.004, 0.007, 0.01)),
        (0.35, (0.012, 0.018, 0.025)),
        (0.55, (0.03, 0.035, 0.04)),
        (1, (0.001, 0.002, 0.004)),
    ])
    # underwater lamp glow
    img = add_glow(img, 960, 760, 420, (0.35, 0.28, 0.18), 0.5)
    img = add_glow(img, 960, 700, 90, (1.0, 0.55, 0.22), 0.5)
    # sinking bell
    def bell(d, s):
        pts = [(760, 380), (770, 470), (700, 650), (610, 830), (560, 900),
               (1240, 900), (1190, 830), (1100, 650), (1030, 470), (1040, 380)]
        d.polygon([(x * s, y * s) for x, y in pts], fill=255)
        d.ellipse([(540 * s), (850 * s), (1260 * s), (950 * s)], fill=255)
        d.ellipse([(560 * s), (870 * s), (1240 * s), (930 * s)], fill=0)
    img = paste(img, mask_from_draw(bell, blur=6) * 0.55, (0.06, 0.05, 0.035), 0.6)
    # rays through water
    for x in (500, 960, 1420):
        ray = mask_from_draw(lambda d, s, x=x: d.polygon([((x - 80) * s, 0), ((x + 80) * s, 0), ((x + 250) * s, 1080 * s), ((x - 150) * s, 1080 * s)], fill=255), blur=50)
        img = screen(img, ray[:, :, None] * np.array([0.10, 0.13, 0.15], np.float32) * 0.4)
    # silt
    img = fog(img, (0.10, 0.13, 0.14), 0.45, seed=81, horizon=0.8, thickness=0.3, stretch=4)
    save(finish(img, seed=7, vig=0.8, grain_amt=0.035, bloom_amt=0.4, threshold=0.55), "ending-dark.jpg", 89)


def art_ending_quiet():
    print("ending quiet")
    # a white room, overexposed, one chair
    img = gradient(W, H, [
        (0, (0.55, 0.56, 0.54)),
        (0.5, (0.72, 0.71, 0.67)),
        (1, (0.38, 0.39, 0.38)),
    ])
    # window light
    img = add_glow(img, 960, 300, 600, (1.0, 0.98, 0.9), 0.6, ratio=1.4)
    def chair(d, s):
        x, y = 960, 820
        d.rectangle([(x - 70) * s, (y - 160) * s, (x + 70) * s, (y - 130) * s], fill=255)
        d.rectangle([(x - 90) * s, (y - 360) * s, (x - 60) * s, (y - 140) * s], fill=255)
        d.rectangle([(x + 60) * s, (y - 360) * s, (x + 90) * s, (y - 140) * s], fill=255)
        d.rectangle([(x - 95) * s, (y - 380) * s, (x + 95) * s, (y - 330) * s], fill=255)
        for dx in (-70, 70):
            d.rectangle([((x + dx - 8) * s, (y - 150) * s), ((x + dx + 8) * s, y * s)], fill=255)
    img = paste(img, mask_from_draw(chair, blur=18), (0.15, 0.15, 0.14), 0.3)
    # floating figures
    def figs(d, s):
        rng = random.Random(2)
        for i in range(7):
            x = 250 + i * 230
            silhouette_figure(d, x, 540 + rng.uniform(-30, 30), 260, 255, ss=s)
    img = paste(img, mask_from_draw(figs, blur=26), (0.1, 0.1, 0.1), 0.18)
    img = fog(img, (1.0, 1.0, 0.95), 0.5, seed=91, horizon=0.5, thickness=0.6, stretch=4)
    save(finish(img, seed=8, vig=0.5, grain_amt=0.04, bloom_amt=0.7, threshold=0.6), "ending-quiet.jpg", 88)


def art_ending_dawn():
    print("ending dawn")
    art_tide(night=False, dawn=True)




# --------------------------------------------------------------------------
# 8. NEW STORIES — Bellwether Point and Relay 9
# --------------------------------------------------------------------------


def art_salt_cover():
    print("salt cover")
    img = gradient(W, H, [
        (0.0, (0.015, 0.035, 0.042)),
        (0.28, (0.045, 0.075, 0.08)),
        (0.48, (0.22, 0.28, 0.28)),
        (0.55, (0.35, 0.37, 0.34)),
        (0.58, (0.09, 0.16, 0.17)),
        (0.76, (0.02, 0.05, 0.06)),
        (1.0, (0.006, 0.014, 0.018)),
    ])
    # storm clouds
    n = fbm(501, W, H, base=300, octaves=6, stretch_x=2.2)
    cloud = np.clip((n - 0.4) * 2, 0, 1) * 0.8
    img = paste(img, cloud * np.clip(1.2 - np.linspace(0, 1, H)[:, None] * 1.4, 0, 1), (0.03, 0.055, 0.06), 0.75)
    img = fog(img, (0.38, 0.42, 0.41), 0.55, seed=502, horizon=0.56, thickness=0.14, stretch=3.8)

    # sea
    sea = mask_from_draw(lambda d, s: d.polygon([(0, 590 * s), (W * s, 580 * s), (W * s, H * s), (0, H * s)], fill=255), blur=2)
    sea_col = gradient(W, H, [(0.0, (0.05, 0.10, 0.11)), (0.55, (0.035, 0.075, 0.085)), (1.0, (0.005, 0.015, 0.02))])
    img = img * (1 - sea[:, :, None]) + sea_col * sea[:, :, None]
    # waves
    rng = np.random.default_rng(503)
    for i in range(55):
        y = rng.uniform(600, 1070)
        x0 = rng.uniform(-100, W)
        length = rng.uniform(40, 260)
        a = rng.uniform(0.02, 0.12)
        m = mask_from_draw(lambda d, s, x0=x0, y=y, length=length: d.arc([(x0 - length / 2) * s, (y - length * 0.06) * s, (x0 + length / 2) * s, (y + length * 0.12) * s], 200, 340, fill=255, width=2 * s), blur=2)
        img = screen(img, m[:, :, None] * np.array([0.35, 0.45, 0.45], np.float32) * a * 3)

    # drowned road
    road = mask_from_draw(lambda d, s: d.polygon([(340 * s, 1080 * s), (580 * s, 1080 * s), (770 * s, 620 * s), (710 * s, 620 * s)], fill=255), blur=15)
    img = screen(img, road[:, :, None] * np.array([0.16, 0.2, 0.2], np.float32) * 0.5)

    # cliff and lighthouse
    cliff = mask_from_draw(lambda d, s: d.polygon([(1080 * s, 1080 * s), (1110 * s, 740 * s), (1260 * s, 640 * s),
                                                    (1550 * s, 610 * s), (1920 * s, 700 * s), (1920 * s, 1080 * s)], fill=255), blur=2)
    img = paste(img, cliff, (0.015, 0.025, 0.026), 0.96)

    def lighthouse(d, s):
        cx = 1440
        d.polygon([(cx - 78, 710), (cx - 42, 300), (cx + 42, 300), (cx + 78, 710)], fill=255)
        d.rectangle([(cx - 58, 280), (cx + 58, 350)], fill=255)
        d.polygon([(cx - 72, 292), (cx, 210), (cx + 72, 292)], fill=255)
        d.rectangle([(cx - 82, 340), (cx + 82, 360)], fill=255)
        # gallery
        for i in range(7):
            d.line([(cx - 90 + i * 30, 340), (cx - 90 + i * 30, 300)], fill=255, width=3)
        d.rectangle([(cx - 90, 337), (cx + 90, 343)], fill=255)
        # windows
        d.rectangle([(cx - 20, 390), (cx + 20, 450)], fill=0)
        d.rectangle([(cx - 18, 500), (cx + 18, 560)], fill=0)
    m = mask_from_draw(lighthouse, blur=1.2)
    img = img * (1 - m[:, :, None]) + np.array([0.015, 0.022, 0.024], np.float32) * m[:, :, None]
    # lamp room
    img = add_glow(img, 1440, 320, 120, (1.0, 0.72, 0.35), 0.6, ratio=0.8)
    lm = mask_from_draw(lambda d, s: d.rectangle([(1408 * s, 292 * s), (1472 * s, 340 * s)], fill=255), blur=2)
    img = paste(img, lm, (1.0, 0.78, 0.42), 0.9, "screen")
    # light beam
    beam = mask_from_draw(lambda d, s: d.polygon([(1380 * s, 315 * s), (1500 * s, 315 * s), (900 * s, 1080 * s), (500 * s, 1080 * s)], fill=255), blur=60)
    img = screen(img, beam[:, :, None] * np.array([0.3, 0.24, 0.12], np.float32) * 0.6)

    # foreground woman in the water
    def woman(d, s):
        x, y = 560, 960
        silhouette_figure(d, x, y, 260, 255, ss=s, coat=True)
        # hair
        d.ellipse([((x - 34) * s), ((y - 300) * s), ((x + 34) * s), ((y - 220) * s)], fill=255)
        for i in range(9):
            d.line([((x - 30 + i * 7) * s, (y - 280) * s), ((x - 45 + i * 9) * s, (y - 130) * s)], fill=255, width=3 * s)
    img = dark_shape(img, woman, (0.004, 0.008, 0.009), 0.98, blur=1.2)
    # distant waves / rain
    line = mask_from_draw(lambda d, s: [d.line([((i * 47) % 1920 * s, 0), ((i * 47 - 180) % 2000 * s, 1080 * s)], fill=255, width=1 * s) for i in range(70)], blur=0.4)
    img = screen(img, line[:, :, None] * np.array([0.25, 0.3, 0.31], np.float32) * 0.18)
    img = fog(img, (0.4, 0.45, 0.44), 0.3, seed=505, horizon=0.8, thickness=0.16, stretch=4)
    save(finish(img, seed=51, vig=0.76, grain_amt=0.034, bloom_amt=0.5, threshold=0.55), "salt-cover.jpg", 90)


def art_salt_house():
    print("salt house")
    img = gradient(W, H, [
        (0.0, (0.018, 0.018, 0.017)), (0.35, (0.10, 0.085, 0.07)),
        (0.55, (0.16, 0.13, 0.1)), (0.7, (0.05, 0.045, 0.04)), (1.0, (0.01, 0.012, 0.012)),
    ])
    # room walls and floor
    img = paste(img, mask_from_draw(lambda d, s: d.rectangle([(0, 0), (W * s, 780 * s)], fill=255)), (0.12, 0.105, 0.09), 0.7)
    floor = mask_from_draw(lambda d, s: d.polygon([(0, 760 * s), (W * s, 745 * s), (W * s, H * s), (0, H * s)], fill=255), blur=2)
    img = paste_gradient(img, floor, (0.075, 0.065, 0.055), (0.015, 0.015, 0.014), 0.9)
    # window with rain
    wx, wy, ww, wh = 1190, 250, 420, 360
    win = mask_from_draw(lambda d, s: d.rectangle([(wx * s, wy * s), ((wx + ww) * s, (wy + wh) * s)], fill=255), blur=2)
    outside = gradient(W, H, [(0.0, (0.03, 0.08, 0.09)), (1.0, (0.1, 0.14, 0.14))])
    img = img * (1 - win[:, :, None]) + outside * win[:, :, None]
    img = add_glow(img, wx + ww / 2, wy + wh / 2, 300, (0.45, 0.55, 0.55), 0.2)
    for i in range(12):
        x = wx + 20 + i * 34
        img = screen(img, mask_from_draw(lambda d, s, x=x, wy=wy, wh=wh: d.line([(x * s, wy * s), ((x - 40) * s, (wy + wh) * s)], fill=255, width=1 * s), blur=0.5)[:, :, None] * np.array([0.2, 0.28, 0.3], np.float32) * 0.35)
    frame = mask_from_draw(lambda d, s: (
        d.rectangle([(wx - 18) * s, (wy - 18) * s, (wx + ww + 18) * s, (wy + wh + 18) * s], outline=255, width=18 * s),
        d.line([((wx + ww / 2) * s, wy * s), ((wx + ww / 2) * s, (wy + wh) * s)], fill=255, width=9 * s),
        d.line([(wx * s, (wy + wh / 2) * s), ((wx + ww) * s, (wy + wh / 2) * s)], fill=255, width=9 * s),
    ), blur=1)
    img = paste(img, frame, (0.03, 0.026, 0.022), 0.95)

    # table and lamp
    table = mask_from_draw(lambda d, s: d.rectangle([(250 * s, 620 * s), (950 * s, 680 * s)], fill=255), blur=1.5)
    img = paste(img, table, (0.08, 0.06, 0.045), 0.9)
    for x in (300, 880):
        img = paste(img, mask_from_draw(lambda d, s, x=x: d.rectangle([(x * s, 680 * s), ((x + 30) * s, 900 * s)], fill=255), blur=1), (0.055, 0.042, 0.03), 0.9)
    # lamp
    lx, ly = 560, 540
    img = add_glow(img, lx, ly, 330, (1.0, 0.62, 0.28), 0.55, ratio=1.0)
    img = paste(img, mask_from_draw(lambda d, s: d.polygon([((lx - 35) * s, 620 * s), ((lx - 22) * s, 560 * s), ((lx + 22) * s, 560 * s), ((lx + 35) * s, 620 * s)], fill=255), blur=1), (0.35, 0.25, 0.14), 0.8)
    img = add_glow(img, lx + 20, ly + 30, 70, (1.0, 0.75, 0.4), 0.8)
    # salt piles and footprints
    salt = mask_from_draw(lambda d, s: [d.ellipse([((x - r) * s), ((y - r * 0.4) * s), ((x + r) * s), ((y + r * 0.4) * s)], fill=255) for x, y, r in [(180, 860, 70), (420, 930, 90), (860, 890, 60), (1500, 840, 100)]], blur=8)
    img = paste(img, salt * 0.5, (0.65, 0.66, 0.6), 0.5)
    # wet footprints
    rng = random.Random(506)
    for i in range(10):
        x = 760 + i * 55 + rng.uniform(-20, 20)
        y = 1000 - i * 28
        fm = mask_from_draw(lambda d, s, x=x, y=y: d.ellipse([((x - 18) * s), ((y - 50) * s), ((x + 18) * s), ((y + 30) * s)], fill=255), blur=6)
        img = screen(img, fm[:, :, None] * np.array([0.3, 0.38, 0.38], np.float32) * 0.25)
    # door open, woman shadow in mirror
    door = mask_from_draw(lambda d, s: d.rectangle([(70 * s, 300 * s), (250 * s, 790 * s)], fill=255), blur=1.5)
    img = paste(img, door, (0.015, 0.02, 0.022), 0.95)
    img = add_glow(img, 100, 400, 120, (0.4, 0.5, 0.5), 0.15)
    mirror = mask_from_draw(lambda d, s: d.rectangle([(960 * s, 250 * s), (1120 * s, 520 * s)], fill=255), blur=1.5)
    img = paste(img, mirror, (0.025, 0.035, 0.038), 0.9)
    def reflection(d, s):
        x, y = 1040, 430
        d.ellipse([((x - 28) * s), ((y - 120) * s), ((x + 28) * s), ((y - 66) * s)], fill=255)
        d.polygon([((x - 34) * s, (y - 70) * s), ((x - 55) * s, (y + 80) * s), ((x + 55) * s, (y + 80) * s), ((x + 34) * s, (y - 70) * s)], fill=255)
    img = paste(img, mask_from_draw(reflection, blur=9) * 0.5, (0.55, 0.6, 0.58), 0.45)
    img = fog(img, (0.5, 0.48, 0.4), 0.25, seed=507, horizon=0.65, thickness=0.3, stretch=3)
    save(finish(img, seed=52, vig=0.76, grain_amt=0.035, bloom_amt=0.48, threshold=0.58), "salt-house.jpg", 89)


def art_salt_marsh():
    print("salt marsh")
    img = gradient(W, H, [
        (0.0, (0.008, 0.022, 0.03)), (0.3, (0.03, 0.055, 0.065)),
        (0.52, (0.12, 0.17, 0.17)), (0.6, (0.06, 0.09, 0.09)), (1.0, (0.005, 0.012, 0.015)),
    ])
    img = moon(img, 430, 260, 70, (190, 200, 196), 0.7)
    img = fog(img, (0.28, 0.38, 0.4), 0.5, seed=511, horizon=0.58, thickness=0.13, stretch=3)
    # drowned road
    road = mask_from_draw(lambda d, s: d.polygon([(740 * s, 570 * s), (1020 * s, 570 * s), (1500 * s, H * s), (220 * s, H * s)], fill=255), blur=12)
    img = screen(img, road[:, :, None] * np.array([0.18, 0.22, 0.22], np.float32) * 0.55)
    # pools
    rng = np.random.default_rng(512)
    for _ in range(16):
        x = rng.uniform(0, W); y = rng.uniform(650, 1040)
        ww = rng.uniform(60, 260); hh = rng.uniform(12, 50)
        m = mask_from_draw(lambda d, s, x=x, y=y, ww=ww, hh=hh: d.ellipse([((x - ww) * s), (y * s), ((x + ww) * s), ((y + hh) * s)], fill=255), blur=14)
        img = paste(img, m * 0.6, (0.03, 0.07, 0.08), 0.7)
        img = screen(img, m[:, :, None] * np.array([0.35, 0.42, 0.42], np.float32) * 0.15)
    # posts and reeds
    def posts(d, s):
        rng = random.Random(513)
        for i in range(12):
            x = rng.uniform(80, 1820); y = rng.uniform(600, 1000)
            hh = rng.uniform(40, 180)
            d.line([(x * s, y * s), ((x + rng.uniform(-14, 14)) * s, (y - hh) * s)], fill=255, width=5 * s)
        for i in range(160):
            x = rng.uniform(0, W); y = rng.uniform(900, 1080)
            hh = rng.uniform(30, 150)
            d.line([(x * s, y * s), ((x + rng.uniform(-30, 30)) * s, (y - hh) * s)], fill=255, width=1 * s)
    img = dark_shape(img, posts, (0.008, 0.015, 0.016), 0.9, blur=0.9)
    # lighthouse distant
    def light(d, s):
        cx = 1580
        d.polygon([(cx - 25, 700), (cx - 15, 480), (cx + 15, 480), (cx + 25, 700)], fill=255)
        d.rectangle([(cx - 20, 465), (cx + 20, 500)], fill=255)
    img = dark_shape(img, light, (0.01, 0.015, 0.016), 0.9, blur=0.8)
    img = add_glow(img, 1580, 480, 55, (1.0, 0.6, 0.25), 0.6)
    # far figure
    fig = mask_from_draw(lambda d, s: silhouette_figure(d, 880, 720, 90, 255, ss=s, coat=True), blur=2)
    img = paste(img, fig, (0.005, 0.01, 0.012), 0.8)
    img = fog(img, (0.35, 0.42, 0.44), 0.3, seed=514, horizon=0.82, thickness=0.2, stretch=4)
    save(finish(img, seed=53, vig=0.78, grain_amt=0.036, bloom_amt=0.48, threshold=0.55), "salt-marsh.jpg", 89)


def art_salt_lighthouse():
    print("salt lighthouse")
    img = gradient(W, H, [
        (0.0, (0.02, 0.018, 0.015)), (0.35, (0.07, 0.055, 0.04)),
        (0.55, (0.13, 0.09, 0.06)), (0.75, (0.04, 0.03, 0.02)), (1.0, (0.008, 0.01, 0.012)),
    ])
    # curved stone wall + windows
    def windows(d, s):
        for i in range(8):
            x = 120 + i * 240
            d.rectangle([(x * s, 120 * s), ((x + 120) * s, 400 * s)], fill=255)
    winm = mask_from_draw(windows, blur=3)
    outside = gradient(W, H, [(0.0, (0.04, 0.09, 0.1)), (1.0, (0.12, 0.17, 0.17))])
    img = img * (1 - winm[:, :, None]) + outside * winm[:, :, None]
    img = add_glow(img, 960, 480, 650, (0.85, 0.6, 0.3), 0.45, ratio=1.1)
    # lens
    cx, cy = 960, 470
    def lens(d, s):
        d.ellipse([((cx - 280) * s), ((cy - 190) * s), ((cx + 280) * s), ((cy + 190) * s)], fill=255)
        d.ellipse([((cx - 240) * s), ((cy - 160) * s), ((cx + 240) * s), ((cy + 160) * s)], fill=0)
        d.ellipse([((cx - 150) * s), ((cy - 100) * s), ((cx + 150) * s), ((cy + 100) * s)], fill=255)
        for i in range(18):
            a = i * math.pi * 2 / 18
            d.line([(cx * s, cy * s), ((cx + math.cos(a) * 270) * s, (cy + math.sin(a) * 180) * s)], fill=255, width=3 * s)
    lens_m = mask_from_draw(lens, blur=12)
    img = paste(img, lens_m * 0.6, (1.0, 0.72, 0.34), 0.8, "screen")
    img = add_glow(img, cx, cy, 400, (1.0, 0.65, 0.28), 0.55, ratio=1.2)
    # spiral stairs right
    def stairs(d, s):
        for i in range(18):
            y = 200 + i * 48
            x0 = 1280 + (i % 2) * 70
            d.polygon([(x0 * s, y * s), ((x0 + 350) * s, (y - 30) * s), ((x0 + 350) * s, (y + 20) * s), (x0 * s, (y + 40) * s)], fill=255)
        d.rectangle([(1700 * s, 120 * s), (1760 * s, 900 * s)], fill=255)
    img = paste(img, mask_from_draw(stairs, blur=2) * 0.7, (0.02, 0.018, 0.014), 0.9)
    # silhouette woman at lens
    fig = mask_from_draw(lambda d, s: silhouette_figure(d, 1020, 780, 420, 255, ss=s, coat=True), blur=2)
    img = paste(img, fig, (0.004, 0.008, 0.008), 0.9)
    # rain on glass
    for i in range(80):
        x = (i * 173) % W
        img = screen(img, radial_mask(W, H, x, (i * 97) % H, 1.2, 0.2)[:, :, None] * np.array([0.3, 0.35, 0.35], np.float32) * 0.25)
    img = fog(img, (0.35, 0.3, 0.22), 0.24, seed=515, horizon=0.7, thickness=0.35, stretch=3)
    save(finish(img, seed=54, vig=0.76, grain_amt=0.034, bloom_amt=0.55, threshold=0.56), "salt-lighthouse.jpg", 89)


def art_hush_cover():
    print("hush cover")
    img = gradient(W, H, [
        (0.0, (0.008, 0.014, 0.022)), (0.3, (0.025, 0.04, 0.055)),
        (0.55, (0.08, 0.11, 0.13)), (0.63, (0.055, 0.07, 0.085)), (1.0, (0.01, 0.018, 0.026)),
    ])
    # snow storm
    def snow(d, s):
        rng = random.Random(601)
        for _ in range(300):
            x = rng.uniform(0, W); y = rng.uniform(0, H); r = rng.uniform(0.6, 2.6)
            d.ellipse([((x - r) * s), ((y - r) * s), ((x + r) * s), ((y + r) * s)], fill=255)
    img = screen(img, mask_from_draw(snow, blur=1.2)[:, :, None] * np.array([0.55, 0.62, 0.68], np.float32) * 0.25)
    # ridge
    ridge = mask_from_draw(lambda d, s: d.polygon([(0, 650 * s), (300, 560 * s), (680, 610 * s), (980, 520 * s),
                                                   (1300, 590 * s), (1600, 530 * s), (1920, 590 * s), (1920, 820 * s), (0, 820 * s)], fill=255), blur=3)
    img = paste(img, ridge, (0.03, 0.045, 0.055), 0.9)
    # pines
    def pines(d, s):
        rng = random.Random(602)
        for i in range(45):
            x = rng.uniform(-20, 1940); y = rng.uniform(590, 810)
            hh = rng.uniform(60, 240)
            d.polygon([(x * s, y * s), ((x + 22) * s, (y - hh) * s), ((x + 44) * s, y * s)], fill=255)
            d.line([(x * s, y * s), ((x + 22) * s, (y - hh) * s)], fill=255, width=8 * s)
    img = paste(img, mask_from_draw(pines, blur=1.5), (0.012, 0.022, 0.028), 0.9)
    # station
    def station(d, s):
        d.rectangle([(800 * s, 640 * s), (1080 * s, 760 * s)], fill=255)
        d.polygon([(770 * s, 645 * s), (940 * s, 540 * s), (1110 * s, 645 * s)], fill=255)
        d.rectangle([(902 * s, 480 * s), (938 * s, 545 * s)], fill=255)
        d.rectangle([(850 * s, 680 * s), (910 * s, 730 * s)], fill=0)
        d.rectangle([(980 * s, 680 * s), (1040 * s, 730 * s)], fill=0)
    img = dark_shape(img, station, (0.006, 0.01, 0.014), 0.96, blur=1)
    img = add_glow(img, 880, 700, 26, (1.0, 0.55, 0.22), 0.6)
    img = add_glow(img, 1010, 700, 22, (1.0, 0.5, 0.2), 0.4)
    # mast
    def mast(d, s):
        cx = 1420
        d.line([(cx * s, 760 * s), ((cx - 24) * s, 160 * s)], fill=255, width=11 * s)
        d.line([(cx * s, 760 * s), ((cx + 24) * s, 160 * s)], fill=255, width=11 * s)
        for i in range(7):
            y = 220 + i * 75
            half = 10 + i * 3.5
            d.line([((cx - half) * s, y * s), ((cx + half) * s, y * s)], fill=255, width=3 * s)
            d.line([((cx - half - 34) * s, y * s), ((cx - half) * s, y * s)], fill=255, width=2 * s)
        d.ellipse([((cx - 9) * s), (145 * s), ((cx + 9) * s), (163 * s)], fill=255)
    img = dark_shape(img, mast, (0.006, 0.01, 0.012), 0.97, blur=0.8)
    img = add_glow(img, 1420, 150, 70, (1.0, 0.12, 0.06), 0.9)
    img = add_glow(img, 1420, 150, 220, (0.7, 0.08, 0.04), 0.25)
    # lit window path
    pathm = mask_from_draw(lambda d, s: d.polygon([(820 * s, 760 * s), (1070 * s, 760 * s), (1250 * s, 1080 * s), (600 * s, 1080 * s)], fill=255), blur=20)
    img = screen(img, pathm[:, :, None] * np.array([0.16, 0.12, 0.07], np.float32) * 0.5)
    # foreground figure at edge
    fig = mask_from_draw(lambda d, s: silhouette_figure(d, 1540, 980, 200, 255, ss=s, coat=True), blur=1.2)
    img = paste(img, fig, (0.003, 0.005, 0.007), 0.9)
    img = fog(img, (0.3, 0.38, 0.45), 0.32, seed=603, horizon=0.78, thickness=0.24, stretch=4)
    save(finish(img, seed=55, vig=0.77, grain_amt=0.036, bloom_amt=0.5, threshold=0.57), "hush-cover.jpg", 90)


def art_hush_station():
    print("hush station")
    img = gradient(W, H, [
        (0.0, (0.01, 0.012, 0.014)), (0.35, (0.045, 0.05, 0.05)),
        (0.55, (0.08, 0.085, 0.08)), (0.72, (0.03, 0.035, 0.036)), (1.0, (0.008, 0.01, 0.012)),
    ])
    # wall panels and ceiling
    img = paste(img, mask_from_draw(lambda d, s: d.rectangle([(0, 0), (W * s, 770 * s)], fill=255)), (0.06, 0.065, 0.062), 0.7)
    # window with snow
    wx, wy, ww, wh = 120, 190, 560, 330
    win = mask_from_draw(lambda d, s: d.rectangle([(wx * s, wy * s), ((wx + ww) * s, (wy + wh) * s)], fill=255), blur=1.5)
    outside = gradient(W, H, [(0.0, (0.10, 0.14, 0.17)), (1.0, (0.32, 0.38, 0.42))])
    img = img * (1 - win[:, :, None]) + outside * win[:, :, None]
    # snow on glass
    rng = np.random.default_rng(611)
    for _ in range(80):
        x = rng.uniform(wx, wx + ww); y = rng.uniform(wy, wy + wh); r = rng.uniform(1, 3)
        img = screen(img, radial_mask(W, H, x, y, r * 4, 0.3)[:, :, None] * np.array([0.7, 0.76, 0.8], np.float32) * rng.uniform(0.08, 0.3))
    # a pale face at the glass
    def face(d, s):
        cx, cy = 430, 360
        d.ellipse([((cx - 66) * s), ((cy - 100) * s), ((cx + 66) * s), ((cy + 80) * s)], fill=255)
        d.ellipse([((cx - 36) * s), ((cy - 22) * s), ((cx - 10) * s), ((cy + 6) * s)], fill=0)
        d.ellipse([((cx + 10) * s), ((cy - 22) * s), ((cx + 36) * s), ((cy + 6) * s)], fill=0)
        d.ellipse([((cx - 12) * s), ((cy + 34) * s), ((cx + 12) * s), ((cy + 68) * s)], fill=0)
    img = paste(img, mask_from_draw(face, blur=7) * 0.5, (0.5, 0.55, 0.56), 0.4)
    img = add_glow(img, 430, 360, 110, (0.7, 0.8, 0.8), 0.2)
    frame = mask_from_draw(lambda d, s: (
        d.rectangle([((wx - 15) * s), ((wy - 15) * s), ((wx + ww + 15) * s), ((wy + wh + 15) * s)], outline=255, width=15 * s),
        d.line([(wx * s, (wy + wh / 2) * s), ((wx + ww) * s, (wy + wh / 2) * s)], fill=255, width=7 * s),
        d.line([((wx + ww / 2) * s, wy * s), ((wx + ww / 2) * s, (wy + wh) * s)], fill=255, width=7 * s),
    ), blur=1)
    img = paste(img, frame, (0.018, 0.02, 0.02), 0.96)

    # desk and radio
    desk = mask_from_draw(lambda d, s: d.rectangle([(180 * s, 680 * s), (1500 * s, 760 * s)], fill=255), blur=1.2)
    img = paste(img, desk, (0.055, 0.045, 0.035), 0.92)
    img = paste(img, mask_from_draw(lambda d, s: d.rectangle([(160 * s, 760 * s), (300 * s, 1080 * s)], fill=255), blur=1.2), (0.035, 0.03, 0.024), 0.9)
    img = paste(img, mask_from_draw(lambda d, s: d.rectangle([(1360 * s, 760 * s), (1520 * s, 1080 * s)], fill=255), blur=1.2), (0.035, 0.03, 0.024), 0.9)
    # reel-to-reel
    def reel(d, s):
        d.rectangle([(900 * s, 560 * s), (1280 * s, 690 * s)], fill=255)
        d.ellipse([(940 * s, 580 * s), (1050 * s, 670 * s)], outline=255, width=7 * s)
        d.ellipse([(1130 * s, 580 * s), (1240 * s, 670 * s)], outline=255, width=7 * s)
        d.line([(1000 * s, 620 * s), (1180 * s, 620 * s)], fill=255, width=3 * s)
        d.rectangle([(1030 * s, 690 * s), (1110 * s, 720 * s)], fill=255)
    img = paste(img, mask_from_draw(reel, blur=1) * 0.7, (0.02, 0.022, 0.022), 0.95)
    # microphone
    def mic(d, s):
        d.line([(600 * s, 760 * s), (620 * s, 560 * s)], fill=255, width=7 * s)
        d.ellipse([(570 * s, 470 * s), (690 * s, 570 * s)], fill=255)
        d.rectangle([(600 * s, 560 * s), (640 * s, 620 * s)], fill=255)
    img = dark_shape(img, mic, (0.015, 0.017, 0.017), 0.9, blur=1)
    # red emergency light
    img = add_glow(img, 1600, 170, 260, (1.0, 0.12, 0.06), 0.55)
    lm = mask_from_draw(lambda d, s: d.ellipse([(1565 * s, 140 * s), (1635 * s, 200 * s)], fill=255), blur=2)
    img = paste(img, lm, (0.9, 0.18, 0.1), 0.9, "screen")
    # chair / mic stand
    chair = mask_from_draw(lambda d, s: d.rectangle([(520 * s, 820 * s), (700 * s, 860 * s)], fill=255), blur=1)
    img = paste(img, chair, (0.03, 0.03, 0.026), 0.8)
    img = fog(img, (0.24, 0.27, 0.27), 0.3, seed=612, horizon=0.7, thickness=0.3, stretch=3)
    save(finish(img, seed=56, vig=0.77, grain_amt=0.034, bloom_amt=0.45, threshold=0.6), "hush-station.jpg", 89)


def art_hush_forest():
    print("hush forest")
    img = gradient(W, H, [
        (0.0, (0.004, 0.01, 0.018)), (0.3, (0.02, 0.035, 0.05)),
        (0.55, (0.10, 0.14, 0.17)), (0.64, (0.06, 0.08, 0.095)), (1.0, (0.01, 0.016, 0.024)),
    ])
    # moon glow behind clouds
    img = add_glow(img, 1380, 260, 280, (0.55, 0.65, 0.72), 0.28)
    img = fog(img, (0.4, 0.5, 0.56), 0.4, seed=621, horizon=0.62, thickness=0.15, stretch=4)
    # snowfall
    def snow(d, s):
        rng = random.Random(622)
        for _ in range(260):
            x = rng.uniform(0, W); y = rng.uniform(0, H); r = rng.uniform(0.5, 2.2)
            d.ellipse([((x - r) * s), ((y - r) * s), ((x + r) * s), ((y + r) * s)], fill=255)
    img = screen(img, mask_from_draw(snow, blur=1.2)[:, :, None] * np.array([0.6, 0.66, 0.7], np.float32) * 0.22)
    # trees
    def trees(d, s):
        rng = random.Random(623)
        for depth in range(3):
            count = 14 - depth * 3
            for i in range(count):
                x = rng.uniform(-40, 1960)
                base = 700 + depth * 120
                hh = rng.uniform(360, 720) * (0.7 + depth * 0.2)
                w = 12 + depth * 8
                # trunk
                d.line([(x * s, base * s), ((x + rng.uniform(-30, 30)) * s, (base - hh) * s)], fill=255, width=int(w * s))
                # branches
                for b in range(7):
                    yy = base - hh * rng.uniform(0.25, 0.95)
                    xx = x + rng.uniform(-30, 30)
                    d.line([(xx * s, yy * s), ((xx + rng.uniform(-140, 140)) * s, (yy - rng.uniform(40, 160)) * s)], fill=255, width=max(1, int(w * 0.35 * s)))
    img = dark_shape(img, trees, (0.01, 0.016, 0.022), 0.9, blur=2)
    # transformer tower red glow in distance
    img = add_glow(img, 1450, 240, 70, (1.0, 0.12, 0.06), 0.7)
    def mast(d, s):
        cx = 1450
        d.line([(cx * s, 620 * s), ((cx - 14) * s, 150 * s)], fill=255, width=5 * s)
        d.line([(cx * s, 620 * s), ((cx + 14) * s, 150 * s)], fill=255, width=5 * s)
        for i in range(5):
            yy = 220 + i * 70
            d.line([((cx - 20) * s, yy * s), ((cx + 20) * s, yy * s)], fill=255, width=2 * s)
        d.ellipse([((cx - 5) * s), (142 * s), ((cx + 5) * s), (152 * s)], fill=255)
    img = dark_shape(img, mast, (0.004, 0.008, 0.012), 0.95, blur=0.7)
    # pale figures between trees
    def figures(d, s):
        rng = random.Random(624)
        for i in range(5):
            x = rng.uniform(300, 1600)
            y = rng.uniform(600, 760)
            silhouette_figure(d, x, y, rng.uniform(90, 170), 255, ss=s, coat=True)
            d.ellipse([((x - 22) * s), ((y - 180) * s), ((x + 22) * s), ((y - 140) * s)], fill=255)
    img = paste(img, mask_from_draw(figures, blur=3) * 0.6, (0.55, 0.62, 0.66), 0.35)
    # foreground footprints
    rng = random.Random(625)
    for i in range(12):
        x = 500 + i * 36 + rng.uniform(-10, 10)
        y = 1010 - i * 22
        m = mask_from_draw(lambda d, s, x=x, y=y: d.ellipse([((x - 10) * s), ((y - 26) * s), ((x + 10) * s), ((y + 20) * s)], fill=255), blur=5)
        img = screen(img, m[:, :, None] * np.array([0.25, 0.3, 0.33], np.float32) * 0.22)
    img = fog(img, (0.3, 0.4, 0.48), 0.28, seed=626, horizon=0.84, thickness=0.18, stretch=4)
    save(finish(img, seed=57, vig=0.8, grain_amt=0.036, bloom_amt=0.45, threshold=0.58), "hush-forest.jpg", 89)


def art_hush_tower():
    print("hush tower")
    img = gradient(W, H, [
        (0.0, (0.003, 0.008, 0.016)), (0.35, (0.02, 0.03, 0.045)),
        (0.58, (0.07, 0.10, 0.13)), (0.7, (0.03, 0.045, 0.06)), (1.0, (0.005, 0.01, 0.015)),
    ])
    img = add_glow(img, 1220, 200, 400, (0.6, 0.7, 0.8), 0.25)
    # snowy platform and mast
    platform = mask_from_draw(lambda d, s: d.polygon([(300 * s, 760 * s), (1600 * s, 740 * s), (1750 * s, 880 * s), (150 * s, 900 * s)], fill=255), blur=3)
    img = paste(img, platform, (0.06, 0.08, 0.095), 0.9)
    # railing
    def railing(d, s):
        d.line([(280 * s, 700 * s), (1620 * s, 680 * s)], fill=255, width=6 * s)
        for i in range(14):
            x = 300 + i * 95
            d.line([(x * s, 760 * s), (x * s, 690 * s)], fill=255, width=4 * s)
    img = dark_shape(img, railing, (0.01, 0.015, 0.02), 0.9, blur=1.5)
    # transmitter box
    trans = mask_from_draw(lambda d, s: d.rectangle([(940 * s, 650 * s), (1280 * s, 760 * s)], fill=255), blur=1)
    img = paste(img, trans, (0.03, 0.035, 0.038), 0.95)
    img = add_glow(img, 1030, 670, 40, (0.9, 0.2, 0.1), 0.5)
    # antenna structure
    def antenna(d, s):
        cx = 1120
        d.line([(cx * s, 700 * s), ((cx - 60) * s, 80 * s)], fill=255, width=7 * s)
        d.line([(cx * s, 700 * s), ((cx + 60) * s, 80 * s)], fill=255, width=7 * s)
        for i in range(9):
            y = 130 + i * 65
            half = 8 + i * 5
            d.line([((cx - half) * s, y * s), ((cx + half) * s, y * s)], fill=255, width=2 * s)
        d.ellipse([((cx - 10) * s), (65 * s), ((cx + 10) * s), (85 * s)], fill=255)
    img = dark_shape(img, antenna, (0.004, 0.008, 0.012), 0.97, blur=0.8)
    img = add_glow(img, 1120, 75, 90, (1.0, 0.1, 0.05), 0.9)
    # figure on platform
    fig = mask_from_draw(lambda d, s: silhouette_figure(d, 760, 760, 230, 255, ss=s, coat=True), blur=1)
    img = paste(img, fig, (0.003, 0.005, 0.007), 0.95)
    # listeners below
    def below(d, s):
        rng = random.Random(631)
        for i in range(8):
            x = rng.uniform(100, 1800); y = rng.uniform(900, 1020)
            silhouette_figure(d, x, y, rng.uniform(70, 130), 255, ss=s, coat=True)
    img = paste(img, mask_from_draw(below, blur=5) * 0.5, (0.55, 0.62, 0.66), 0.22)
    # storm
    def snow(d, s):
        rng = random.Random(632)
        for _ in range(280):
            x = rng.uniform(0, W); y = rng.uniform(0, H); r = rng.uniform(0.5, 2.4)
            d.ellipse([((x - r) * s), ((y - r) * s), ((x + r) * s), ((y + r) * s)], fill=255)
    img = screen(img, mask_from_draw(snow, blur=1.2)[:, :, None] * np.array([0.6, 0.66, 0.72], np.float32) * 0.2)
    img = fog(img, (0.25, 0.33, 0.4), 0.3, seed=633, horizon=0.8, thickness=0.25, stretch=4)
    save(finish(img, seed=58, vig=0.8, grain_amt=0.034, bloom_amt=0.45, threshold=0.58), "hush-tower.jpg", 89)


# --------------------------------------------------------------------------
# 9. MONSTER PLATES
# --------------------------------------------------------------------------


def monster_canvas(colors, seed, light=(0.6, 0.15, 0.1)):
    img = gradient(W, H, [(0.0, colors[0]), (0.45, colors[1]), (0.8, colors[2]), (1.0, (0.004, 0.005, 0.006))])
    n = fbm(seed, W, H, base=150, octaves=5)
    img = img * (0.6 + n[:, :, None] * 0.8)
    img = add_glow(img, W * 0.52, H * 0.32, 500, light, 0.32, ratio=1.0)
    return img


def base_face(img, cx, cy, w, h, skin, eye=(0.05, 0.02, 0.02), mouth=(0.05, 0.01, 0.01), seed=1):
    # neck
    m = mask_from_draw(lambda d, s: d.polygon([((cx - w * 0.28) * s, (cy + h * 0.30) * s), ((cx - w * 0.48) * s, (cy + h) * s),
                                               ((cx + w * 0.48) * s, (cy + h) * s), ((cx + w * 0.28) * s, (cy + h * 0.30) * s)], fill=255), blur=14)
    img = paste(img, m, skin, 0.7)
    # skull
    m = mask_from_draw(lambda d, s: d.ellipse([((cx - w * 0.5) * s), ((cy - h * 0.5) * s), ((cx + w * 0.5) * s), ((cy + h * 0.5) * s)], fill=255), blur=10)
    img = paste(img, m, skin, 0.88)
    # cheekbone shadows
    for side in (-1, 1):
        sm = mask_from_draw(lambda d, s, side=side: d.ellipse([((cx + side * w * 0.18 - w * 0.14) * s), ((cy + h * 0.02) * s),
                                                               ((cx + side * w * 0.18 + w * 0.14) * s), ((cy + h * 0.3) * s)], fill=255), blur=24)
        img = paste(img, sm * 0.45, (0.05, 0.04, 0.035), 0.6)
    # eyes
    for side in (-1, 1):
        ex = cx + side * w * 0.2
        ey = cy - h * 0.08
        em = mask_from_draw(lambda d, s, ex=ex, ey=ey: d.ellipse([((ex - w * 0.12) * s), ((ey - h * 0.055) * s), ((ex + w * 0.12) * s), ((ey + h * 0.055) * s)], fill=255), blur=8)
        img = paste(img, em, eye, 0.95)
        glint = radial_mask(W, H, ex - w * 0.02, ey - h * 0.01, w * 0.018, 0.3) * 0.7
        img = screen(img, glint[:, :, None] * np.array([0.9, 0.85, 0.7], np.float32))
    # mouth
    mm = mask_from_draw(lambda d, s: d.ellipse([((cx - w * 0.16) * s), ((cy + h * 0.20) * s), ((cx + w * 0.16) * s), ((cy + h * 0.36) * s)], fill=255), blur=5)
    img = paste(img, mm, mouth, 0.9)
    # nose
    nm = mask_from_draw(lambda d, s: d.polygon([((cx - w * 0.04) * s, (cy - h * 0.02) * s), ((cx - w * 0.11) * s, (cy + h * 0.16) * s), ((cx + w * 0.03) * s, (cy + h * 0.17) * s), ((cx + w * 0.04) * s, (cy - h * 0.02) * s)], fill=255), blur=6)
    img = paste(img, nm * 0.5, (0.08, 0.06, 0.05), 0.7)
    # forehead highlight
    hm = mask_from_draw(lambda d, s: d.ellipse([((cx - w * 0.3) * s), ((cy - h * 0.45) * s), ((cx + w * 0.25) * s), ((cy - h * 0.14) * s)], fill=255), blur=30)
    img = screen(img, hm[:, :, None] * np.array(skin, np.float32) * 0.3)
    return img


def art_monster_surgeon():
    img = monster_canvas([(0.01, 0.008, 0.008), (0.04, 0.02, 0.016), (0.07, 0.02, 0.015)], 701, light=(0.8, 0.12, 0.06))
    skin = (0.62, 0.58, 0.5)
    img = base_face(img, 900, 460, 560, 700, skin, eye=(0.02, 0.01, 0.01), mouth=(0.03, 0.01, 0.01), seed=702)
    # surgical cap
    cap = mask_from_draw(lambda d, s: d.ellipse([(560 * s, 60 * s), (1240 * s, 380 * s)], fill=255), blur=8)
    img = paste(img, cap, (0.05, 0.07, 0.07), 0.85)
    # wet mask
    maskm = mask_from_draw(lambda d, s: d.polygon([(680 * s, 620 * s), (800 * s, 570 * s), (1020 * s, 590 * s),
                                                    (1080 * s, 680 * s), (1040 * s, 790 * s), (740 * s, 790 * s)], fill=255), blur=7)
    img = paste(img, maskm, (0.35, 0.37, 0.34), 0.65)
    img = paste(img, maskm * 0.35, (0.2, 0.03, 0.02), 0.5)
    # blood on mask
    rng = random.Random(703)
    for _ in range(11):
        x = rng.uniform(700, 1040); y = rng.uniform(620, 800)
        m = mask_from_draw(lambda d, s, x=x, y=y: d.ellipse([((x - rng.uniform(4, 14)) * s), ((y - 4) * s), ((x + rng.uniform(4, 14)) * s), ((y + rng.uniform(6, 20)) * s)], fill=255), blur=4)
        img = paste(img, m * 0.5, (0.25, 0.02, 0.01), 0.6)
    # scalpel
    def scalpel(d, s):
        d.line([(1300 * s, 800 * s), (1700 * s, 380 * s)], fill=255, width=12 * s)
        d.polygon([(1640 * s, 390 * s), (1770 * s, 300 * s), (1700 * s, 430 * s)], fill=255)
    img = dark_shape(img, scalpel, (0.01, 0.012, 0.012), 0.9, blur=1)
    img = screen(img, mask_from_draw(lambda d, s: d.line([(1700 * s, 380 * s), (1760 * s, 320 * s)], fill=255, width=4 * s), blur=2)[:, :, None] * np.array([0.7, 0.7, 0.65], np.float32) * 0.7)
    # ghost/echo
    img = screen(img, np.roll(img, 18, axis=1) * 0.12)
    img = grain(img, 0.045, seed=704, chroma=0.01)
    img = fog(img, (0.12, 0.04, 0.03), 0.25, seed=705, horizon=0.7, thickness=0.3, stretch=3)
    save(finish(img, seed=71, vig=0.85, grain_amt=0.045, bloom_amt=0.55, threshold=0.5), "monster-surgeon.jpg", 88)


def art_monster_choirmaster():
    img = monster_canvas([(0.008, 0.004, 0.006), (0.04, 0.012, 0.014), (0.09, 0.02, 0.018)], 711, light=(0.9, 0.12, 0.06))
    skin = (0.62, 0.56, 0.48)
    img = base_face(img, 960, 470, 500, 760, skin, eye=(0.02, 0.0, 0.0), mouth=(0.02, 0.0, 0.0), seed=712)
    # stretch jaw open
    jaw = mask_from_draw(lambda d, s: d.ellipse([(790 * s, 610 * s), (1130 * s, 860 * s)], fill=255), blur=10)
    img = paste(img, jaw, (0.02, 0.005, 0.005), 0.9)
    # teeth
    for i in range(9):
        x = 830 + i * 32
        img = paste(img, mask_from_draw(lambda d, s, x=x: d.polygon([(x * s, 640 * s), ((x + 18) * s, 640 * s), ((x + 9) * s, 700 * s)], fill=255), blur=2), (0.6, 0.55, 0.44), 0.75)
    # white collar
    collar = mask_from_draw(lambda d, s: d.polygon([(620 * s, 900 * s), (860 * s, 820 * s), (1060 * s, 820 * s), (1320 * s, 900 * s),
                                                     (1500 * s, 1080 * s), (420 * s, 1080 * s)], fill=255), blur=5)
    img = paste(img, collar, (0.08, 0.075, 0.065), 0.8)
    # tuning fork
    def fork(d, s):
        d.line([(1420 * s, 1000 * s), (1510 * s, 500 * s)], fill=255, width=10 * s)
        d.line([(1510 * s, 500 * s), (1590 * s, 330 * s)], fill=255, width=10 * s)
        d.line([(1510 * s, 500 * s), (1450 * s, 330 * s)], fill=255, width=10 * s)
        d.ellipse([(1530 * s, 300 * s), (1580 * s, 340 * s)], fill=255)
        d.ellipse([(1420 * s, 300 * s), (1470 * s, 340 * s)], fill=255)
    img = dark_shape(img, fork, (0.01, 0.01, 0.01), 0.9, blur=1)
    img = screen(img, mask_from_draw(lambda d, s: d.line([(1570 * s, 330 * s), (1550 * s, 600 * s)], fill=255, width=3 * s), blur=2)[:, :, None] * np.array([0.8, 0.75, 0.7], np.float32) * 0.4)
    # red window light behind
    img = add_glow(img, 960, 300, 480, (1.0, 0.1, 0.05), 0.28)
    img = grain(img, 0.04, seed=713, chroma=0.01)
    img = fog(img, (0.12, 0.03, 0.03), 0.25, seed=714, horizon=0.75, thickness=0.3, stretch=3)
    save(finish(img, seed=72, vig=0.85, grain_amt=0.043, bloom_amt=0.5, threshold=0.52), "monster-choirmaster.jpg", 88)


def art_monster_harvestman():
    img = monster_canvas([(0.006, 0.006, 0.004), (0.03, 0.025, 0.012), (0.08, 0.05, 0.02)], 721, light=(0.8, 0.35, 0.1))
    # burlap head
    skin = (0.32, 0.27, 0.17)
    img = base_face(img, 960, 470, 520, 650, skin, eye=(0.9, 0.3, 0.05), mouth=(0.02, 0.01, 0.0), seed=722)
    # stitched mouth
    for i in range(12):
        x = 840 + i * 22
        img = screen(img, mask_from_draw(lambda d, s, x=x: d.line([(x * s, 720 * s), ((x + 20) * s, 760 * s)], fill=255, width=4 * s), blur=1)[:, :, None] * np.array([0.7, 0.62, 0.4], np.float32) * 0.7)
    # button eyes glow + stitches
    for ex in (830, 1090):
        img = add_glow(img, ex, 400, 90, (1.0, 0.35, 0.1), 0.6)
        img = paste(img, mask_from_draw(lambda d, s, ex=ex: d.ellipse([((ex - 28) * s), (372 * s), ((ex + 28) * s), (428 * s)], fill=255), blur=2), (0.9, 0.25, 0.05), 0.9, "screen")
        for i in range(4):
            img = screen(img, mask_from_draw(lambda d, s, ex=ex, i=i: d.line([((ex - 20 + i * 12) * s, 380 * s), ((ex - 20 + i * 12) * s, 420 * s)], fill=255, width=2 * s), blur=1)[:, :, None] * np.array([0.2, 0.1, 0.02], np.float32) * 0.7)
    # hat brim
    brim = mask_from_draw(lambda d, s: d.ellipse([(560 * s, 170 * s), (1360 * s, 300 * s)], fill=255), blur=6)
    img = paste(img, brim, (0.03, 0.025, 0.015), 0.9)
    crown = mask_from_draw(lambda d, s: d.polygon([(760 * s, 250 * s), (800 * s, 40 * s), (1120 * s, 40 * s), (1160 * s, 250 * s)], fill=255), blur=6)
    img = paste(img, crown, (0.03, 0.025, 0.015), 0.9)
    # tools at frame edges
    def tools(d, s):
        d.line([(200 * s, 1080 * s), (380 * s, 500 * s)], fill=255, width=16 * s)
        d.polygon([(350 * s, 500 * s), (420 * s, 420 * s), (410 * s, 540 * s)], fill=255)
        d.line([(1700 * s, 1080 * s), (1600 * s, 460 * s)], fill=255, width=12 * s)
        d.arc([(1520 * s, 380 * s), (1720 * s, 580 * s)], 90, 260, fill=255, width=10 * s)
    img = dark_shape(img, tools, (0.01, 0.01, 0.008), 0.9, blur=1.5)
    # burlap texture
    rng = np.random.default_rng(723)
    for _ in range(80):
        x = rng.uniform(700, 1220); y = rng.uniform(180, 820)
        img = screen(img, radial_mask(W, H, x, y, rng.uniform(1, 4), 0.2)[:, :, None] * np.array([0.2, 0.16, 0.08], np.float32) * rng.uniform(0.05, 0.2))
    img = grain(img, 0.05, seed=724, chroma=0.01)
    img = fog(img, (0.12, 0.08, 0.03), 0.28, seed=725, horizon=0.72, thickness=0.3, stretch=3)
    save(finish(img, seed=73, vig=0.85, grain_amt=0.05, bloom_amt=0.5, threshold=0.5), "monster-harvestman.jpg", 88)


def art_monster_drowned():
    img = monster_canvas([(0.003, 0.012, 0.018), (0.01, 0.05, 0.06), (0.02, 0.07, 0.08)], 731, light=(0.3, 0.55, 0.6))
    skin = (0.5, 0.55, 0.53)
    img = base_face(img, 960, 480, 540, 700, skin, eye=(0.5, 0.55, 0.52), mouth=(0.01, 0.02, 0.02), seed=732)
    # hair floating
    def hair(d, s):
        rng = random.Random(733)
        for i in range(26):
            x = 900 + rng.uniform(-280, 280)
            y = 180 + rng.uniform(0, 220)
            d.line([(x * s, y * s), ((x + rng.uniform(-220, 220)) * s, (y + rng.uniform(180, 520)) * s)], fill=255, width=rng.randint(2, 8) * s)
    img = paste(img, mask_from_draw(hair, blur=4) * 0.7, (0.005, 0.02, 0.025), 0.85)
    # pale eyes with dark pupils
    for ex in (850, 1070):
        img = paste(img, mask_from_draw(lambda d, s, ex=ex: d.ellipse([((ex - 32) * s), (380 * s), ((ex + 32) * s), (442 * s)], fill=255), blur=3), (0.75, 0.8, 0.76), 0.85)
        img = paste(img, mask_from_draw(lambda d, s, ex=ex: d.ellipse([((ex - 9) * s), (400 * s), ((ex + 9) * s), (424 * s)], fill=255), blur=1), (0.01, 0.01, 0.01), 0.9)
    # water surface ripples
    for i in range(14):
        y = 500 + i * 34
        img = screen(img, mask_from_draw(lambda d, s, y=y: d.arc([(200 * s, (y - 60) * s), (1720 * s, (y + 80) * s)], 200, 340, fill=255, width=3 * s), blur=8)[:, :, None] * np.array([0.2, 0.35, 0.35], np.float32) * 0.3)
    img = add_glow(img, 960, 520, 500, (0.2, 0.45, 0.45), 0.25)
    img = grain(img, 0.045, seed=734, chroma=0.008)
    img = fog(img, (0.1, 0.25, 0.28), 0.25, seed=735, horizon=0.7, thickness=0.3, stretch=3)
    save(finish(img, seed=74, vig=0.85, grain_amt=0.045, bloom_amt=0.45, threshold=0.55), "monster-drowned.jpg", 88)


def art_monster_tidewalker():
    img = monster_canvas([(0.004, 0.012, 0.014), (0.02, 0.06, 0.06), (0.04, 0.08, 0.075)], 741, light=(0.85, 0.6, 0.2))
    skin = (0.52, 0.57, 0.52)
    img = base_face(img, 940, 470, 560, 700, skin, eye=(0.01, 0.03, 0.03), mouth=(0.02, 0.01, 0.01), seed=742)
    # wet hair
    def hair(d, s):
        rng = random.Random(743)
        for i in range(30):
            x = 880 + rng.uniform(-300, 300)
            y = 120 + rng.uniform(0, 200)
            d.line([(x * s, y * s), ((x + rng.uniform(-160, 160)) * s, (y + rng.uniform(220, 480)) * s)], fill=255, width=rng.randint(2, 7) * s)
    img = paste(img, mask_from_draw(hair, blur=3) * 0.7, (0.005, 0.02, 0.02), 0.9)
    # salt crystals
    rng = random.Random(744)
    for _ in range(40):
        x = rng.uniform(640, 1240); y = rng.uniform(240, 800)
        img = screen(img, radial_mask(W, H, x, y, rng.uniform(2, 8), 0.2)[:, :, None] * np.array([0.8, 0.85, 0.8], np.float32) * rng.uniform(0.1, 0.4))
    # mouth too wide
    img = paste(img, mask_from_draw(lambda d, s: d.polygon([(760 * s, 640 * s), (820 * s, 690 * s), (960 * s, 700 * s), (1100 * s, 680 * s), (1150 * s, 620 * s), (960 * s, 590 * s)], fill=255), blur=4), (0.02, 0.005, 0.005), 0.9)
    for i in range(8):
        x = 810 + i * 38
        img = paste(img, mask_from_draw(lambda d, s, x=x: d.polygon([(x * s, 650 * s), ((x + 12) * s, 650 * s), ((x + 6) * s, 700 * s)], fill=255), blur=2) * 0.6, (0.65, 0.6, 0.48), 0.6)
    # lantern in one eye
    img = add_glow(img, 1080, 390, 70, (1.0, 0.65, 0.25), 0.6)
    # wet shoulders
    shoulders = mask_from_draw(lambda d, s: d.polygon([(360 * s, 1080 * s), (520 * s, 780 * s), (780 * s, 700 * s), (1220 * s, 700 * s), (1480 * s, 830 * s), (1620 * s, 1080 * s)], fill=255), blur=15)
    img = paste(img, shoulders * 0.7, (0.02, 0.05, 0.05), 0.8)
    img = grain(img, 0.045, seed=745, chroma=0.01)
    img = fog(img, (0.15, 0.25, 0.24), 0.3, seed=746, horizon=0.75, thickness=0.25, stretch=3)
    save(finish(img, seed=75, vig=0.86, grain_amt=0.045, bloom_amt=0.5, threshold=0.53), "monster-tidewalker.jpg", 88)


def art_monster_listener():
    img = monster_canvas([(0.004, 0.008, 0.012), (0.02, 0.03, 0.04), (0.05, 0.06, 0.07)], 751, light=(0.5, 0.65, 0.75))
    # pale elongated face
    skin = (0.66, 0.7, 0.7)
    img = base_face(img, 960, 460, 420, 760, skin, eye=(0.55, 0.6, 0.6), mouth=(0.01, 0.01, 0.01), seed=752)
    # no eyes; smooth skin over sockets
    for ex in (865, 1055):
        img = paste(img, mask_from_draw(lambda d, s, ex=ex: d.ellipse([((ex - 62) * s), (360 * s), ((ex + 62) * s), (440 * s)], fill=255), blur=12), skin, 0.8)
    # vertical mouth
    img = paste(img, mask_from_draw(lambda d, s: d.polygon([(944 * s, 560 * s), (976 * s, 560 * s), (984 * s, 820 * s), (936 * s, 820 * s)], fill=255), blur=5), (0.01, 0.005, 0.005), 0.95)
    # static lines
    rng = np.random.default_rng(753)
    for _ in range(28):
        y = rng.uniform(0, H)
        img = screen(img, mask_from_draw(lambda d, s, y=y: d.line([(0, y * s), (W * s, (y + rng.uniform(-4, 4)) * s)], fill=255, width=1 * s), blur=0.4)[:, :, None] * np.array([0.35, 0.45, 0.5], np.float32) * rng.uniform(0.05, 0.2))
    # dark trees on edges
    def trees(d, s):
        for x in (60, 1800):
            d.rectangle([((x - 40) * s), 0, ((x + 40) * s), 1080 * s], fill=255)
    img = dark_shape(img, trees, (0.002, 0.004, 0.006), 0.9, blur=3)
    img = grain(img, 0.05, seed=755, chroma=0.012)
    img = fog(img, (0.2, 0.28, 0.34), 0.28, seed=756, horizon=0.72, thickness=0.3, stretch=3)
    save(finish(img, seed=76, vig=0.85, grain_amt=0.05, bloom_amt=0.4, threshold=0.55), "monster-listener.jpg", 88)

if __name__ == "__main__":
    import sys

    only = sys.argv[1] if len(sys.argv) > 1 else "all"
    if only in ("all", "title"):
        art_title()
    if only in ("all", "ward"):
        art_ward(False)
        art_ward(True)
    if only in ("all", "choir"):
        art_choir(False)
        art_choir(True)
    if only in ("all", "orchard"):
        art_orchard(False)
        art_orchard(True)
    if only in ("all", "tide"):
        art_tide(False)
        art_tide(True)
        art_ending_dawn()
    if only in ("all", "bell"):
        art_bell()
        art_ending_dark()
        art_ending_quiet()
    if only in ("all", "salt"):
        art_salt_cover()
        art_salt_house()
        art_salt_marsh()
        art_salt_lighthouse()
    if only in ("all", "hush"):
        art_hush_cover()
        art_hush_station()
        art_hush_forest()
        art_hush_tower()
    if only in ("all", "monsters"):
        art_monster_surgeon()
        art_monster_choirmaster()
        art_monster_harvestman()
        art_monster_drowned()
        art_monster_tidewalker()
        art_monster_listener()
    print("done")
