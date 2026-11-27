import type { GameState, Scene, Settings, StoryId } from '../game/types'
import { SHARDS } from '../game/types'
import { CrossfadeBackground } from './CrossfadeBackground'
import { Atmosphere } from './Atmosphere'
import { Prose } from './Prose'
import { IconArrow, IconBell, IconMute, IconSound } from './Icons'
import { STORIES } from '../game/stories'
import { getStoryEndings } from '../game/scenes'

interface EndingScreenProps {
  scene: Scene
  state: GameState
  settings: Settings
  storyId: StoryId
  endingsCount: number
  onTitle: () => void
  onRestart: () => void
  onEndings: () => void
  onToggleSound: () => void
}

export function EndingScreen({ scene, state, settings, storyId, endingsCount, onTitle, onRestart, onEndings, onToggleSound }: EndingScreenProps) {
  const ending = scene.ending!
  const story = STORIES[storyId]
  const total = getStoryEndings(storyId).length
  const shards = SHARDS.filter((s) => state.items.includes(s)).length
  const duration = Math.max(1, Math.round((state.updatedAt - state.startedAt) / 60000))
  const toRoman = (n: number) => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][n - 1] ?? String(n)

  return (
    <main className={`ending-screen tone-${ending.tone}`}>
      <CrossfadeBackground src={ending.image} reducedMotion={settings.reducedMotion} />
      <Atmosphere area="ashfall" phase="dusk" reducedMotion={settings.reducedMotion} />
      <div className="ending-topbar">
        <span className="hud-brand">
          <IconBell size={15} /> Ashfall
        </span>
        <span className="ending-index">Ending {ending.numeral} of {toRoman(total)} · {story.title}</span>
        <span className="ending-count">{endingsCount} of {total} witnessed</span>
        <button className="icon-button ending-sound" onClick={onToggleSound} aria-label={settings.muted ? 'Turn sound on' : 'Mute sound'}>
          {settings.muted ? <IconMute size={17} /> : <IconSound size={17} />}
        </button>
      </div>

      <div className="ending-scroll">
        <article className="ending-main">
          <p className="kicker">An ending</p>
          <h1 className="ending-title">{ending.title}</h1>
          <p className="ending-subtitle">{ending.subtitle}</p>
          <div className="ending-quote">
            <span className="quote-mark">“</span>
            {ending.quote}
          </div>

          <Prose paragraphs={[...scene.text, ...(scene.conditional ?? []).filter((c) => hasReq(c.req, state)).map((c) => c.text)]} className="ending-prose" />

          <section className="ending-summary" aria-label="The shape of your night">
            <div className="summary-block">
              <span className="summary-label">Resolve</span>
              <span className="summary-value">{state.stats.resolve}</span>
            </div>
            <div className="summary-block">
              <span className="summary-label">Clarity</span>
              <span className="summary-value">{state.stats.clarity}</span>
            </div>
            <div className="summary-block">
              <span className="summary-label">Mark</span>
              <span className="summary-value">{state.stats.mark}</span>
            </div>
            <div className="summary-block">
              <span className="summary-label">{storyId === 'bell' ? 'Splinters' : 'Memories'}</span>
              <span className="summary-value">{storyId === 'bell' ? `${shards}/4` : state.lore.length}</span>
            </div>
            <div className="summary-block">
              <span className="summary-label">Night</span>
              <span className="summary-value">{duration} min</span>
            </div>
          </section>

          <details className="ending-ledger">
            <summary>
              <span>The Ledger</span>
              <span className="ledger-count">{state.ledger.length} remembered things</span>
            </summary>
            <ol className="ledger-list">
              {state.ledger.map((entry, i) => (
                <li key={entry.id}>
                  <span className="ledger-index">{String(i + 1).padStart(2, '0')}</span>
                  <span>{entry.text}</span>
                </li>
              ))}
              {state.ledger.length === 0 && <li className="ledger-empty">You left no mark on the night.</li>}
            </ol>
          </details>

          <div className="ending-actions">
            <button className="ritual-button" onClick={onRestart}>
              <span>Begin again</span>
              <IconArrow size={18} />
            </button>
            <button className="text-button" onClick={onEndings}>
              Witnessed endings <span className="menu-note">{endingsCount} / {total}</span>
            </button>
            <button className="text-button" onClick={onTitle}>
              Return to the shore
            </button>
          </div>
          <p className="ending-colophon">
            {story.title.toUpperCase()} · Every choice is remembered.
          </p>
        </article>
      </div>
    </main>
  )
}

import { hasRequirement } from '../game/engine'
function hasReq(req: Parameters<typeof hasRequirement>[0], state: GameState) {
  return hasRequirement(req, state)
}
