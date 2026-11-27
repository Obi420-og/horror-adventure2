import { useEffect, useState } from 'react'
import { INTRO } from '../content/story'
import { assetUrl, audio } from '../../audio/AudioEngine'

/** The opening: four painted plates, a few lines each. Click, Space or Enter to advance. */
export function Intro({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0)
  const [line, setLine] = useState(0)
  const slide = INTRO[i]

  const next = () => {
    if (line < slide.lines.length - 1) {
      setLine(line + 1)
      return
    }
    if (i < INTRO.length - 1) {
      setI(i + 1)
      setLine(0)
      audio.playSfx('page', 0.4)
    } else onDone()
  }

  // Lines reveal on their own, slowly.
  useEffect(() => {
    if (line >= slide.lines.length - 1) return
    const t = window.setTimeout(() => setLine((l) => Math.min(slide.lines.length - 1, l + 1)), 3200)
    return () => window.clearTimeout(t)
  }, [i, line, slide.lines.length])

  useEffect(() => {
    audio.playMusic('hush-night', true)
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault()
        next()
      }
      if (e.code === 'Escape') onDone()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="h-intro" onClick={next} role="dialog" aria-label="Prologue">
      {INTRO.map((s, k) => (
        <img key={s.image} src={assetUrl(s.image)} alt="" className={`h-intro-img${k === i ? ' on' : ''}`} />
      ))}
      <div className="h-intro-shade" />
      <div className="h-intro-text" key={i}>
        {slide.lines.map((l, k) => (
          <p key={k} className={k <= line ? 'on' : ''}>{l}</p>
        ))}
      </div>
      <div className="h-intro-foot">
        <span>{i + 1} / {INTRO.length}</span>
        <button className="h-btn ghost small" onClick={(e) => { e.stopPropagation(); onDone() }}>Skip</button>
        <button className="h-btn small" onClick={(e) => { e.stopPropagation(); next() }}>{i === INTRO.length - 1 && line === slide.lines.length - 1 ? 'Wake up' : 'Continue'}</button>
      </div>
    </div>
  )
}
