import type { StoryId } from '../game/types'
import { STORY_LIST } from '../game/stories'
import { getStoryEndings } from '../game/scenes'
import { assetUrl } from '../audio/AudioEngine'
import { Modal } from './Modal'

interface EndingsGalleryProps {
  open: boolean
  storyId: StoryId
  endings: string[]
  onClose: () => void
}

export function EndingsGallery({ open, storyId, endings, onClose }: EndingsGalleryProps) {
  const story = STORY_LIST.find((item) => item.id === storyId) ?? STORY_LIST[0]
  const storyEndings = getStoryEndings(storyId)
  const witnessed = storyEndings.filter((ending) => endings.includes(`${storyId}:${ending.id}`)).length
  return (
    <Modal open={open} onClose={onClose} kicker={`${story.numeral} · ${story.title}`} title="Witnessed endings" wide className="endings-modal">
      <div className="endings-gallery">
        <p className="endings-intro">
          {storyEndings.length} ways for this night to end. None of them are the whole truth. The dark remembers which ones you have heard.
        </p>
        <div className="ending-grid">
          {storyEndings.map((ending) => {
            const unlocked = endings.includes(`${storyId}:${ending.id}`)
            return (
              <article key={ending.id} className={`ending-card ${unlocked ? 'unlocked' : 'locked'} tone-${ending.tone}`}>
                {unlocked && <img src={assetUrl(ending.image)} alt="" className="ending-card-bg" />}
                <div className="ending-card-inner">
                  <span className="ending-card-numeral">{ending.numeral}</span>
                  {unlocked ? (
                    <>
                      <h3>{ending.title}</h3>
                      <p>{ending.subtitle}</p>
                      <span className="ending-card-mark">Witnessed</span>
                    </>
                  ) : (
                    <>
                      <h3 className="unremembered">— unremembered —</h3>
                      <p>The dark is still keeping this one.</p>
                      <span className="ending-card-mark">Not yet witnessed</span>
                    </>
                  )}
                </div>
              </article>
            )
          })}
        </div>
        <div className="endings-footer">
          <p>
            {witnessed >= storyEndings.length
              ? 'You have heard every ending this story has. The night has nothing left to show you. It is still there.'
              : `${witnessed} of ${storyEndings.length} endings witnessed. Some choices only reveal their weight on a second night.`}
          </p>
          <button className="ritual-button small" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </Modal>
  )
}
