import type { GameState, Settings, StoryId } from '../game/types'
import { STORY_LIST } from '../game/stories'
import { getStoryEndings } from '../game/scenes'
import { assetUrl } from '../audio/AudioEngine'
import { CrossfadeBackground } from './CrossfadeBackground'
import { Atmosphere } from './Atmosphere'
import { IconSound, IconMute } from './Icons'

interface TitleScreenProps {
  saves: Partial<Record<StoryId, GameState>>
  endings: string[]
  settings: Settings
  onBegin: (storyId: StoryId) => void
  onContinue: (storyId: StoryId) => void
  onEndings: (storyId: StoryId) => void
  onSettings: () => void
  onContent: () => void
  onAbout: () => void
  onToggleSound: () => void
  onHollow: () => void
}

export function TitleScreen({
  saves,
  endings,
  settings,
  onBegin,
  onContinue,
  onEndings,
  onSettings,
  onContent,
  onAbout,
  onToggleSound,
  onHollow,
}: TitleScreenProps) {
  return (
    <main className="title-screen">
      <CrossfadeBackground src="/assets/img/title.jpg" reducedMotion={settings.reducedMotion} />
      <Atmosphere area="ashfall" phase="dusk" reducedMotion={settings.reducedMotion} />
      <div className="title-top">
        <span className="title-mark">
          <span className="title-mark-dot" /> Sable County · 7:13
        </span>
        <button className="sound-toggle" onClick={onToggleSound} aria-label={settings.muted ? 'Turn sound on' : 'Mute sound'}>
          {settings.muted ? <IconMute size={18} /> : <IconSound size={18} />}
          <span>{settings.muted ? 'Sound off' : 'Sound on'}</span>
        </button>
      </div>

      <div className="title-content title-anthology">
        <div className="title-heading-block">
          <p className="title-kicker">Three nights of folk horror</p>
          <h1 className="game-title anthology-title">
            <span className="title-line">Ashfall</span>
            <span className="title-line title-line-2">County</span>
          </h1>
          <p className="title-tagline">Three stories. Three nights. Every choice is remembered.</p>
        </div>

        <div className="story-select" aria-label="Choose a story">
          {STORY_LIST.map((story) => {
            const storyEndings = getStoryEndings(story.id)
            const witnessed = storyEndings.filter((ending) => endings.includes(`${story.id}:${ending.id}`)).length
            const save = saves[story.id]
            return (
              <article key={story.id} className={`story-card story-accent-${story.accent}`}>
                <div className="story-card-image">
                  <img src={assetUrl(story.cover)} alt="" draggable={false} />
                  <span className="story-numeral">{story.numeral}</span>
                  <span className="story-tags">{story.tags}</span>
                </div>
                <div className="story-card-body">
                  <p className="story-subtitle">{story.subtitle}</p>
                  <h2>{story.title}</h2>
                  <p className="story-description">{story.description}</p>
                  <div className="story-meta">
                    <span>{story.time}</span>
                    <span>{save ? 'Night in progress' : 'No night started'}</span>
                  </div>
                  <div className="story-progress" aria-label={`${witnessed} of ${storyEndings.length} endings witnessed`}>
                    {storyEndings.map((ending) => (
                      <i key={ending.id} className={endings.includes(`${story.id}:${ending.id}`) ? 'on' : ''} />
                    ))}
                    <span>{witnessed}/{storyEndings.length} endings</span>
                  </div>
                  <div className="story-actions">
                    <button className="ritual-button small" onClick={() => onBegin(story.id)}>
                      {save ? 'Begin again' : 'Begin'}
                    </button>
                    <button className="text-button" onClick={() => onContinue(story.id)} disabled={!save}>
                      Continue
                    </button>
                    <button className="text-button story-endings-button" onClick={() => onEndings(story.id)}>
                      Endings
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>

        <article className="hollow-card" aria-label="The Hollow">
          <div className="hollow-card-text">
            <p className="story-subtitle">New · real-time survival horror · Chapter I playable</p>
            <h2>The Hollow</h2>
            <p className="story-description">
              Wake beneath Ashen Vale with a symbol carved into your skin. Scavenge, craft, build a settlement around the Hearth,
              hold it through the night, and keep your mind together while the dark tries to wear you.
            </p>
          </div>
          <button className="ritual-button small" onClick={onHollow}>
            Enter The Hollow
          </button>
        </article>

        <nav className="title-menu-secondary anthology-secondary" aria-label="More">
          <button onClick={onSettings}>Settings</button>
          <span aria-hidden="true">·</span>
          <button onClick={onContent}>Content guidance</button>
          <span aria-hidden="true">·</span>
          <button onClick={onAbout}>About</button>
        </nav>
      </div>

      <div className="title-footer">
        <div className="title-footer-left">
          <p className="title-footer-line">Every night, something answers the bell.</p>
          <p className="title-footer-small">Headphones recommended. Jumpscares can be disabled in Settings.</p>
        </div>
        <div className="title-clock" aria-hidden="true">
          <span className="clock-time">7:13</span>
          <span className="clock-caption">the hour that does not move</span>
        </div>
      </div>
      <div className="title-border" aria-hidden="true" />
    </main>
  )
}
