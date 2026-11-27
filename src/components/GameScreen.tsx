import { useEffect, useRef, useState } from 'react'
import type { GameState, Scene, Settings, StatKey } from '../game/types'
import { SHARDS } from '../game/types'
import { CrossfadeBackground } from './CrossfadeBackground'
import { Atmosphere } from './Atmosphere'
import { Prose } from './Prose'
import { IconBell, IconBook, IconEye, IconFlame, IconLock, IconMenu, IconMute, IconSound } from './Icons'

interface GameScreenProps {
  state: GameState
  scene: Scene
  settings: Settings
  onChoose: (index: number) => void
  onOpenJournal: () => void
  onOpenMenu: () => void
  onToggleSound: () => void
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

function statIcon(key: StatKey) {
  if (key === 'resolve') return <IconFlame size={14} />
  if (key === 'clarity') return <IconEye size={14} />
  return <IconBell size={14} />
}

function statName(key: StatKey) {
  return key === 'resolve' ? 'Resolve' : key === 'clarity' ? 'Clarity' : 'Mark'
}

function StatMeter({ label, value, stat }: { label: string; value: number; stat: StatKey }) {
  return (
    <div className={`stat stat-${stat}`} title={`${label}: ${value} of 10`}>
      <span className="stat-icon">{statIcon(stat)}</span>
      <span className="stat-label">{label}</span>
      <span className="stat-pips" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <i key={i} className={i < value ? 'pip on' : 'pip'} />
        ))}
      </span>
      <span className="stat-value">{value}</span>
      <span className="sr-only">
        {label}: {value} of 10
      </span>
    </div>
  )
}

function HUD({
  state,
  scene,
  settings,
  onOpenJournal,
  onOpenMenu,
  onToggleSound,
}: Omit<GameScreenProps, 'onChoose'>) {
  const shards = SHARDS.filter((s) => state.items.includes(s)).length
  const phase = scene.phase ?? (scene.area === 'ward' && scene.kind === 'bell' ? 'dusk' : undefined)
  return (
    <header className="hud">
      <div className="hud-left">
        <span className="hud-brand">
          <IconBell size={15} /> Ashfall
        </span>
        <span className="hud-chapter">{scene.chapter ?? 'Ashfall County'}</span>
      </div>
      <div className="hud-center">
        <div className="hud-stats">
          <StatMeter label="Resolve" value={state.stats.resolve} stat="resolve" />
          <StatMeter label="Clarity" value={state.stats.clarity} stat="clarity" />
          <StatMeter label="Mark" value={state.stats.mark} stat="mark" />
        </div>
        {state.storyId === 'bell' && (
          <div className="hud-shards" title={`${shards} of 4 splinters of the bell`}>
            <span className="hud-shards-label">Splinters</span>
            {SHARDS.map((id) => (
              <i key={id} className={state.items.includes(id) ? 'shard on' : 'shard'} />
            ))}
            <span className="hud-shards-count">{shards}/4</span>
          </div>
        )}
      </div>
      <div className="hud-right">
        {phase && <span className={`phase-tag phase-${phase}`}>{phase === 'night' ? 'Night' : 'Dusk'}</span>}
        <button className="icon-button hud-button" onClick={onOpenJournal} aria-label="Open journal">
          <IconBook size={19} />
        </button>
        <button
          className="icon-button hud-button"
          onClick={onToggleSound}
          aria-label={settings.muted ? 'Turn sound on' : 'Mute sound'}
        >
          {settings.muted ? <IconMute size={19} /> : <IconSound size={19} />}
        </button>
        <button className="icon-button hud-button" onClick={onOpenMenu} aria-label="Open menu">
          <IconMenu size={19} />
        </button>
      </div>
    </header>
  )
}

export function GameScreen(props: GameScreenProps) {
  const { state, scene, settings, onChoose, onOpenJournal, onOpenMenu, onToggleSound } = props
  const isNight = scene.phase === 'night'
  const choices = scene.choices ?? []
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [expanded, setExpanded] = useState(settings.prose === 'full')

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
    setExpanded(settings.prose === 'full')
  }, [scene.id, settings.prose])

  const allText = [...scene.text, ...(scene.conditional ?? []).filter((c) => check(c.req, state)).map((c) => c.text)]
  const visibleText = expanded ? allText : allText.slice(0, 1)

  return (
    <main className={`game-screen ${isNight ? 'is-night' : ''} ${settings.highContrast ? 'high-contrast' : ''}`}>
      <CrossfadeBackground
        src={scene.image}
        night={isNight}
        reducedMotion={settings.reducedMotion}
        className={scene.kind === 'bell' ? 'bell-bg' : undefined}
      />
      <Atmosphere area={scene.area} phase={scene.phase} night={isNight} reducedMotion={settings.reducedMotion} />
      <HUD
        state={state}
        scene={scene}
        settings={settings}
        onOpenJournal={onOpenJournal}
        onOpenMenu={onOpenMenu}
        onToggleSound={onToggleSound}
      />

      <section className="scene-shell" key={scene.id}>
        <div className="scene-content">
          <header className="scene-heading">
            <p className="kicker">{scene.chapter}</p>
            <h1 className="scene-location" ref={headingRef} tabIndex={-1}>{scene.location}</h1>
          </header>

          <Prose paragraphs={visibleText} />
          {allText.length > 1 && !expanded && (
            <button className="unfold-button" onClick={() => setExpanded(true)}>
              <span>Read the rest of the scene</span>
              <span aria-hidden="true">↓</span>
            </button>
          )}

          {choices.length > 0 && (
            <div className="choices" role="group" aria-label="What do you do?">
              <p className="choices-prompt">What do you do?</p>
              {choices.map((choice, index) => {
                const locked = !check(choice.req, state)
                const costChips: string[] = []
                if (!locked) {
                  const stats = choice.effects?.stats ?? {}
                  for (const key of ['resolve', 'clarity'] as const) {
                    if ((stats[key] ?? 0) < 0) costChips.push(`− ${statName(key)}`)
                  }
                  if ((stats.mark ?? 0) > 0) costChips.push('The dark notices')
                }
                return (
                  <button
                    key={choice.label}
                    className={`choice choice-${choice.tone ?? 'neutral'} ${locked ? 'is-locked' : ''}`}
                    onClick={() => !locked && onChoose(index)}
                    disabled={locked}
                    aria-disabled={locked}
                  >
                    <span className="choice-num">{ROMAN[index] ?? index + 1}</span>
                    <span className="choice-main">
                      <span className="choice-label">{choice.label}</span>
                      {choice.sub && <span className="choice-sub">{choice.sub}</span>}
                      {locked && (
                        <span className="choice-locked">
                          <IconLock size={12} /> {choice.lockedHint ?? 'Not yet.'}
                        </span>
                      )}
                      {!locked && costChips.length > 0 && (
                        <span className="choice-costs">
                          {costChips.map((cost) => (
                            <span key={cost} className="cost-chip">
                              {cost}
                            </span>
                          ))}
                        </span>
                      )}
                    </span>
                    <span className="choice-arrow" aria-hidden="true">
                      {locked ? '' : '→'}
                    </span>
                  </button>
                )
              })}
            </div>
          )}

          <footer className="scene-footer">
            <span>Every choice is remembered.</span>
            <span className="scene-footer-mark">ASHFALL · 7:13</span>
          </footer>
        </div>
      </section>
    </main>
  )
}

// Local re-export to avoid pulling the engine into every leaf component.
import { hasRequirement } from '../game/engine'
function check(req: Parameters<typeof hasRequirement>[0], state: GameState) {
  return hasRequirement(req, state)
}
