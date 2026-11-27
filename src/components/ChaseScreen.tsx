import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Scene, Settings } from '../game/types'
import { assetUrl, audio } from '../audio/AudioEngine'
import { CrossfadeBackground } from './CrossfadeBackground'
import { Atmosphere } from './Atmosphere'
import { JumpscareOverlay } from './JumpscareOverlay'
import { IconBell, IconMute, IconSound } from './Icons'

interface ChaseScreenProps {
  scene: Scene
  settings: Settings
  onResolve: (escaped: boolean) => void
  onToggleSound: () => void
}

type Phase = 'intro' | 'running' | 'scare' | 'done'

export function ChaseScreen({ scene, settings, onResolve, onToggleSound }: ChaseScreenProps) {
  const chase = scene.chase!
  const seconds = chase.seconds * (settings.reducedMotion ? 1.6 : 1)
  const maxStrikes = settings.reducedMotion ? 3 : 2
  const [phase, setPhase] = useState<Phase>('intro')
  const [roundIndex, setRoundIndex] = useState(0)
  const [strikes, setStrikes] = useState(0)
  const [timeLeft, setTimeLeft] = useState(seconds)
  const [scareKey, setScareKey] = useState(0)
  const [feedback, setFeedback] = useState<string | null>(null)
  const stateRef = useRef({ phase, roundIndex, strikes })
  stateRef.current = { phase, roundIndex, strikes }
  const deadline = useRef<number>(0)
  const tick = useRef<number | null>(null)
  const scareTimer = useRef<number | null>(null)
  const locked = useRef(false)

  const finish = useCallback(
    (escaped: boolean) => {
      if (stateRef.current.phase === 'done') return
      locked.current = true
      setPhase('done')
      if (tick.current) window.clearInterval(tick.current)
      if (escaped) {
        audio.playSfx('click', 0.5)
        window.setTimeout(() => onResolve(true), 620)
      } else {
        audio.playSfx('stinger', 0.55)
        window.setTimeout(() => onResolve(false), 900)
      }
    },
    [onResolve],
  )

  const runRound = useCallback(
    (index: number) => {
      locked.current = false
      setRoundIndex(index)
      setTimeLeft(seconds)
      deadline.current = performance.now() + seconds * 1000
      setPhase('running')
      setFeedback(null)
    },
    [seconds],
  )

  const handleWrong = useCallback(() => {
    if (stateRef.current.phase !== 'running' || locked.current) return
    locked.current = true
    setPhase('scare')
    if (tick.current) window.clearInterval(tick.current)
    const nextStrikes = stateRef.current.strikes + 1
    setStrikes(nextStrikes)
    setScareKey((k) => k + 1)
    setFeedback('It has you.')
    if (settings.jumpscares) {
      audio.playSfx('scare', 0.9)
    } else {
      audio.playSfx('whisper', 0.5)
    }
    const isLastRound = stateRef.current.roundIndex >= chase.rounds.length - 1
    if (scareTimer.current) window.clearTimeout(scareTimer.current)
    scareTimer.current = window.setTimeout(() => {
      if (nextStrikes >= maxStrikes || isLastRound) {
        finish(false)
      } else {
        runRound(stateRef.current.roundIndex + 1)
      }
    }, settings.jumpscares ? 1150 : 700)
  }, [chase.rounds.length, settings.jumpscares, maxStrikes, finish, runRound])

  const choose = useCallback(
    (optionIndex: number) => {
      if (stateRef.current.phase !== 'running' || locked.current) return
      const round = chase.rounds[stateRef.current.roundIndex]
      const option = round?.options[optionIndex]
      if (!option) return
      if (option.correct) {
        if (locked.current) return
        locked.current = true
        audio.playSfx('click', 0.4)
        setFeedback('Keep moving.')
        if (stateRef.current.roundIndex >= chase.rounds.length - 1) {
          finish(true)
        } else {
          window.setTimeout(() => runRound(stateRef.current.roundIndex + 1), 260)
        }
      } else {
        handleWrong()
      }
    },
    [chase.rounds, finish, handleWrong, runRound],
  )

  const start = useCallback(() => {
    audio.setTension(10)
    runRound(0)
  }, [runRound])

  useEffect(() => {
    if (phase !== 'running') return
    const interval = window.setInterval(() => {
      const left = Math.max(0, (deadline.current - performance.now()) / 1000)
      setTimeLeft(left)
      if (left <= 0) {
        handleWrong()
      }
    }, 80)
    tick.current = interval
    return () => window.clearInterval(interval)
  }, [phase, handleWrong])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (phase !== 'running') return
      const n = Number(event.key)
      if (n >= 1 && n <= 3) {
        event.preventDefault()
        choose(n - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, choose])

  useEffect(() => {
    audio.setTension(10)
    return () => {
      if (tick.current) window.clearInterval(tick.current)
      if (scareTimer.current) window.clearTimeout(scareTimer.current)
      audio.setTension(0)
    }
  }, [])

  const round = chase.rounds[roundIndex]
  const danger = timeLeft < 2.2
  const progress = useMemo(() => Math.max(0, Math.min(1, timeLeft / seconds)), [timeLeft, seconds])

  return (
    <main className={`chase-screen ${danger ? 'is-danger' : ''} ${settings.reducedMotion ? 'chase-soft' : ''}`}>
      <CrossfadeBackground src={scene.image} night reducedMotion={settings.reducedMotion} />
      <Atmosphere area={scene.area} phase="night" night reducedMotion={settings.reducedMotion} />
      <img
        className={`chase-monster strikes-${strikes}`}
        src={assetUrl(chase.image)}
        alt=""
        draggable={false}
        aria-hidden="true"
      />
      <div className="chase-vignette" />
      <div className="chase-noise" />
      {settings.jumpscares && phase === 'scare' && <JumpscareOverlay key={scareKey} image={chase.image} reducedMotion={settings.reducedMotion} />}

      <header className="chase-hud">
        <span className="hud-brand"><IconBell size={15} /> {chase.monster}</span>
        <span className="chase-round">RUN · {Math.min(roundIndex + 1, chase.rounds.length)} / {chase.rounds.length}</span>
        <button className="icon-button" onClick={onToggleSound} aria-label={settings.muted ? 'Turn sound on' : 'Mute sound'}>
          {settings.muted ? <IconMute size={18} /> : <IconSound size={18} />}
        </button>
      </header>

      {phase === 'intro' && (
        <section className="chase-intro">
          <p className="kicker">Don’t look back</p>
          <h1 className="chase-title">RUN.</h1>
          <p className="chase-intro-text">{chase.intro}</p>
          <button className="ritual-button" onClick={start}>Run</button>
          <p className="chase-hint">Choose fast. The wrong door is a mouth.</p>
        </section>
      )}

      {phase === 'scare' && !settings.jumpscares && (
        <section className="chase-scared">
          <p className="kicker">It has your scent</p>
          <h1>MOVE.</h1>
        </section>
      )}

      {phase === 'running' && round && (
        <section className="chase-content" aria-live="polite">
          <div className="chase-topline">
            <span>{feedback ?? 'It is behind you.'}</span>
            <span className="chase-timer-text">{timeLeft.toFixed(1)}s</span>
          </div>
          <div className="chase-timer"><span style={{ width: `${progress * 100}%` }} /></div>
          <h1 className="chase-prompt">{round.prompt}</h1>
          <div className="chase-options">
            {round.options.map((option, i) => (
              <button key={option.label} className="chase-option" onClick={() => choose(i)}>
                <span>{i + 1}</span>
                {option.label}
              </button>
            ))}
          </div>
          <div className="chase-strikes" aria-label={`${strikes} of ${maxStrikes} close calls`}>
            {Array.from({ length: maxStrikes }, (_, i) => (
              <i key={i} className={i < strikes ? 'strike hit' : 'strike'} />
            ))}
          </div>
        </section>
      )}

      {phase === 'done' && (
        <section className="chase-done">
          <p className="kicker">{feedback ?? 'The dark lets go'}</p>
          <h1>{strikes >= maxStrikes ? 'It had you.' : 'You made it.'}</h1>
        </section>
      )}
    </main>
  )
}
