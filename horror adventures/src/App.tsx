import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { GameState, Settings, StatKey, StoryId } from './game/types'
import {
  loadSettings,
  saveSettings,
  saveGame,
  loadGame,
  loadAllSaves,
  clearSave,
  createInitialState,
  enterScene,
  getScene,
  makeChoice,
  continueBell,
  resolveChase,
  markScareSeen,
  getStatDelta,
  loadEndings,
  recordEnding,
} from './game/engine'
import { STORIES } from './game/stories'
import { audio } from './audio/AudioEngine'
import { TitleScreen } from './components/TitleScreen'
import { GameScreen } from './components/GameScreen'
import { BellScreen } from './components/BellScreen'
import { ChaseScreen } from './components/ChaseScreen'
import { EndingScreen } from './components/EndingScreen'
import { JumpscareOverlay } from './components/JumpscareOverlay'
import { Journal } from './components/Journal'
import { SettingsModal } from './components/SettingsModal'
import { Menu } from './components/Menu'
import { ContentWarning } from './components/ContentWarning'
import { EndingsGallery } from './components/EndingsGallery'
import { About } from './components/About'

// The Hollow is a separate real-time game; load it only when it is opened.
const HollowApp = lazy(() => import('./hollow/ui/HollowApp').then((m) => ({ default: m.HollowApp })))

type ModalName = 'journal' | 'settings' | 'menu' | 'endings' | 'about' | null

const STAT_LABEL: Record<StatKey, string> = { resolve: 'Resolve', clarity: 'Clarity', mark: 'Mark' }

