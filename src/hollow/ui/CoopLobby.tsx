import { useEffect, useState } from 'react'
import { PRESETS } from '../content/presets'
import type { Appearance } from '../content/appearance'
import { connectedPads } from '../engine/padinput'
import { DEFAULT_RELAY, lastHostedRoom, savedHostKey } from '../net/session'
import { SpritePreview } from './CharacterCreator'
import { copyRoomCode } from './RoomCode'

export interface LocalSeat {
  pad: number
  appearance: Appearance
}

/** Same-screen co-op seats and online host/join. */
export function CoopLobby({ me, hasSave, onLocal, onHost, onJoin, onBack }: {
  me: Appearance
  hasSave: boolean
  onLocal: (seats: LocalSeat[]) => void
  onHost: (url: string, resume: boolean, onlineRoom?: string) => void
  onJoin: (url: string, code: string) => void
  onBack: () => void
}) {
  const [tab, setTab] = useState<'local' | 'online'>('local')
  const [seats, setSeats] = useState<LocalSeat[]>([])
  const [pads, setPads] = useState<number[]>([])
  const [url, setUrl] = useState(DEFAULT_RELAY)
  const [code, setCode] = useState('')
  const [mine, setMine] = useState(() => lastHostedRoom() ?? '')
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const last = lastHostedRoom()

  const copyLast = async () => {
    if (!last) return
    const ok = await copyRoomCode(last)
    setCopyState(ok ? 'copied' : 'failed')
    window.setTimeout(() => setCopyState('idle'), 1800)
  }

  // Poll gamepads: press A (or Start) to take a seat.
  useEffect(() => {
    let raf = 0
    const prev = new Map<number, boolean>()
    const loop = () => {
      raf = requestAnimationFrame(loop)
      setPads(connectedPads())
      const gp = navigator.getGamepads?.() ?? []
      for (const i of connectedPads()) {
        const pressed = Boolean(gp[i]?.buttons[0]?.pressed || gp[i]?.buttons[9]?.pressed)
        if (pressed && !prev.get(i)) {
          setSeats((cur) => {
            if (cur.some((s) => s.pad === i) || cur.length >= 3) return cur
            const pr = PRESETS[(cur.length + 1) % PRESETS.length]
            return [...cur, { pad: i, appearance: { ...pr.appearance, name: pr.name, preset: pr.id } }]
          })
        }
        prev.set(i, pressed)
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const cycle = (k: number, d: number) => {
    setSeats((cur) => cur.map((s, i) => {
      if (i !== k) return s
      const at = PRESETS.findIndex((p) => p.id === s.appearance.preset)
      const pr = PRESETS[(at + d + PRESETS.length) % PRESETS.length]
      return { ...s, appearance: { ...pr.appearance, name: pr.name, preset: pr.id } }
    }))
  }

  return (
    <div className="h-coop">
      <nav className="h-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'local'} className={tab === 'local' ? 'on' : ''} onClick={() => setTab('local')}>Same screen</button>
        <button role="tab" aria-selected={tab === 'online'} className={tab === 'online' ? 'on' : ''} onClick={() => setTab('online')}>Online</button>
      </nav>
      {tab === 'local' && (
        <div>
          <p className="h-help">Up to four players on one screen. Player 1 uses keyboard and mouse. Others: connect a gamepad and press <kbd>A</kbd> to join. {pads.length ? `${pads.length} gamepad${pads.length > 1 ? 's' : ''} connected.` : 'No gamepads detected yet — press any button on one.'}</p>
          <div className="h-seats">
            <div className="h-seat on">
              <SpritePreview appearance={me} size={110} turn={false} anim="idle" />
              <strong>{me.name}</strong>
              <span>Player 1 · keyboard &amp; mouse</span>
            </div>
            {seats.map((s, i) => (
              <div key={s.pad} className="h-seat on">
                <SpritePreview appearance={s.appearance} size={110} turn={false} anim="idle" />
                <strong>{s.appearance.name}</strong>
                <span>Player {i + 2} · gamepad {s.pad + 1}</span>
                <div className="h-row">
                  <button className="h-arrow" onClick={() => cycle(i, -1)} aria-label="Previous survivor">‹</button>
                  <button className="h-arrow" onClick={() => cycle(i, 1)} aria-label="Next survivor">›</button>
                  <button className="h-btn small ghost" onClick={() => setSeats(seats.filter((_, k) => k !== i))}>Leave</button>
                </div>
              </div>
            ))}
            {Array.from({ length: 3 - seats.length }, (_, i) => (
              <div key={`e${i}`} className="h-seat empty"><span>Press <kbd>A</kbd> on a gamepad</span></div>
            ))}
          </div>
          <div className="h-row">
            <button className="h-btn" disabled={seats.length === 0} onClick={() => onLocal(seats)}>Start with {seats.length + 1} players</button>
            <button className="h-btn ghost" onClick={onBack}>Back</button>
          </div>
        </div>
      )}
      {tab === 'online' && (
        <div className="h-online">
          <p className="h-help">Online co-op runs through a small relay server. Someone runs <code>npm run relay</code> on a machine everyone can reach (your PC on the same network, or a cheap host); then the host opens a campaign and shares the four-letter code. The host’s browser runs the world. With <strong>Upstash Redis</strong> configured on the relay, the room code and world are saved so the campaign can be resumed after a disconnect.</p>
          <label className="h-cc-row wide"><span className="h-cc-label">Relay</span><input className="h-input" value={url} onChange={(e) => setUrl(e.target.value)} spellCheck={false} /></label>
          {last && savedHostKey(last) && (
            <section className="h-online-box h-room-last">
              <h4>Your last room</h4>
              <div className="h-room-last-code">{last}</div>
              <p className="h-help">This is the code you last hosted. Friends join with this code; you can resume hosting it from here.</p>
              <div className="h-row">
                <button className="h-btn" onClick={copyLast}>{copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy failed' : 'Copy code'}</button>
                <button className="h-btn ghost" onClick={() => onHost(url, false, last)}>Resume as host</button>
              </div>
            </section>
          )}
          <section className="h-online-box">
            <h4>Host</h4>
            <p className="h-help">Open your campaign to up to three friends.</p>
            <div className="h-row">
              <button className="h-btn" onClick={() => onHost(url, false)}>Host a new campaign</button>
              <button className="h-btn ghost" disabled={!hasSave} onClick={() => onHost(url, true)}>Host my saved campaign</button>
            </div>
          </section>
          <section className="h-online-box">
            <h4>Resume an online campaign</h4>
            <p className="h-help">If the relay is backed by Upstash Redis, your campaign lives on after you close the tab. Re-open it with its code; friends rejoin with the same code.</p>
            <div className="h-row">
              <input className="h-input code" value={mine} maxLength={4} placeholder="CODE" onChange={(e) => setMine(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
              <button className="h-btn ghost" disabled={mine.length !== 4 || !savedHostKey(mine)} title={mine.length === 4 && !savedHostKey(mine) ? 'This browser did not host that campaign.' : ''} onClick={() => onHost(url, false, mine)}>Resume as host</button>
            </div>
          </section>
          <section className="h-online-box">
            <h4>Join</h4>
            <p className="h-help">You will join as <strong>{me.name}</strong> (change your look under Character).</p>
            <div className="h-row">
              <input className="h-input code" value={code} maxLength={4} placeholder="CODE" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
              <button className="h-btn" disabled={code.length !== 4} onClick={() => onJoin(url, code)}>Join</button>
            </div>
          </section>
          <button className="h-btn ghost" onClick={onBack}>Back</button>
        </div>
      )}
    </div>
  )
}
