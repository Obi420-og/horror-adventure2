import { useEffect, useRef, useState } from 'react'
import {
  BEARDS, CLOTH_COLORS, COSMETIC_UNLOCKS, GLASSES, HAIR_COLORS, HAIR_STYLES, HATS, JACKET_STYLES, MARKINGS, MARKING_COLORS, MASKS, SCARS, SKIN_TONES, type Appearance,
} from '../content/appearance'
import { PRESETS } from '../content/presets'
import { ACHIEVEMENTS } from '../content/achievements'
import { PLAYER_ANIMS } from '../content/animations'
import { Animator } from '../engine/animation'
import { buildPlayerSheet } from '../render/spritegen'
import { drawSprite } from '../render/sprites'
import { assetUrl } from '../../audio/AudioEngine'

const PREVIEW_ANIMS = ['idle', 'walk', 'run', 'aim', 'attack', 'heavy', 'crouch', 'interact', 'absorb']

/** Animated sprite preview, reused by the preset cards and the customiser. */
export function SpritePreview({ appearance, size = 220, anim = 'walk', turn = true }: { appearance: Appearance; size?: number; anim?: string; turn?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const id = useRef(`player_prev_${Math.random().toString(36).slice(2, 8)}`)
  useEffect(() => {
    buildPlayerSheet(id.current, appearance)
  }, [appearance])
  useEffect(() => {
    const c = ref.current!
    const ctx = c.getContext('2d')!
    const animator = new Animator(PLAYER_ANIMS, anim)
    let raf = 0
    let last = performance.now()
    let t = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      t += dt
      animator.update(dt)
      if (animator.finished) animator.play(anim, { restart: true, force: true })
      const phase = turn ? Math.floor(t / 2.2) % 4 : 0
      const dir = ([0, 1, 2, 1] as const)[phase]
      const flip = phase === 3
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, c.width, c.height)
      const s = c.width / 40
      ctx.fillStyle = 'rgba(0,0,0,0.45)'
      ctx.beginPath()
      ctx.ellipse(c.width / 2, c.height * 0.86, 7 * s, 2.4 * s, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.imageSmoothingEnabled = true
      ctx.setTransform(s, 0, 0, s, 0, 0)
      drawSprite(ctx, id.current, animator.anim, animator.frame, dir, flip, 20, (c.height * 0.86) / s)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [anim, turn])
  return <canvas ref={ref} width={size} height={size} className="h-sprite-preview" aria-hidden="true" />
}

/** Step 1: choose who you are. */
export function PresetSelect({ onPick, onBack }: { onPick: (a: Appearance) => void; onBack: () => void }) {
  const [sel, setSel] = useState(0)
  const pr = PRESETS[sel]
  const appearance: Appearance = { ...pr.appearance, name: pr.name, preset: pr.id }
  return (
    <div className="h-presets">
      <div className="h-preset-list" role="listbox" aria-label="Survivors">
        {PRESETS.map((p, i) => (
          <button key={p.id} role="option" aria-selected={i === sel} className={`h-preset-card${i === sel ? ' on' : ''}`} onClick={() => setSel(i)}>
            <img src={assetUrl(p.portrait)} alt="" />
            <span className="h-preset-name">{p.name}</span>
            <span className="h-preset-role">{p.role}</span>
          </button>
        ))}
      </div>
      <div className="h-preset-detail">
        <div className="h-preset-art">
          <img src={assetUrl(pr.portrait)} alt={`Portrait of ${pr.name}`} />
          <SpritePreview appearance={appearance} size={180} />
        </div>
        <div className="h-preset-text">
          <p className="h-codex-cat">{pr.role}</p>
          <h2>{pr.name}</h2>
          <p className="h-preset-bio">{pr.bio}</p>
          <p className="h-preset-why">{pr.why}</p>
          <p className="h-preset-perk"><strong>Perk</strong> {pr.perk}</p>
          <p className="h-help">Every survivor wakes with a service pistol, 24 rounds, two medkits, bandages and food.</p>
          <div className="h-row">
            <button className="h-btn" onClick={() => onPick(appearance)}>Choose {pr.name.split(' ')[pr.name.startsWith('Dr.') ? 1 : 0]}</button>
            <button className="h-btn ghost" onClick={onBack}>Back</button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Step 2 (optional): change anything about the look. */
export function CharacterCreator({ initial, unlocked, onDone, onBack, doneLabel = 'Save character' }: { initial: Appearance; unlocked: string[]; onDone: (a: Appearance) => void; onBack: () => void; doneLabel?: string }) {
  const [a, setA] = useState<Appearance>(initial)
  const [animIdx, setAnimIdx] = useState(1)

  const locked = (field: keyof Appearance, value: number) => {
    const u = COSMETIC_UNLOCKS.find((x) => x.field === field && x.value === value)
    if (!u || unlocked.includes(u.achievement)) return null
    if (u.achievement.startsWith('tier_')) return 'the Survivor’s Gratitude supporter pack'
    return ACHIEVEMENTS.find((x) => x.id === u.achievement)?.name ?? u.achievement
  }

  const row = (label: string, field: keyof Appearance, options: string[], swatches = false) => {
    const value = a[field] as number
    const cycle = (d: number) => {
      let v = value
      for (let i = 0; i < options.length; i++) {
        v = (v + d + options.length) % options.length
        if (!locked(field, v)) break
      }
      setA({ ...a, [field]: v })
    }
    return (
      <div className="h-cc-row" key={field}>
        <span className="h-cc-label">{label}</span>
        <button className="h-arrow" onClick={() => cycle(-1)} aria-label={`Previous ${label}`}>‹</button>
        {swatches ? (
          <span className="h-swatches">
            {options.map((c, i) => {
              const lock = locked(field, i)
              return <button key={i} className={`h-swatch${i === value ? ' on' : ''}`} style={{ background: c }} disabled={Boolean(lock)} onClick={() => setA({ ...a, [field]: i })} aria-label={`${label} ${i + 1}`} title={lock ? `Unlock: ${lock}` : undefined} />
            })}
          </span>
        ) : (
          <span className="h-cc-value">{options[value]}{locked(field, value) ? ' (locked)' : ''}</span>
        )}
        <button className="h-arrow" onClick={() => cycle(1)} aria-label={`Next ${label}`}>›</button>
      </div>
    )
  }

  return (
    <div className="h-cc">
      <div className="h-cc-preview">
        <SpritePreview appearance={a} size={256} anim={PREVIEW_ANIMS[animIdx]} />
        <div className="h-row">
          <button className="h-btn ghost small" onClick={() => setAnimIdx((i) => (i + 1) % PREVIEW_ANIMS.length)}>Pose: {PREVIEW_ANIMS[animIdx]}</button>
        </div>
        <p className="h-help">Your fragment of the symbol: <strong style={{ color: MARKING_COLORS[a.marking] }}>{MARKINGS[a.marking]}</strong>. It glows on your left hand.</p>
      </div>
      <div className="h-cc-form">
        <label className="h-cc-row wide">
          <span className="h-cc-label">Name</span>
          <input className="h-input" value={a.name} maxLength={22} onChange={(e) => setA({ ...a, name: e.target.value })} />
        </label>
        {row('Skin', 'skin', SKIN_TONES, true)}
        {row('Hair', 'hairStyle', HAIR_STYLES)}
        {row('Hair colour', 'hairColor', HAIR_COLORS, true)}
        {row('Facial hair', 'beard', BEARDS)}
        {row('Glasses', 'glasses', GLASSES)}
        {row('Clothing', 'jacketStyle', JACKET_STYLES)}
        {row('Coat colour', 'jacketColor', CLOTH_COLORS, true)}
        {row('Trousers', 'trouserColor', CLOTH_COLORS, true)}
        {row('Headwear', 'hat', HATS)}
        {row('Mask', 'mask', MASKS)}
        {row('Scar', 'scar', SCARS)}
        {row('Marking', 'marking', MARKINGS)}
        <label className="h-cc-row wide">
          <span className="h-cc-label">Scarf</span>
          <input type="checkbox" checked={a.scarf} onChange={(e) => setA({ ...a, scarf: e.target.checked })} />
        </label>
        <label className="h-cc-row wide">
          <span className="h-cc-label">Backpack</span>
          <input type="checkbox" checked={a.backpack} onChange={(e) => setA({ ...a, backpack: e.target.checked })} />
        </label>
        <div className="h-row">
          <button className="h-btn" onClick={() => onDone({ ...a, name: a.name.trim() || 'Survivor' })}>{doneLabel}</button>
          <button className="h-btn ghost" onClick={onBack}>Back</button>
        </div>
      </div>
    </div>
  )
}
