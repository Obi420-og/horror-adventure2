import { useState } from 'react'

export async function copyRoomCode(code: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(code)
    return true
  } catch {
    return false
  }
}

export function RoomCodeBadge({
  code,
  mode,
  players,
  persistent,
}: {
  code: string
  mode: 'host' | 'client'
  players: number
  persistent: boolean | null
}) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    const ok = await copyRoomCode(code)
    setCopied(ok)
    window.setTimeout(() => setCopied(false), 1600)
  }
  return (
    <button className="hx-room" onClick={copy} title="Copy room code" aria-label={`Copy room code ${code}`}>
      <span className="hx-room-label">{mode === 'host' ? 'Room code' : 'Room'}</span>
      <strong className="hx-room-code">{code}</strong>
      <span className="hx-room-meta">
        {copied ? 'Copied' : 'Copy'} · {players}/4
      </span>
      {mode === 'host' && (
        <span className={`hx-room-store ${persistent ? 'on' : 'off'}`} title={persistent ? 'Saved to Upstash Redis' : 'Relay only — Redis not configured'}>
          {persistent ? 'Redis' : 'Relay'}
        </span>
      )}
    </button>
  )
}

export function RoomCodeNotice({
  code,
  mode,
  players,
  persistent,
  onClose,
}: {
  code: string
  mode: 'host' | 'client'
  players: number
  persistent: boolean | null
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    const ok = await copyRoomCode(code)
    setCopied(ok)
    window.setTimeout(() => setCopied(false), 1800)
  }
  return (
    <section className={`hx-room-notice ${mode}`} role="status" aria-live="polite" aria-label="Room code">
      <button className="hx-room-notice-close" onClick={onClose} aria-label="Close room code">
        ×
      </button>
      <p className="hx-room-notice-kicker">{mode === 'host' ? 'Your co-op room is open' : 'You are in a co-op room'}</p>
      <div className="hx-room-notice-code">{code}</div>
      <p className="hx-room-notice-help">
        Friends choose <strong>Co-op → Online → Join</strong> and enter this code.
      </p>
      <div className="hx-room-notice-actions">
        <button className="h-btn" onClick={copy}>
          {copied ? 'Copied' : 'Copy code'}
        </button>
        <span className={`hx-room-store ${persistent ? 'on' : 'off'}`}>
          {persistent === true
            ? 'Saved to Upstash Redis'
            : persistent === false
              ? 'Relay only — Redis not configured'
              : `${players}/4 connected`}
        </span>
      </div>
      {persistent === false && (
        <p className="hx-room-notice-note">
          The room still works, but it will end when the host disconnects. Add Upstash Redis to the relay to make this code resumable.
        </p>
      )}
    </section>
  )
}
