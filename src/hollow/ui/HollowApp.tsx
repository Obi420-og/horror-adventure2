import { useEffect, useMemo, useRef, useState } from 'react'
import { assetUrl, audio } from '../../audio/AudioEngine'
import type { Settings } from '../../game/types'
import { DEFAULT_APPEARANCE, type Appearance } from '../content/appearance'
import { LORE } from '../content/lore'
import { CHAPTERS } from '../content/quests'
import { DIFFICULTY, PRESETS, type Difficulty } from '../content/presets'
import type { World } from '../sim/types'
import { newCampaign } from '../sim/step'
import { deleteSave, hasSave, loadAppearance, loadProfile, loadWorld, saveAppearance, saveWorld } from '../sim/save'
import { buildAllArt } from '../render/spritegen'
import { AchievementList, LoreReader } from './panels'
import { CharacterCreator, PresetSelect } from './CharacterCreator'
import { Intro } from './Intro'
import { HollowGame, type GameNet } from './HollowGame'
import { CoopLobby, type LocalSeat } from './CoopLobby'
import { RulesPanel } from './panels2'
import { NetClient, NetHost, savedHostKey } from '../net/session'
import { mergeProfile, worldFromSave, type SaveFile } from '../sim/save'
import { SupporterPanel } from './SupporterPanel'
import { cachedEntitlements, cloudAvailable, fetchMe, loadCloud } from '../net/cloud'
import { applySnapshot } from '../net/snapshot'
import { generateWorld } from '../sim/worldgen'
import { baseDecorOf, rememberBaseDecor } from '../sim/save'
import { Panel } from './common'
import './hollow.css'

type Screen = 'supporter' | 'menu' | 'presets' | 'customize' | 'difficulty' | 'intro' | 'character' | 'game' | 'achievements' | 'codex' | 'credits' | 'confirm-new' | 'loading' | 'coop' | 'rules'

/** Falling ash and a pulse of red light where the eye is, over the key art. */
function TitleAtmosphere({ reducedMotion }: { reducedMotion: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!
    const ctx = c.getContext('2d')!
    let raf = 0
    const flakes = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random() * 1.8, v: 0.02 + Math.random() * 0.05, d: Math.random() * 6, ember: Math.random() < 0.08 }))
    const resize = () => {
      c.width = c.clientWidth
      c.height = c.clientHeight
    }
    resize()
    window.addEventListener('resize', resize)
    let t = 0
    let last = performance.now()
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      t += dt
      ctx.clearRect(0, 0, c.width, c.height)
      // The eye breathes.
      const pulse = 0.18 + Math.sin(t * 0.9) * 0.08 + (Math.sin(t * 7.3) > 0.985 ? 0.25 : 0)
      const g = ctx.createRadialGradient(c.width * 0.5, c.height * 0.2, 0, c.width * 0.5, c.height * 0.2, c.width * 0.35)
      g.addColorStop(0, `rgba(170,20,20,${pulse})`)
      g.addColorStop(1, 'rgba(170,20,20,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, c.width, c.height)
      if (reducedMotion) return
      for (const f of flakes) {
        f.y += f.v * dt * 3
        f.x += Math.sin(t + f.d) * 0.0004
        if (f.y > 1.05) {
          f.y = -0.05
          f.x = Math.random()
        }
        ctx.fillStyle = f.ember ? `rgba(230,120,50,${0.7})` : 'rgba(200,195,185,0.55)'
        ctx.fillRect(f.x * c.width, f.y * c.height, f.s, f.s)
      }
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [reducedMotion])
  return <canvas ref={ref} className="hollow-atmo" aria-hidden="true" />
}

