import { assetUrl } from '../audio/AudioEngine'

export function JumpscareOverlay({ image, reducedMotion }: { image: string; reducedMotion: boolean }) {
  return (
    <div className={`jumpscare ${reducedMotion ? 'jumpscare-soft' : ''}`} aria-hidden="true">
      <img src={assetUrl(image)} alt="" className="jumpscare-image" draggable={false} />
      <div className="jumpscare-noise" />
      <div className="jumpscare-flash" />
    </div>
  )
}
