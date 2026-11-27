import { useState } from 'react'
import { assetUrl } from '../../audio/AudioEngine'
import { ENEMIES } from '../content/enemies'
import { BESTIARY, EGGS, GUIDE_CHAPTERS } from '../content/guide'
import type { World } from '../sim/types'
import { Panel } from './common'

const img = (id: string) => assetUrl(`assets/img/${id}`)

/** The Field Survival Guide: chapters, a bestiary that fills in as you meet things, and secrets. */
export function GuidePanel({ w, onClose, start }: { w: World; onClose: () => void; start?: string }) {
  const [tab, setTab] = useState<'guide' | 'bestiary' | 'secrets'>(start === 'bestiary' ? 'bestiary' : 'guide')
  const chapters = GUIDE_CHAPTERS.filter((c) => !c.needs || w.flags[c.needs])
  const [chapter, setChapter] = useState(start && chapters.some((c) => c.id === start) ? start : chapters[0].id)
  const [beast, setBeast] = useState<string | null>(null)
  const ch = chapters.find((c) => c.id === chapter) ?? chapters[0]
  const ids = Object.keys(BESTIARY)
  const met = ids.filter((id) => w.bestiary.includes(id))
  const sel = beast && w.bestiary.includes(beast) ? BESTIARY[beast] : null
  const secrets = Object.keys(EGGS)
  return (
    <Panel title="Field Survival Guide" onClose={onClose} wide className="h-guide">
      <nav className="h-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'guide'} className={tab === 'guide' ? 'on' : ''} onClick={() => setTab('guide')}>Survival</button>
        <button role="tab" aria-selected={tab === 'bestiary'} className={tab === 'bestiary' ? 'on' : ''} onClick={() => setTab('bestiary')}>Bestiary {met.length}/{ids.length}</button>
        <button role="tab" aria-selected={tab === 'secrets'} className={tab === 'secrets' ? 'on' : ''} onClick={() => setTab('secrets')}>Secrets {secrets.filter((k) => w.flags[`egg_${k}`]).length}/{secrets.length}</button>
      </nav>
      {tab === 'guide' && (
        <div className="h-guide-book">
          <ol className="h-guide-toc">
            {chapters.map((c) => (
              <li key={c.id}><button className={c.id === ch.id ? 'on' : ''} onClick={() => setChapter(c.id)}>{c.title}</button></li>
            ))}
          </ol>
          <article className="h-guide-page">
            {ch.id === GUIDE_CHAPTERS[0].id && <img className="h-guide-art" src={img('field-guide.png')} alt="" />}
            <h3>{ch.title}</h3>
            {ch.body.map((line, i) => <p key={i}>{line}</p>)}
          </article>
        </div>
      )}
      {tab === 'bestiary' && (
        <div className="h-bestiary">
          <div className="h-bestiary-grid">
            {ids.map((id) => {
              const known = w.bestiary.includes(id)
              return (
                <button key={id} className={`h-beast${known ? '' : ' unknown'}${beast === id ? ' on' : ''}`} disabled={!known} onClick={() => setBeast(id)}>
                  {known ? <img src={img(BESTIARY[id].image)} alt="" loading="lazy" /> : <span>?</span>}
                  <em>{known ? BESTIARY[id].title : 'Not yet met'}</em>
                </button>
              )
            })}
          </div>
          {sel ? (
            <article className="h-beast-page">
              <img src={img(sel.image)} alt={sel.title} />
              <div>
                <p className="h-codex-cat">{sel.archetype}</p>
                <h3>{sel.title}</h3>
                <p className="h-beast-lore">{ENEMIES[sel.id]?.lore}</p>
                <dl>
                  <dt>Behaviour</dt><dd>{sel.behaviour}</dd>
                  <dt>Weak to</dt><dd>{sel.weakness}</dd>
                  <dt>Survive it</dt><dd>{sel.tip}</dd>
                </dl>
              </div>
            </article>
          ) : (
            <p className="h-help">{met.length ? 'Choose a creature.' : 'Nothing yet. You will know when you meet one.'}</p>
          )}
        </div>
      )}
      {tab === 'secrets' && (
        <ul className="h-secrets">
          {secrets.map((k) => (
            <li key={k} className={w.flags[`egg_${k}`] ? 'found' : ''}>
              <strong>{w.flags[`egg_${k}`] ? EGGS[k].name : '— undiscovered —'}</strong>
              {w.flags[`egg_${k}`] && <p>{EGGS[k].text}</p>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

/** A short introduction card the first time a creature is met. */
export function MonsterIntro({ id }: { id: string }) {
  const b = BESTIARY[id]
  if (!b) return null
  return (
    <div className="h-intro-card" role="status">
      <img src={img(b.image)} alt="" />
      <div>
        <p className="h-codex-cat">New bestiary entry · {b.archetype}</p>
        <strong>{b.title}</strong>
        <em>{b.intro}</em>
        <span>{b.tip}</span>
      </div>
    </div>
  )
}