export default function App() {
  const [settings, setSettings] = useState<Settings>(() => loadSettings())
  const [mode, setMode] = useState<'title' | 'game' | 'hollow'>('hollow')
  const [state, setState] = useState<GameState | null>(null)
  const [saves, setSaves] = useState<Partial<Record<StoryId, GameState>>>(() => loadAllSaves())
  const [endings, setEndings] = useState<string[]>(() => loadEndings())
  const [modal, setModal] = useState<ModalName>(null)
  const [galleryStory, setGalleryStory] = useState<StoryId>('bell')
  const [warningOpen, setWarningOpen] = useState(false)
  const [warningBegin, setWarningBegin] = useState(true)
  const [warningStory, setWarningStory] = useState<StoryId>('bell')
  const [toast, setToast] = useState<{ id: number; text: string; sub?: string } | null>(null)
  const [scare, setScare] = useState<{ key: number; image: string } | null>(null)
  const toastTimer = useRef<number | null>(null)
  const stateRef = useRef<GameState | null>(null)
  const recordedEnding = useRef<string | null>(null)

  const scene = state ? getScene(state.sceneId) : null
  const story = state ? STORIES[state.storyId] : null

  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    audio.setSettings(settings)
    saveSettings(settings)
    const root = document.documentElement
    root.dataset.textSize = settings.textSize
    root.classList.toggle('reduced-motion', settings.reducedMotion)
    root.classList.toggle('high-contrast', settings.highContrast)
  }, [settings])

  useEffect(() => {
    audio.setSettings(settings)
    if (mode === 'title') {
      audio.playMusic('theme-title', true)
      audio.setTension(0)
      document.title = 'Ashfall County — Three Nights of Folk Horror'
      return
    }
    if (!scene) return
    audio.playMusic(scene.music, !(scene.music ?? '').startsWith('ending-'))
    audio.setTension(scene.kind === 'chase' ? 10 : scene.tension ?? 0)
    document.title = `${scene.location} — ${STORIES[state!.storyId].title}`
  }, [mode, scene?.id, settings.master, settings.music, settings.sfx, settings.muted])

  // The bell itself, on every threshold.
  useEffect(() => {
    if (!scene || scene.kind !== 'bell') return
    audio.setTension(0)
    const timer = window.setTimeout(() => {
      audio.playSfx('bell-toll', 0.9)
      window.setTimeout(() => audio.playSfx('whisper', 0.35), 4200)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [scene?.id, scene?.kind])

  // A final bell crack for the Ashfall story.
  useEffect(() => {
    if (scene?.id !== 'finale') return
    const timer = window.setTimeout(() => audio.playSfx('bell-crack', 0.65), 350)
    return () => window.clearTimeout(timer)
  }, [scene?.id])

  // Hidden scares fire once per save.
  useEffect(() => {
    if (mode !== 'game' || !state || !scene?.jumpscare || !settings.jumpscares) return
    if (state.flags[scene.jumpscare.flag]) return
    const config = scene.jumpscare
    const timer = window.setTimeout(() => {
      setScare({ key: Date.now(), image: config.image })
      audio.playSfx(config.sound ?? 'scare', 0.9)
      setState((prev) => (prev ? markScareSeen(prev, config.flag) : prev))
    }, 280)
    return () => window.clearTimeout(timer)
  }, [mode, scene?.id, settings.jumpscares])

  useEffect(() => {
    if (!scare) return
    const timer = window.setTimeout(() => setScare(null), settings.reducedMotion ? 700 : 1150)
    return () => window.clearTimeout(timer)
  }, [scare?.key, settings.reducedMotion])

  // Toasts belong to the scene that caused them, not to thresholds or endings.
  useEffect(() => {
    if (scene?.kind === 'bell' || scene?.kind === 'ending' || scene?.kind === 'chase') setToast(null)
  }, [scene?.id, scene?.kind])

  // A finished night is remembered outside the save file.
  useEffect(() => {
    if (!scene || scene.kind !== 'ending' || !scene.ending || !state) return
    const key = `${state.storyId}:${scene.ending.id}`
    if (recordedEnding.current === key) return
    recordedEnding.current = key
    const next = recordEnding(state.storyId, scene.ending.id)
    setEndings(next)
    clearSave(state.storyId)
    setSaves((prev) => {
      const copy = { ...prev }
      delete copy[state.storyId]
      return copy
    })
  }, [scene?.id, scene?.kind, scene?.ending, state])

  useEffect(() => {
    const beforeUnload = () => {
      const current = stateRef.current
      if (current && !current.endingId) saveGame(current)
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [])

  const toggleSound = useCallback(() => {
    setSettings((prev) => {
      if (prev.muted) audio.playSfx('click', 0.4)
      return { ...prev, muted: !prev.muted }
    })
  }, [])

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => ({ ...prev, ...patch }))
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || mode !== 'game' || warningOpen || modal) return
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (event.key === 'm' || event.key === 'M') {
        toggleSound()
        return
      }
      if (scene?.kind === 'chase') return
      if (event.key === 'j' || event.key === 'J') {
        setModal('journal')
      } else if (event.key === 's' || event.key === 'S') {
        setModal('settings')
      } else if (event.key === 'Escape') {
        setModal('menu')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, warningOpen, modal, toggleSound, scene?.kind])

  const notify = useCallback((delta: Partial<Record<StatKey, number>>) => {
    const parts = (['resolve', 'clarity', 'mark'] as StatKey[])
      .filter((key) => (delta[key] ?? 0) !== 0)
      .map((key) => `${STAT_LABEL[key]} ${(delta[key] ?? 0) > 0 ? '+' : ''}${delta[key]}`)
    if (parts.length === 0) return
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToast({ id: Date.now(), text: 'The night takes note.', sub: parts.join('  ·  ') })
    toastTimer.current = window.setTimeout(() => setToast(null), 3000)
  }, [])

  const rememberSave = useCallback((next: GameState | null) => {
    setSaves((prev) => {
      const copy = { ...prev }
      if (!next) return copy
      if (next.endingId) delete copy[next.storyId]
      else copy[next.storyId] = next
      return copy
    })
  }, [])

  const beginNew = useCallback(
    (storyId: StoryId, withWarning = false) => {
      if (withWarning) {
        setWarningStory(storyId)
        setWarningBegin(true)
        setWarningOpen(true)
        return
      }
      const fresh = enterScene(createInitialState(storyId), STORIES[storyId].startScene)
      audio.unlock()
      setState(fresh)
      stateRef.current = fresh
      recordedEnding.current = null
      setMode('game')
      setWarningOpen(false)
      setModal(null)
      saveGame(fresh)
      rememberSave(fresh)
      window.scrollTo({ top: 0 })
      audio.playSfx('choose', 0.5)
    },
    [rememberSave],
  )

  const continueGame = useCallback(
    (storyId: StoryId) => {
      const saved = loadGame(storyId)
      if (!saved) {
        setSaves((prev) => {
          const copy = { ...prev }
          delete copy[storyId]
          return copy
        })
        return
      }
      audio.unlock()
      setState(saved)
      stateRef.current = saved
      setMode('game')
      setModal(null)
      setWarningOpen(false)
      window.scrollTo({ top: 0 })
    },
    [],
  )

  const onChoose = useCallback(
    (index: number) => {
      if (!state) return
      const choice = getScene(state.sceneId)?.choices?.[index]
      const result = makeChoice(state, index)
      if (result.state === state) return
      setState(result.state)
      stateRef.current = result.state
      const delta = getStatDelta(state.stats, result.state.stats)
      notify(delta)
      audio.playSfx('choose', 0.5)
      if (choice?.sfx) window.setTimeout(() => audio.playSfx(choice.sfx!, 0.5), 120)
      if (!result.state.endingId) {
        saveGame(result.state)
        rememberSave(result.state)
      }
      window.scrollTo({ top: 0, behavior: settings.reducedMotion ? 'auto' : 'smooth' })
    },
    [state, notify, settings.reducedMotion, rememberSave],
  )

  const onBellContinue = useCallback(() => {
    if (!state) return
    const next = continueBell(state)
    if (next === state) return
    setState(next)
    stateRef.current = next
    audio.playSfx('click', 0.4)
    saveGame(next)
    rememberSave(next)
    window.scrollTo({ top: 0 })
  }, [state, rememberSave])

  const onChaseResolve = useCallback(
    (escaped: boolean) => {
      if (!state) return
      const before = { ...state.stats }
      const next = resolveChase(state, escaped)
      setState(next)
      stateRef.current = next
      notify(getStatDelta(before, next.stats))
      saveGame(next)
      rememberSave(next)
      window.scrollTo({ top: 0 })
    },
    [state, notify, rememberSave],
  )

  const openJournal = useCallback(() => {
    audio.playSfx('page', 0.4)
    setModal('journal')
  }, [])

  const goTitle = useCallback(() => {
    const current = stateRef.current
    if (current && !current.endingId) {
      saveGame(current)
      setSaves((prev) => ({ ...prev, [current.storyId]: current }))
    }
    setMode('title')
    setModal(null)
    setState(null)
    setSaves(loadAllSaves())
    window.scrollTo({ top: 0 })
  }, [])

  const restart = useCallback(() => {
    if (!state) return
    beginNew(state.storyId)
  }, [state, beginNew])

  const openWarning = (storyId: StoryId, begin: boolean) => {
    setWarningStory(storyId)
    setWarningBegin(begin)
    setWarningOpen(true)
  }

  const acceptWarning = () => {
    if (warningBegin) beginNew(warningStory)
    else setWarningOpen(false)
  }

  const openEndings = (storyId: StoryId) => {
    setGalleryStory(storyId)
    setModal('endings')
  }

  return (
    <>
      {mode === 'title' && (
        <TitleScreen
          saves={saves}
          endings={endings}
          settings={settings}
          onBegin={(storyId) => openWarning(storyId, true)}
          onContinue={continueGame}
          onEndings={openEndings}
          onSettings={() => setModal('settings')}
          onContent={() => openWarning('bell', false)}
          onAbout={() => setModal('about')}
          onToggleSound={toggleSound}
          onHollow={() => {
            audio.unlock()
            audio.playSfx('choose', 0.5)
            setModal(null)
            setMode('hollow')
          }}
        />
      )}

      {mode === 'hollow' && (
        <Suspense fallback={<div className="hollow-boot" role="status">Waking beneath Ashen Vale…</div>}>
          <HollowApp
            settings={settings}
            onSettings={() => setModal('settings')}
            onExit={() => {
              setMode('title')
              setModal(null)
            }}
          />
        </Suspense>
      )}

      {mode === 'game' && state && scene && scene.kind === 'bell' && (
        <BellScreen scene={scene} settings={settings} onContinue={onBellContinue} onToggleSound={toggleSound} />
      )}

      {mode === 'game' && state && scene && scene.kind === 'chase' && (
        <ChaseScreen scene={scene} settings={settings} onResolve={onChaseResolve} onToggleSound={toggleSound} />
      )}

      {mode === 'game' && state && scene && scene.kind === 'scene' && (
        <GameScreen
          state={state}
          scene={scene}
          settings={settings}
          onChoose={onChoose}
          onOpenJournal={openJournal}
          onOpenMenu={() => setModal('menu')}
          onToggleSound={toggleSound}
        />
      )}

      {mode === 'game' && state && scene && scene.kind === 'ending' && (
        <EndingScreen
          scene={scene}
          state={state}
          settings={settings}
          storyId={state.storyId}
          endingsCount={endings.filter((key) => key.startsWith(`${state.storyId}:`)).length}
          onTitle={goTitle}
          onRestart={restart}
          onEndings={() => openEndings(state.storyId)}
          onToggleSound={toggleSound}
        />
      )}

      <ContentWarning
        open={warningOpen}
        begin={warningBegin}
        hasSave={Boolean(saves[warningStory])}
        onClose={() => setWarningOpen(false)}
        onAccept={acceptWarning}
      />
      <SettingsModal open={modal === 'settings'} settings={settings} onChange={updateSettings} onClose={() => setModal(null)} />
      {state && <Journal open={modal === 'journal'} onClose={() => setModal(null)} state={state} />}
      {mode === 'game' && state && (
        <Menu
          open={modal === 'menu'}
          state={state}
          onClose={() => setModal(null)}
          onJournal={openJournal}
          onSettings={() => setModal('settings')}
          onTitle={goTitle}
          onRestart={restart}
        />
      )}
      <EndingsGallery open={modal === 'endings'} storyId={galleryStory} endings={endings} onClose={() => setModal(null)} />
      <About open={modal === 'about'} onClose={() => setModal(null)} />

      {scare && settings.jumpscares && <JumpscareOverlay key={scare.key} image={scare.image} reducedMotion={settings.reducedMotion} />}

      {toast && (
        <div className="toast" role="status" aria-live="polite" key={toast.id}>
          <span className="toast-mark">✦</span>
          <span>
            <strong>{toast.text}</strong>
            {toast.sub && <em>{toast.sub}</em>}
          </span>
        </div>
      )}

      {mode === 'game' && story && <span className="sr-only">Current story: {story.title}</span>}
    </>
  )
}
