import { useEffect, useState } from 'react'
import type { GameState } from '../game/types'
import { getScene } from '../game/engine'
import { Modal } from './Modal'

interface MenuProps {
  open: boolean
  state: GameState
  onClose: () => void
  onJournal: () => void
  onSettings: () => void
  onTitle: () => void
  onRestart: () => void
}

export function Menu({ open, state, onClose, onJournal, onSettings, onTitle, onRestart }: MenuProps) {
  const [confirmRestart, setConfirmRestart] = useState(false)
  const scene = getScene(state.sceneId)

  useEffect(() => {
    if (!open) setConfirmRestart(false)
  }, [open])

  return (
    <Modal open={open} onClose={onClose} kicker={`${scene?.chapter ?? 'Ashfall'} · paused`} title="The night waits" className="menu-modal">
      <div className="pause-menu">
        <p className="pause-location">{scene?.location}</p>
        <p className="pause-flavor">Nothing moves while you are here. The bell is patient.</p>
        <div className="pause-actions">
          <button className="pause-item" onClick={onClose}>
            <span>Return</span>
            <span className="pause-key">Esc</span>
          </button>
          <button className="pause-item" onClick={onJournal}>
            <span>Journal &amp; ledger</span>
            <span className="pause-key">J</span>
          </button>
          <button className="pause-item" onClick={onSettings}>
            <span>Sound &amp; text</span>
            <span className="pause-key">S</span>
          </button>
          <button className="pause-item" onClick={onTitle}>
            <span>Save and return to title</span>
            <span className="pause-key">↩</span>
          </button>
        </div>
        <div className="pause-danger">
          {!confirmRestart ? (
            <button className="text-button danger" onClick={() => setConfirmRestart(true)}>
              Abandon this descent and begin again
            </button>
          ) : (
            <div className="confirm-restart">
              <p>This will erase the current night. The endings you have already witnessed will remain.</p>
              <div>
                <button className="ritual-button small danger" onClick={onRestart}>
                  Yes. Begin again.
                </button>
                <button className="text-button" onClick={() => setConfirmRestart(false)}>
                  Keep going
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
