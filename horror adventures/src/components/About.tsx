import { Modal } from './Modal'

interface AboutProps {
  open: boolean
  onClose: () => void
}

export function About({ open, onClose }: AboutProps) {
  return (
    <Modal open={open} onClose={onClose} kicker="A note from the shore" title="About this night" className="about-modal">
      <div className="about">
        <p className="about-lede">
          <em>Ashfall County</em> is an anthology of three folk-horror choice stories: The Bell of Ashfall, The Salt Wife, and The Hush. Timed chases, hidden scares, and every choice written into a ledger that follows you to the end.
        </p>
        <div className="about-grid">
          <div>
            <h3>How to play</h3>
            <ul>
              <li>Read. Choose. Live with it.</li>
              <li>Resolve is your nerve. Clarity is your grip. Mark is how much the dark has noticed you.</li>
              <li>Locked choices tell you what you lack, not what you should have done.</li>
              <li>Your night saves automatically. Settings are kept on this device.</li>
            </ul>
          </div>
          <div>
            <h3>Made of</h3>
            <ul>
              <li>Hand-painted procedural backgrounds, rendered offline.</li>
              <li>An original synthesised score — no samples, no library music.</li>
              <li>React, TypeScript, and the browser's own audio engine.</li>
              <li>No accounts. No analytics. No second screen.</li>
            </ul>
          </div>
        </div>
        <p className="about-quote">“A bell is a list of names that has learned to speak.”</p>
        <p className="about-small">
          This is a work of fiction. Ashfall is not a real town. If the story stays with you, that is the bell doing its job.
        </p>
        <div className="about-actions">
          <button className="ritual-button small" onClick={onClose}>
            Back to the shore
          </button>
        </div>
      </div>
    </Modal>
  )
}