export function HollowApp({ settings, onExit, onSettings }: { settings: Settings; onExit: () => void; onSettings: () => void }) {
  const [screen, setScreen] = useState<Screen>('menu')
  const [world, setWorld] = useState<World | null>(null)
  const [appearance, setAppearance] = useState<Appearance>(() => loadAppearance(DEFAULT_APPEARANCE))
  const [difficulty, setDifficulty] = useState<Difficulty>('survivor')
  const [save, setSave] = useState(() => hasSave())
  /** A newer save in the cloud (another device, or after clearing this browser). */
  const [cloudSave, setCloudSave] = useState<SaveFile | null>(null)
  const [banner, setBanner] = useState<string | null>(null)

  // Restore: pull the cloud profile and solo world, and finish a supporter checkout.
  useEffect(() => {
    let dead = false
    void (async () => {
      const q = new URLSearchParams(window.location.search)
      const ret = q.get('supporter')
      if (ret) window.history.replaceState(null, '', window.location.pathname)
      if (ret === 'cancel') setBanner('Checkout cancelled. Nothing was charged.')
      if (!(await cloudAvailable()) || dead) return
      try {
        const c = await loadCloud()
        mergeProfile(c.profile as never)
        const remote = c.world?.save as SaveFile | undefined
        const local = hasSave()
        if (remote && (!local || (remote.savedAt ?? 0) > local.savedAt + 5000)) setCloudSave(remote)
      } catch {
        /* offline: local saves still work */
      }
      if (ret === 'success') {
        setBanner('Payment received — confirming with Stripe…')
        // The webhook can land a moment after the redirect; poll briefly.
        for (let i = 0; i < 15 && !dead; i++) {
          const me = await fetchMe().catch(() => null)
          if (me && me.entitlements.length) {
            setBanner('★ Thank you! Your supporter pack is active. Its perks apply in every run.')
            return
          }
          await new Promise((r) => setTimeout(r, 2000))
        }
        if (!dead) setBanner('Payment received. Your pack will activate as soon as Stripe confirms it — reopen the store in a minute.')
      }
    })()
    return () => {
      dead = true
    }
  }, [])
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState<string | null>(null)
  const profile = useMemo(() => loadProfile(), [screen])
  const [net, setNet] = useState<GameNet>({ mode: 'local' })
  const [mainId, setMainId] = useState('p1')
  const [seats, setSeats] = useState<LocalSeat[]>([])
  const [hostUrl, setHostUrl] = useState<string | null>(null)
  const worldRef = useRef<World | null>(null)
  worldRef.current = world

  const openHost = (url: string, w: World) => {
    const host = new NetHost(url, () => worldRef.current!, {
      onRoom: () => setNet((n) => ({ ...n })),
      onStatus: (text) => setError(text),
    })
    host.baseDecor = baseDecorOf(w)
    setNet({ mode: 'host', host })
  }

  /** Re-open a campaign saved in the relay's room store, keeping its code. */
  const resumeOnline = (url: string, room: string) => {
    const key = savedHostKey(room)
    if (!key) return setError('This browser did not host that campaign.')
    setScreen('loading')
    setError(null)
    audio.unlock()
    const host = new NetHost(url, () => worldRef.current!, {
      onRoom: () => setNet((n) => ({ ...n })),
      onStatus: (text) => {
        setError(text)
        if (!worldRef.current) setScreen('menu')
      },
      onRestore: (save) => {
        if (!save) {
          setError('Nothing has been saved for that code yet.')
          host.close()
          setScreen('menu')
          return
        }
        try {
          const w = worldFromSave(save)
          worldRef.current = w
          host.baseDecor = baseDecorOf(w)
          setMainId(w.players[0].id)
          setNet({ mode: 'host', host })
          setHostUrl(url)
          launch(w)
        } catch {
          setError('The saved room could not be read. It may be from an older version of the game.')
          setScreen('menu')
        }
      },
    }, { room, key })
  }

  const join = (url: string, code: string) => {
    setScreen('loading')
    setError(null)
    let base = 0
    const client = new NetClient(url, code, appearance.name, appearance,
      (seed, diff, pid, snap) => {
        const w = generateWorld(seed)
        rememberBaseDecor(w)
        base = w.decor.length
        w.difficulty = diff
        applySnapshot(w, snap, base)
        setMainId(pid)
        setNet({ mode: 'client', client })
        setWorld(w)
        setScreen('game')
      },
      (snap) => {
        if (worldRef.current) applySnapshot(worldRef.current, snap, base)
      },
      (text) => {
        setError(text)
        setWorld(null)
        setNet({ mode: 'local' })
        setScreen('menu')
      },
    )
    window.setTimeout(() => {
      if (!client.pid) {
        setError((e) => e ?? 'No answer from the host yet. Check the relay address and code.')
      }
    }, 8000)
  }

  useEffect(() => {
    if (screen === 'menu') {
      audio.playMusic('theme-title', true)
      audio.setTension(0)
      document.title = 'The Hollow — Something beneath the world remembers you'
    }
  }, [screen])

  useEffect(() => {
    buildAllArt()
  }, [])

  const launch = (w: World) => {
    setWorld(w)
    setScreen('game')
  }

  const startNew = () => {
    setScreen('loading')
    window.setTimeout(() => {
      try {
        audio.unlock()
        deleteSave()
        const extras = seats.map((st, i) => ({ id: `p${i + 2}`, appearance: st.appearance, control: `pad:${st.pad}` }))
        const w = newCampaign(appearance, difficulty, undefined, extras)
        saveWorld(w)
        setMainId('p1')
        if (hostUrl) openHost(hostUrl, w)
        else setNet({ mode: 'local', pads: extras.map((x, i) => ({ id: x.id, pad: seats[i].pad })) })
        launch(w)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
        setScreen('menu')
      }
    }, 30)
  }

  const resume = (hostOverride?: string) => {
    const hu = hostOverride ?? hostUrl
    setScreen('loading')
    window.setTimeout(() => {
      audio.unlock()
      // Continue from whichever is newer: this browser's save or the cloud's.
      const local = hasSave()
      const w = cloudSave && (!local || (cloudSave.savedAt ?? 0) > local.savedAt) ? worldFromSave(cloudSave) : loadWorld()
      if (!w) {
        setError('The save could not be read. It may be from an older version of the game.')
        setScreen('menu')
        return
      }
      w.players[0].appearance = { ...w.players[0].appearance, ...appearance, preset: w.players[0].appearance.preset }
      w.players[0].name = w.players[0].appearance.name
      setMainId(w.players[0].id)
      // Same-screen seats from last time get their gamepads back in order.
      const padPlayers = w.players.filter((o) => o.control.startsWith('pad:'))
      if (hu) openHost(hu, w)
      else setNet({ mode: 'local', pads: padPlayers.map((o) => ({ id: o.id, pad: Number(o.control.slice(4)) })) })
      launch(w)
    }, 30)
  }

  if (screen === 'game' && world) {
    return (
      <HollowGame
        key={world.seed}
        world={world}
        settings={settings}
        onSettings={onSettings}
        mainId={mainId}
        net={net}
        onExit={() => {
          net.host?.close()
          net.client?.close()
          setNet({ mode: 'local' })
          setHostUrl(null)
          setSeats([])
          setSave(hasSave())
          setWorld(null)
          setScreen('menu')
        }}
      />
    )
  }

  if (screen === 'intro') return <Intro onDone={startNew} />

  const preset = PRESETS.find((p) => p.id === appearance.preset)

  return (
    <main className="hollow-menu">
      <img className="hollow-keyart" src={assetUrl('assets/hollow/hollow-title.jpg')} alt="" />
      <div className="hollow-menu-shade" aria-hidden="true" />
      <TitleAtmosphere reducedMotion={settings.reducedMotion} />

      {screen === 'loading' && (
        <div className="hollow-loading" role="status">
          <p>Waking beneath Ashen Vale…</p>
        </div>
      )}

      {(screen === 'menu' || screen === 'confirm-new') && (
        <div className="hollow-menu-inner">
          <p className="hollow-kicker">Ashen Vale · March 1927 — and every year since</p>
          <h1 className="hollow-title">The Hollow</h1>
          <p className="hollow-tagline">Something beneath the world remembers you.</p>
          <p className="hollow-prologue">
            At 7:13 one evening, an entire mining town looked up at the sky — and was never seen again.
            Decades later a voice beneath the valley began reading their names. You wake under the town
            with a piece of a symbol cut into your arm, and no memory of how you came to be here.
          </p>
          <nav className="hollow-nav" aria-label="Main menu">
            {(save || cloudSave) && (
              <button className="hollow-nav-btn primary" onClick={() => resume()}>
                Continue <em>{cloudSave && (!save || (cloudSave.savedAt ?? 0) > save.savedAt) ? `Day ${cloudSave.clock.day} · from the cloud` : `Day ${save!.day} · ${CHAPTERS[0].steps[save!.step]?.title ?? 'Chapter I complete'}`}</em>
              </button>
            )}
            <button className={`hollow-nav-btn${save ? '' : ' primary'}`} onClick={() => (save ? setScreen('confirm-new') : setScreen('presets'))}>New Campaign</button>
            <button className="hollow-nav-btn" onClick={() => setScreen('character')}>Character <em>{appearance.name}</em></button>
            <button className="hollow-nav-btn" onClick={() => setScreen('codex')}>Codex <em>{profile.lore.length}/{Object.keys(LORE).length}</em></button>
            <button className="hollow-nav-btn" onClick={() => setScreen('achievements')}>Achievements <em>{profile.achievements.length}</em></button>
            <button className="hollow-nav-btn" onClick={onSettings}>Settings</button>
            <button className="hollow-nav-btn" onClick={() => setScreen('coop')}>Co-op <em>up to 4 · same screen or online</em></button>
            <button className="hollow-nav-btn" onClick={() => setScreen('rules')}>Rules</button>
            <button className="hollow-nav-btn" onClick={() => setScreen('supporter')}>Supporter packs <em>★ optional · card or Cash App Pay</em></button>
            <button className="hollow-nav-btn" onClick={() => setScreen('credits')}>Credits</button>
            <button className="hollow-nav-btn back" onClick={onExit}>Ashfall County — three other stories →</button>
          </nav>
          {error && <p className="h-err">{error}</p>}
          <p className="hollow-foot">Chapters I–II playable · 1–4 players · Headphones recommended</p>
        </div>
      )}

      {screen === 'confirm-new' && (
        <div className="h-pause" role="dialog" aria-label="Start a new campaign">
          <div className="h-pause-card">
            <h2>Begin again?</h2>
            <p>Starting a new campaign replaces your current save. Achievements and codex entries stay on your profile.</p>
            <button className="h-btn" onClick={() => setScreen('presets')}>Start a new campaign</button>
            <button className="h-btn ghost" onClick={() => setScreen('menu')} autoFocus>Keep my save</button>
          </div>
        </div>
      )}

      {screen === 'coop' && (
        <Panel title="Co-op" onClose={() => setScreen('menu')} wide className="menu-panel">
          <CoopLobby
            me={appearance}
            hasSave={Boolean(save)}
            onBack={() => setScreen('menu')}
            onLocal={(s) => {
              setSeats(s)
              setHostUrl(null)
              setScreen('difficulty')
            }}
            onHost={(url, resumeSave, onlineRoom) => {
              setSeats([])
              if (onlineRoom) return resumeOnline(url, onlineRoom)
              setHostUrl(url)
              if (resumeSave) resume(url)
              else setScreen('presets')
            }}
            onJoin={join}
          />
        </Panel>
      )}
      {screen === 'rules' && <RulesPanel onClose={() => setScreen('menu')} />}
      {screen === 'supporter' && <SupporterPanel onClose={() => setScreen('menu')} />}
      {banner && screen === 'menu' && <div className="h-sup-banner" role="status" onClick={() => setBanner(null)}>{banner}</div>}

      {screen === 'presets' && (
        <Panel title="Who wakes in Cold Room 3?" onClose={() => setScreen('menu')} wide className="menu-panel">
          <PresetSelect
            onBack={() => setScreen('menu')}
            onPick={(a) => {
              setAppearance(a)
              saveAppearance(a)
              setScreen('difficulty')
            }}
          />
        </Panel>
      )}

      {screen === 'customize' && (
        <Panel title="Appearance" onClose={() => setScreen('difficulty')} wide className="menu-panel">
          <CharacterCreator
            initial={appearance}
            unlocked={[...profile.achievements, ...cachedEntitlements()]}
            doneLabel="Done"
            onBack={() => setScreen('difficulty')}
            onDone={(a) => {
              setAppearance(a)
              saveAppearance(a)
              setScreen('difficulty')
            }}
          />
        </Panel>
      )}

      {screen === 'difficulty' && (
        <Panel title="How does the night treat you?" onClose={() => setScreen('presets')} className="menu-panel">
          <div className="h-diff">
            <p className="h-help">Playing as <strong>{appearance.name}</strong>{preset ? ` — ${preset.role}` : ''}. <button className="h-link" onClick={() => setScreen('customize')}>Change appearance</button></p>
            {(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => (
              <button key={d} className={`h-diff-opt${difficulty === d ? ' on' : ''}`} onClick={() => setDifficulty(d)}>
                <strong>{DIFFICULTY[d].name}</strong>
                <span>{DIFFICULTY[d].desc}</span>
              </button>
            ))}
            <div className="h-row">
              <button className="h-btn" onClick={() => setScreen('intro')}>Begin</button>
              <button className="h-btn ghost" onClick={() => setScreen('presets')}>Back</button>
            </div>
          </div>
        </Panel>
      )}

      {screen === 'character' && (
        <Panel title="Character" onClose={() => setScreen('menu')} wide className="menu-panel">
          <CharacterCreator
            initial={appearance}
            unlocked={[...profile.achievements, ...cachedEntitlements()]}
            onBack={() => setScreen('menu')}
            onDone={(a) => {
              setAppearance(a)
              saveAppearance(a)
              setScreen('menu')
            }}
          />
        </Panel>
      )}

      {screen === 'achievements' && (
        <Panel title="Achievements" onClose={() => setScreen('menu')} wide className="menu-panel">
          <AchievementList earned={profile.achievements} />
        </Panel>
      )}

      {screen === 'codex' && (
        <Panel title="Codex" onClose={() => setScreen('menu')} wide className="menu-panel">
          <div className="h-codex">
            {Object.values(LORE).map((l) => {
              const read = profile.lore.includes(l.id)
              return (
                <button key={l.id} className={`h-codex-entry${read ? '' : ' unknown'}${l.forbidden ? ' forbidden' : ''}`} disabled={!read} onClick={() => setReading(l.id)}>
                  <span className="h-codex-cat">{l.category}</span>
                  <strong>{read ? l.title : '???'}</strong>
                </button>
              )
            })}
          </div>
          <p className="h-help">Entries you have read in any campaign. Best: {profile.bestNight} night{profile.bestNight === 1 ? '' : 's'} survived.</p>
        </Panel>
      )}
      {reading && <LoreReader id={reading} onClose={() => setReading(null)} />}

      {screen === 'credits' && (
        <Panel title="Credits" onClose={() => setScreen('menu')} className="menu-panel">
          <div className="h-credits">
            <p><strong>The Hollow</strong> — an original cosmic survival horror, built inside Ashfall County.</p>
            <p>Design, writing and code made for this project. In-game sprites, props and effects are generated procedurally in code. Painted key art, portraits, story plates and scare plates were generated with AI image models (FLUX and Seedream) via the AI Gateway.</p>
            <p>Music reuses the Ashfall County score. Typefaces: Cormorant Garamond and IBM Plex Mono (SIL Open Font License).</p>
            <p>Built with React, TypeScript, Vite, Canvas 2D and the Web Audio API.</p>
          </div>
        </Panel>
      )}
    </main>
  )
}
