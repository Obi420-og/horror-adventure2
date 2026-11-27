import type { Settings } from '../game/types'
import { Modal } from './Modal'
import { IconMute, IconSound } from './Icons'

interface SettingsModalProps {
  open: boolean
  settings: Settings
  onChange: (patch: Partial<Settings>) => void
  onClose: () => void
}

function VolumeRow({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string
  value: number
  onChange: (n: number) => void
  disabled?: boolean
}) {
  return (
    <label className={`volume-row ${disabled ? 'is-disabled' : ''}`}>
      <span className="volume-label">
        {label}
        <span className="volume-value">{Math.round(value * 100)}%</span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(value * 100)}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        disabled={disabled}
        aria-label={label}
      />
    </label>
  )
}

export function SettingsModal({ open, settings, onChange, onClose }: SettingsModalProps) {
  return (
    <Modal open={open} onClose={onClose} kicker="The instruments" title="Settings" className="settings-modal">
      <div className="settings">
        <section className="settings-section">
          <div className="settings-section-head">
            <h3>Sound</h3>
            <button className="sound-toggle inline" onClick={() => onChange({ muted: !settings.muted })}>
              {settings.muted ? <IconMute size={16} /> : <IconSound size={16} />}
              {settings.muted ? 'Unmute' : 'Mute all'}
            </button>
          </div>
          <div className={`volume-stack ${settings.muted ? 'muted' : ''}`}>
            <VolumeRow label="Master" value={settings.master} onChange={(master) => onChange({ master })} disabled={settings.muted} />
            <VolumeRow label="Music & ambience" value={settings.music} onChange={(music) => onChange({ music })} disabled={settings.muted} />
            <VolumeRow label="Sound effects" value={settings.sfx} onChange={(sfx) => onChange({ sfx })} disabled={settings.muted} />
          </div>
          <p className="settings-note">Headphones are recommended. The bell is meant to be felt.</p>
        </section>

        <section className="settings-section">
          <div className="settings-section-head">
            <h3>Reading</h3>
          </div>
          <div className="segmented" role="group" aria-label="Prose amount">
            {(['brief', 'full'] as const).map((mode) => (
              <button
                key={mode}
                className={settings.prose === mode ? 'active' : ''}
                onClick={() => onChange({ prose: mode })}
              >
                {mode === 'brief' ? 'Brief' : 'Full'}
              </button>
            ))}
          </div>
          <p className="settings-note">Brief shows the opening of each scene. Use “Read the rest” whenever you want the whole passage.</p>
          <div className="segmented" role="group" aria-label="Text size">
            {(['normal', 'large', 'huge'] as const).map((size) => (
              <button
                key={size}
                className={settings.textSize === size ? 'active' : ''}
                onClick={() => onChange({ textSize: size })}
              >
                {size === 'normal' ? 'Normal' : size === 'large' ? 'Large' : 'Largest'}
              </button>
            ))}
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section-head">
            <h3>Accessibility</h3>
          </div>
          <label className="toggle-row">
            <span>
              Jumpscares
              <small>Sudden flashes and loud stingers. Turn off for a quieter night.</small>
            </span>
            <input
              type="checkbox"
              checked={settings.jumpscares}
              onChange={(e) => onChange({ jumpscares: e.target.checked })}
            />
          </label>
          <label className="toggle-row">
            <span>
              Reduced motion
              <small>Disables heavy pulses and gives chases more time.</small>
            </span>
            <input
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) => onChange({ reducedMotion: e.target.checked })}
            />
          </label>
          <label className="toggle-row">
            <span>
              High contrast
              <small>Stronger text backing and fewer background distractions.</small>
            </span>
            <input
              type="checkbox"
              checked={settings.highContrast}
              onChange={(e) => onChange({ highContrast: e.target.checked })}
            />
          </label>
        </section>

        <div className="settings-footer">
          <p>Settings are remembered on this device.</p>
          <button className="ritual-button small" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </Modal>
  )
}
