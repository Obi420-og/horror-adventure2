import { Modal } from './Modal'

interface ContentWarningProps {
  open: boolean
  begin: boolean
  hasSave?: boolean
  onClose: () => void
  onAccept: () => void
}

export function ContentWarning({ open, begin, hasSave, onClose, onAccept }: ContentWarningProps) {
  return (
    <Modal open={open} onClose={onClose} kicker="Content guidance" title="Before you go down" className="warning-modal">
      <div className="warning">
        <p className="warning-lede">
          <em>Ashfall County</em> is an anthology of three folk-horror stories: a drowned town, a sea that returns faces, and a radio station where the dead frequency learns your voice.
        </p>
        <div className="warning-grid">
          <div>
            <h3>It contains</h3>
            <ul>
              <li>Drowning and the deaths of children</li>
              <li>Grief, guilt, and psychological distress</li>
              <li>Body horror and medical imagery</li>
              <li>Self-sacrifice and suicidal ideation</li>
              <li>Religious and folk-horror imagery</li>
              <li>Sudden jumpscares: flashes, loud stingers, and monsters</li>
            </ul>
          </div>
          <div>
            <h3>You are in control</h3>
            <ul>
              <li>Jumpscares can be turned off in Settings</li>
              <li>Reduced motion softens chases</li>
              <li>There is no timer outside the chase scenes</li>
            </ul>
          </div>
        </div>
        <p className="warning-note">
          The chase scenes are timed and contain sudden monster scares. You can disable jumpscares and soften chases in Settings at any time. There is no timer anywhere else. Sound begins after your first click.
        </p>
        {begin && hasSave && (
          <p className="warning-save">A night is already saved in this browser. Beginning again will overwrite it.</p>
        )}
        <div className="warning-actions">
          <button className="ritual-button" onClick={begin ? onAccept : onClose}>
            {begin ? 'I understand — enter Ashfall County' : 'Back to the shore'}
          </button>
          {begin && (
            <button className="text-button" onClick={onClose}>
              Not tonight
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
