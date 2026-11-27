import type { Scene, Settings } from '../game/types'
import { CrossfadeBackground } from './CrossfadeBackground'
import { Atmosphere } from './Atmosphere'
import { Prose } from './Prose'
import { IconBell, IconMute, IconSound } from './Icons'

interface BellScreenProps {
  scene: Scene
  settings: Settings
  onContinue: () => void
  onToggleSound: () => void
}

const ROMAN: Record<number, string> = { 1: 'I', 2: 'II', 3: 'III', 13: 'XIII' }

function titleFor(n?: number) {
  if (n === 13) return 'The Thirteenth Toll'
  if (n === 1) return 'The First Toll'
  if (n === 2) return 'The Second Toll'
  if (n === 3) return 'The Third Toll'
  return 'The Bell Rings'
}

export function BellScreen({ scene, settings, onContinue, onToggleSound }: BellScreenProps) {
  const n = scene.bell ?? 1
  return (
    <main className="bell-screen">
      <CrossfadeBackground src={scene.image} night reducedMotion={settings.reducedMotion} className="bell-bg" />
      <Atmosphere area={scene.area} phase="night" night reducedMotion={settings.reducedMotion} />
      <button className="bell-sound icon-button" onClick={onToggleSound} aria-label={settings.muted ? 'Turn sound on' : 'Mute sound'}>
        {settings.muted ? <IconMute size={18} /> : <IconSound size={18} />}
      </button>
      <div className="bell-overlay" aria-hidden="true">
        <span className="bell-ring bell-ring-1" />
        <span className="bell-ring bell-ring-2" />
        <span className="bell-ring bell-ring-3" />
      </div>

      <div className="bell-content">
        <div className="bell-numeral" aria-hidden="true">
          {ROMAN[n] ?? n}
        </div>
        <p className="kicker bell-kicker">Ashfall · 7:13</p>
        <h1 className="bell-title">{titleFor(n)}</h1>
        <div className="bell-rule" aria-hidden="true">
          <span /> <IconBell size={16} /> <span />
        </div>
        <Prose paragraphs={scene.text} className="bell-text" />
        <button className="ritual-button" onClick={onContinue}>
          <span>{n === 13 ? 'Go down to the water' : 'Go on into the dark'}</span>
          <span className="ritual-arrow">→</span>
        </button>
        <p className="bell-hint">
          {n === 13 ? 'There is no hour after this one.' : 'The night is heavier now. Listen for it.'}
        </p>
      </div>
    </main>
  )
}
