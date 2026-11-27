import { useCallback, useEffect, useRef, useState } from 'react'
import { assetUrl, audio } from '../../audio/AudioEngine'
import type { Settings } from '../../game/types'
import { Input, type PlayerCommand } from '../engine/input'
import { PadInput } from '../engine/padinput'
import { TILE, Zone } from '../engine/grid'
import { dist } from '../engine/math'
import { ITEMS } from '../content/items'
import { CHAPTERS } from '../content/quests'
import { SOULS } from '../content/souls'
import { ACHIEVEMENTS } from '../content/achievements'
import { PRESETS } from '../content/presets'
import { WEAPONS } from '../content/weapons'
import type { SimEvent, World } from '../sim/types'
import { step, TICK } from '../sim/step'
import { findFocus, type Focus } from '../sim/player'
import { sanityTier } from '../sim/systems'
import { placementError } from '../sim/actions'
import { saveWorld } from '../sim/save'
import { countItem, selectedStack, selectedWeaponId } from '../sim/inventory'
import { splintersHeld } from '../sim/objective'
import { runAction } from '../net/actions'
import type { NetClient, NetHost } from '../net/session'
import { Renderer } from '../render/renderer'
import { buildAllArt, buildPlayerSheet } from '../render/spritegen'
import { ambientTick, playWorldSound, setReverbForZone } from '../render/sfx'
import { StackView } from './common'
import { BuildBar, ChestPanel, InventoryPanel, JournalPanel, LoreReader, type InvTab, type JournalTab } from './panels'
import { GuidePanel, MonsterIntro } from './GuidePanel'
import { SupporterPanel } from './SupporterPanel'
import { AutoSaver, type SaveStatus } from '../net/autosave'
import { cloudAvailable, fetchMe } from '../net/cloud'
import { redeemToken } from '../net/entitle'
import { BESTIARY } from '../content/guide'
import { playScream, playVocal, speakLine } from '../render/voices'
import { BasePanel, BoardPanel, DeedPanel, EndingPanel, NpcPanel, RulesPanel, ShopPanel, StatsPanel } from './panels2'
import { RoomCodeBadge, RoomCodeNotice } from './RoomCode'

interface Toast {
  id: number
  text: string
  sub?: string
  kind?: 'achievement' | 'quest' | 'level'
}

type PanelState =
  | { kind: 'inventory'; who?: string }
  | { kind: 'journal' }
  | { kind: 'chest'; id: number }
  | { kind: 'pause' }
  | { kind: 'shop'; vendor: string }
  | { kind: 'board' }
  | { kind: 'deed'; id: number }
  | { kind: 'npc'; id: number }
  | { kind: 'base' }
  | { kind: 'stats' }
  | { kind: 'rules' }
  | { kind: 'guide'; start?: string }
  | { kind: 'supporter' }
  | null

/** Dev-only: lets automated tests stop the real-time loop from advancing the world. */
const debugFreeze = { on: false }

const TIER_LABEL: Record<string, string> = { stable: 'Stable', uneasy: 'Uneasy', disturbed: 'Disturbed', delirium: 'Delirium', possessed: 'Possessed' }
const ONE_SHOT = { attackPressed: false, dodge: false, interactPressed: false, reload: false, flashlight: false, ability: false, hotbar: null, hotbarCycle: 0 }

export interface GameNet {
  mode: 'local' | 'host' | 'client'
  host?: NetHost
  client?: NetClient
  /** Index into navigator.getGamepads() for each extra same-screen player, in player order. */
  pads?: { id: string; pad: number }[]
}

export function HollowGame({ world, settings, onExit, onSettings, mainId = 'p1', net = { mode: 'local' } }: { world: World; settings: Settings; onExit: (saved: boolean) => void; onSettings: () => void; mainId?: string; net?: GameNet }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const worldRef = useRef(world)
  worldRef.current = world
  const [, setTick] = useState(0)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [panel, setPanel] = useState<PanelState>(null)
  const [invTab, setInvTab] = useState<InvTab>('inventory')
  const [journalTab, setJournalTab] = useState<JournalTab>('objectives')
  const [lore, setLore] = useState<string | null>(null)
  const [buildMode, setBuildMode] = useState(false)
  const [buildDef, setBuildDef] = useState('barricade')
  const [demolishMode, setDemolishMode] = useState(false)
  const [chapterDone, setChapterDone] = useState<string | null>(null)
  const [ending, setEnding] = useState<'choice' | 'seal' | 'remember' | null>(null)
  const [banner, setBanner] = useState<{ key: number; name: string; text: string } | null>(null)
  const [savedNote, setSavedNote] = useState<string | null>(null)
  const [caption, setCaption] = useState<{ id: number; text: string; who: string; dur: number } | null>(null)
  const captionQueue = useRef<{ id: number; text: string; who: string; dur: number }[]>([])
  const [scare, setScare] = useState<{ key: number; image: string } | null>(null)
  const [achieve, setAchieve] = useState<{ key: number; name: string } | null>(null)
  const [showHelp, setShowHelp] = useState(false)
  const [objOpen, setObjOpen] = useState(true)
  const [roomNotice, setRoomNotice] = useState(false)
  const roomSeen = useRef('')
  const [intro, setIntro] = useState<{ key: number; id: string } | null>(null)
  const [hudShake, setHudShake] = useState(0)
  const gfxRef = useRef<Renderer | null>(null)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ state: 'idle', at: 0 })
  const saverRef = useRef<AutoSaver | null>(null)
  const [gfx, setGfx] = useState<'hd' | 'classic'>('hd')
  const focusRef = useRef<Focus | null>(null)
  const uiRef = useRef({ panel, lore, buildMode, buildDef, demolishMode, chapterDone, ending })
  uiRef.current = { panel, lore, buildMode, buildDef, demolishMode, chapterDone, ending }
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const toastId = useRef(1)
  const localIds = [mainId, ...(net.pads ?? []).map((x) => x.id)]

  const w = worldRef.current
  const p = w.players.find((o) => o.id === mainId) ?? w.players[0]
  const panelWho = panel?.kind === 'inventory' && panel.who ? w.players.find((o) => o.id === panel.who) ?? p : p

  const roomMode = net.mode === 'local' ? null : net.mode
  const roomCode = roomMode === 'host' ? net.host?.room ?? '' : roomMode === 'client' ? net.client?.room ?? '' : ''
  const roomPersistent = roomMode === 'host' ? Boolean(net.host?.persistent) : null

  useEffect(() => {
    if (!roomCode || roomSeen.current === roomCode) return
    roomSeen.current = roomCode
    setRoomNotice(true)
    const timer = window.setTimeout(() => setRoomNotice(false), 12_000)
    return () => window.clearTimeout(timer)
  }, [roomCode])

  const pushToast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = toastId.current++
    setToasts((prev) => [...prev.slice(-2), { ...t, id }])
    window.setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), t.kind ? 4200 : 2800)
  }, [])

  const pushCaption = useCallback((c: { text: string; who: string; dur?: number }) => {
    const item = { id: toastId.current++, text: c.text, who: c.who, dur: c.dur ?? 4 }
    setCaption((cur) => {
      if (cur) {
        captionQueue.current.push(item)
        return cur
      }
      return item
    })
  }, [])
  useEffect(() => {
    if (!caption) return
    const t = window.setTimeout(() => setCaption(captionQueue.current.shift() ?? null), caption.dur * 1000)
    return () => window.clearTimeout(t)
  }, [caption])
  useEffect(() => {
    if (!scare) return
    const t = window.setTimeout(() => setScare(null), settings.reducedMotion ? 600 : 900)
    return () => window.clearTimeout(t)
  }, [scare, settings.reducedMotion])
  useEffect(() => {
    if (!intro) return
    const t = window.setTimeout(() => setIntro(null), 6500)
    return () => window.clearTimeout(t)
  }, [intro])
  useEffect(() => {
    if (!hudShake) return
    const t = window.setTimeout(() => setHudShake(0), 450)
    return () => window.clearTimeout(t)
  }, [hudShake])
  useEffect(() => {
    if (!achieve) return
    const t = window.setTimeout(() => setAchieve(null), 3600)
    return () => window.clearTimeout(t)
  }, [achieve])
  useEffect(() => {
    if (!banner) return
    const t = window.setTimeout(() => setBanner(null), 6000)
    return () => window.clearTimeout(t)
  }, [banner])

  /** Supporter tokens: verified by the server, applied by whoever runs the world. */
  const redeem = useCallback(async (token: string): Promise<string | null> => {
    if (net.mode === 'client') {
      net.client?.action('redeem', [token])
      return null
    }
    const err = await redeemToken(() => worldRef.current, mainId, token)
    setTick((n) => n + 1)
    return err
  }, [net, mainId])

  // Apply this account's verified supporter perks when the run starts.
  useEffect(() => {
    let dead = false
    void (async () => {
      if (!(await cloudAvailable())) return
      const me = await fetchMe().catch(() => null)
      if (dead || !me || me.entitlements.length === 0) return
      const err = await redeem(me.pass)
      if (err && !dead) pushToast({ text: err })
    })()
    return () => {
      dead = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Ask the world to do something — locally, as host, or over the network. */
  const actAs = useCallback((who: string, name: string, ...args: unknown[]) => {
    if (net.mode === 'client') {
      net.client?.action(name, args)
      return
    }
    const err = runAction(worldRef.current, who, name, args)
    if (err) {
      pushToast({ text: err })
      audio.playSfx('click', 0.4)
    }
    setTick((n) => n + 1)
  }, [net, pushToast])
  const act = useCallback((name: string, ...args: unknown[]) => actAs(panelWhoRef.current, name, ...args), [actAs])
  const panelWhoRef = useRef(mainId)
  panelWhoRef.current = panelWho.id

  const save = useCallback(() => {
    if (net.mode === 'client') return false
    void saverRef.current?.saveNow()
    const ok = saveWorld(worldRef.current)
    setSavedNote(ok ? 'Saved' : 'Could not save (storage unavailable)')
    window.setTimeout(() => setSavedNote(null), 1800)
    return ok
  }, [net.mode])

  // ——— Main loop ———
  useEffect(() => {
    const canvas = canvasRef.current!
    buildAllArt()
    const renderer = new Renderer(canvas)
    renderer.resize()
    renderer.initGfx()
    gfxRef.current = renderer
    const me0 = worldRef.current.players.find((o) => o.id === mainId) ?? worldRef.current.players[0]
    renderer.cam = { x: me0.x, y: me0.y }
    const input = new Input()
    input.attach(canvas)
    const pads = (net.pads ?? []).map((x) => ({ id: x.id, input: new PadInput(x.pad) }))
    if (pads.length) input.padIndex = -1
    const built = new Map<string, string>()
    audio.preload(['door', 'whisper', 'static', 'stinger', 'scare', 'bell-toll', 'bell-hand', 'bell-crack', 'page', 'heartbeat', 'water'])
    const onResize = () => renderer.resize()
    window.addEventListener('resize', onResize)
    if (import.meta.env.DEV) {
      const idle: PlayerCommand = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, sprint: false, crouch: false, attack: false, attackPressed: false, aim: false, dodge: false, interact: false, interactPressed: false, reload: false, flashlight: false, ability: false, hotbar: null, hotbarCycle: 0 }
      ;(window as unknown as { __hollow: unknown }).__hollow = {
        get world() { return worldRef.current },
        freeze(on: boolean) { debugFreeze.on = on },
        renderer,
        input,
        act: (name: string, ...args: unknown[]) => runAction(worldRef.current, mainId, name, args),
        focus: () => findFocus(worldRef.current, worldRef.current.players.find((o) => o.id === mainId)!),
        run(partial: Partial<PlayerCommand>, seconds: number) {
          const wd = worldRef.current
          const pl = wd.players.find((o) => o.id === mainId)!
          const n = Math.round(seconds / TICK)
          for (let i = 0; i < n; i++) {
            const c = { ...idle, aimX: pl.x + Math.cos(pl.facing) * 50, aimY: pl.y + Math.sin(pl.facing) * 50, ...partial }
            if (i > 0) Object.assign(c, ONE_SHOT)
            step(wd, { [pl.id]: c }, TICK)
          }
          return { x: Math.round(pl.x), y: Math.round(pl.y), hp: Math.round(pl.hp), sanity: Math.round(pl.sanity), state: pl.state }
        },
      }
    }

    let raf = 0
    let last = performance.now()
    let acc = 0
    let hudT = 0
    const saver = new AutoSaver(() => worldRef.current, net.mode, mainId, setSaveStatus, net.host)
    saverRef.current = saver
    let musicTrack = ''
    let musicT = 0

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const wd = worldRef.current
      const pl = wd.players.find((o) => o.id === mainId) ?? wd.players[0]
      if (!pl) return
      const ui = uiRef.current
      // Sprite sheets for every player, rebuilt if their look changes.
      for (const o of wd.players) {
        const sig = JSON.stringify(o.appearance)
        if (built.get(o.id) !== sig) {
          buildPlayerSheet(`player_${o.id}`, o.appearance)
          built.set(o.id, sig)
        }
      }

      // UI hotkeys.
      if (input.uiPressed('pause') || input.padUi.pause) {
        if (ui.lore) setLore(null)
        else if (ui.buildMode) setBuildMode(false)
        else if (ui.panel) setPanel(null)
        else setPanel({ kind: 'pause' })
      }
      if (!ui.lore && ui.panel?.kind !== 'pause') {
        if (input.uiPressed('inventory') || input.padUi.inventory) setPanel((cur) => (cur?.kind === 'inventory' ? null : { kind: 'inventory' }))
        if (input.uiPressed('journal') || input.padUi.journal) setPanel((cur) => (cur?.kind === 'journal' ? null : { kind: 'journal' }))
        if (input.uiPressed('stats')) setPanel((cur) => (cur?.kind === 'stats' ? null : { kind: 'stats' }))
        if (input.uiPressed('base')) setPanel((cur) => (cur?.kind === 'base' ? null : { kind: 'base' }))
        if (input.uiPressed('emote')) actAs(mainId, 'emote')
        if (input.uiPressed('guide')) {
          if (countItem(pl.inv, 'guide') > 0 || wd.flags.guide_found) setPanel((cur) => (cur?.kind === 'guide' ? null : { kind: 'guide' }))
          else pushToast({ text: 'You have no guide yet.', sub: 'Someone left one near where you woke.' })
        }
        if (input.uiPressed('build') || input.padUi.build) {
          setBuildMode((b) => !b)
          setDemolishMode(false)
          setPanel(null)
        }
        if (ui.buildMode && input.uiPressed('demolish')) setDemolishMode((d) => !d)
        if (input.uiPressed('help')) setShowHelp((h) => !h)
        if (input.uiPressed('objective')) setObjOpen((o) => !o)
      }

      const paused = net.mode === 'local' && (ui.panel?.kind === 'pause' || Boolean(ui.lore) || Boolean(ui.chapterDone) || Boolean(ui.ending) || debugFreeze.on)
      const inputBlocked = ui.panel?.kind === 'pause' || Boolean(ui.lore) || Boolean(ui.ending) || Boolean(ui.chapterDone)
      input.enabled = !inputBlocked

      let ghost: { defId: string; tx: number; ty: number; valid: boolean } | null = null
      if (ui.buildMode && !inputBlocked) {
        const m = renderer.screenToWorld(input.mouseX, input.mouseY)
        const tx = Math.floor(m.x / TILE)
        const ty = Math.floor(m.y / TILE)
        const err = ui.demolishMode ? null : placementError(wd, pl, ui.buildDef, tx, ty)
        ghost = { defId: ui.buildDef, tx, ty, valid: !err }
        if (input.mouseWasPressed(0)) actAs(mainId, ui.demolishMode ? 'demolish' : 'build', ...(ui.demolishMode ? [tx, ty] : [ui.buildDef, tx, ty]))
        if (input.mouseWasPressed(2)) setBuildMode(false)
      }

      const mainCmd = () => {
        const c = input.command((sx, sy) => renderer.screenToWorld(sx, sy), pl)
        if (ui.buildMode) {
          c.attack = false
          c.attackPressed = false
          c.aim = false
        }
        return c
      }

      if (net.mode === 'client') {
        if (!inputBlocked) net.client?.sendCommand(mainCmd(), dt)
      } else if (!paused) {
        acc += dt
        let cmds: Record<string, PlayerCommand> | null = null
        let ticks = 0
        while (acc >= TICK && ticks < 6) {
          if (!cmds) {
            cmds = { [pl.id]: mainCmd(), ...(net.host?.takeCommands() ?? {}) }
            for (const pd of pads) {
              const o = wd.players.find((x) => x.id === pd.id)
              if (!o) continue
              const c = pd.input.command(o)
              if (c) cmds[pd.id] = c
              if (pd.input.ui.inventory) setPanel((cur) => (cur?.kind === 'inventory' && cur.who === pd.id ? null : { kind: 'inventory', who: pd.id }))
            }
          } else {
            const next: Record<string, PlayerCommand> = {}
            for (const [k, c] of Object.entries(cmds)) next[k] = { ...c, ...ONE_SHOT }
            cmds = next
          }
          step(wd, cmds, TICK)
          acc -= TICK
          ticks++
        }
        if (ticks >= 6) acc = 0
      } else acc = 0

      if (net.mode === 'host') net.host?.pump(wd.events.slice(), dt)

      // Events → presentation (personal events only for players on this screen).
      const listener = { x: pl.x, y: pl.y }
      for (const e of wd.events) {
        const pid = (e as SimEvent & { pid?: string }).pid
        if (pid && !localIds.includes(pid)) continue
        renderer.handleEvent(e, settingsRef.current.reducedMotion)
        switch (e.type) {
          case 'sound':
            if (e.name === 'scare' && !settingsRef.current.jumpscares) break
            playWorldSound(wd, listener, 'sample', e.name, e.x, e.y, e.vol ?? 1, { rate: e.rate })
            break
          case 'synth':
            playWorldSound(wd, listener, 'synth', e.name, e.x, e.y, e.vol ?? 0.7, { material: e.material })
            break
          case 'toast':
            pushToast({ text: e.text, sub: e.sub })
            break
          case 'achievement': {
            const a = ACHIEVEMENTS.find((x) => x.id === e.id)
            if (a) {
              setAchieve({ key: Date.now(), name: a.name })
              audio.playSfx('choose', 0.4)
            }
            break
          }
          case 'quest':
            setObjOpen(true)
            audio.playSfx('page', 0.5)
            break
          case 'caption':
            pushCaption({ text: e.text, who: e.who, dur: e.dur })
            break
          case 'jumpscare':
            if (settingsRef.current.jumpscares) {
              setScare({ key: Date.now(), image: e.image })
              audio.playSfx(e.sound, 1)
              audio.playSfx('stinger', 0.7)
              setHudShake(Date.now())
            } else audio.playSfx('stinger', 0.4)
            break
          case 'scream':
            if (settingsRef.current.jumpscares) playScream(e.intensity)
            break
          case 'vocal': {
            const v = BESTIARY[e.voice]?.voice
            if (!v) break
            const dx = e.x - listener.x
            const dd = Math.hypot(dx, e.y - listener.y)
            if (dd > 380) break
            const muffled = dd > 40 && !wd.grid.los(listener.x, listener.y, e.x, e.y)
            playVocal(v, e.mood, Math.pow(1 - dd / 380, 1.4) * (muffled ? 0.6 : 1), Math.max(-1, Math.min(1, dx / 240)), muffled)
            break
          }
          case 'ghost':
            pushCaption({ text: e.line, who: 'ghost', dur: 4.5 })
            speakLine(e.clip, e.line, 'ghost')
            break
          case 'narrate':
            pushCaption({ text: e.line, who: 'narrator', dur: Math.min(9, 3 + e.line.length / 28) })
            speakLine(e.clip, e.line, 'narrator')
            break
          case 'bestiary':
            setIntro({ key: Date.now(), id: e.id })
            audio.playSfx('page', 0.5)
            break
          case 'guide':
            setPanel({ kind: 'guide', start: e.chapter })
            speakLine('narrator-guide', 'Someone left a manual here. Someone expected you.', 'narrator', 0.8)
            break
          case 'levelup':
            pushToast({ text: `Level ${e.level}`, sub: 'A skill point to spend (K → or Tab → Skills).', kind: 'level' })
            break
          case 'lore':
            setLore(e.id)
            break
          case 'open':
            if (e.panel === 'chest' && e.id !== undefined) setPanel({ kind: 'chest', id: e.id })
            else {
              setInvTab('crafting')
              setPanel({ kind: 'inventory', who: pid })
            }
            break
          case 'shop':
            setPanel({ kind: 'shop', vendor: e.vendor })
            break
          case 'board':
            setPanel({ kind: 'board' })
            break
          case 'deed':
            setPanel({ kind: 'deed', id: e.id })
            break
          case 'npcmenu':
            setPanel({ kind: 'npc', id: e.id })
            break
          case 'event':
            setBanner({ key: Date.now(), name: e.name, text: e.text })
            break
          case 'ending':
            setEnding(e.id === 'choice' ? 'choice' : (e.id as 'seal' | 'remember'))
            if (net.mode !== 'client') saveWorld(wd)
            break
          case 'chapter':
            if (e.id === 'ch1') setChapterDone('ch1')
            if (net.mode !== 'client') saveWorld(wd)
            break
          default:
            break
        }
      }
      saver.observe(wd.events)
      wd.events.length = 0

      musicT -= dt
      if (musicT <= 0) {
        musicT = 0.5
        const zone = wd.grid.zoneAt(pl.x, pl.y)
        setReverbForZone(zone)
        const boss = wd.enemies.find((e) => e.def.tier === 'major' && e.ai !== 'dead' && e.ai !== 'dormant')
        const hunted = wd.enemies.some((e) => e.targetPlayer === pl.id && (e.ai === 'hunt' || e.ai === 'attack' || e.ai === 'windup') && e.def.tier !== 'minor' && dist(e.x, e.y, pl.x, pl.y) < 260)
        const track = boss || wd.finale?.active ? 'finale' : hunted ? 'chase' : zone === Zone.FACILITY ? 'ward-night' : zone === Zone.SHRINE ? 'choir-night' : zone === Zone.MARSH ? 'tide-dusk' : zone === Zone.RELAY ? 'hush-night' : zone === Zone.ORCHARD ? 'orchard-dusk' : wd.clock.phase === 'night' ? 'orchard-night' : wd.clock.phase === 'dusk' ? 'choir-dusk' : 'salt-dusk'
        if (track !== musicTrack) {
          musicTrack = track
          audio.playMusic(track, true)
        }
        const near = wd.enemies.reduce((m, e) => (e.ai !== 'dead' && e.ai !== 'dormant' && e.ai !== 'hidden' ? Math.min(m, dist(e.x, e.y, pl.x, pl.y)) : m), 999)
        audio.setTension(Math.max(near < 200 ? 10 - near / 25 : 0, pl.sanity < 40 ? (40 - pl.sanity) / 5 : 0, pl.hp < 30 ? 8 : 0, pl.state === 'hidden' ? 7 : 0))
      }
      if (!paused) ambientTick(dt, wd.grid.zoneAt(pl.x, pl.y), wd.clock.phase === 'night', pl.sanity)

      focusRef.current = !inputBlocked && pl.state === 'normal' && !ui.buildMode ? findFocus(wd, pl) : pl.state === 'hidden' ? { kind: 'hide', id: 0, label: 'Come out of hiding', hold: 0, x: pl.x, y: pl.y } : null

      renderer.localIds = localIds
      const selWpn = WEAPONS[selectedWeaponId(pl)]
      const mouseAim = !input.usingPad && !inputBlocked && !ui.panel && pl.state !== 'dead'
      const aimW = renderer.screenToWorld(input.mouseX, input.mouseY)
      const moving = Math.hypot(pl.vx, pl.vy) > 20
      renderer.render(wd, pl, dt, {
        crosshair: mouseAim ? { sx: input.mouseX, sy: input.mouseY, melee: selWpn?.kind === 'melee' && !ui.buildMode, spread: selWpn?.kind === 'ranged' ? Math.min(1, (selWpn.spread ?? 0) * (pl.aiming ? 0.45 : 1) * 4 + (moving ? 0.25 : 0) + (pl.sanity < 20 ? 0.3 : 0)) : 0 } : null,
        throwArc: mouseAim && selWpn?.kind === 'thrown' && pl.state === 'normal' && !ui.buildMode ? { weapon: selWpn.id, x: aimW.x, y: aimW.y } : null,
        ghost,
        demolish: ui.demolishMode,
        focus: focusRef.current && pl.state !== 'hidden' ? { x: focusRef.current.x, y: focusRef.current.y, label: focusRef.current.label } : null,
        reducedMotion: settingsRef.current.reducedMotion,
        showMarker: true,
        group: pads.length ? wd.players.filter((o) => localIds.includes(o.id)) : undefined,
      })

      hudT -= dt
      if (hudT <= 0) {
        hudT = 0.08
        setTick((n) => n + 1)
      }
      saver.tick(dt, paused || pl.state === 'possessed')
      input.endFrame()
    }
    raf = requestAnimationFrame(frame)

    // A hosting tab keeps the world running when it is in the background:
    // browsers pause requestAnimationFrame for hidden tabs, but not worker timers.
    let ticker: Worker | null = null
    if (net.mode === 'host') {
      try {
        ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' })))
        let lastT = performance.now()
        let hAcc = 0
        ticker.onmessage = () => {
          const now = performance.now()
          const dtH = Math.min(0.25, (now - lastT) / 1000)
          lastT = now
          if (!document.hidden) {
            hAcc = 0
            return
          }
          const wd = worldRef.current
          hAcc += dtH
          while (hAcc >= TICK) {
            step(wd, net.host?.takeCommands() ?? {}, TICK)
            hAcc -= TICK
          }
          net.host?.pump(wd.events.slice(), dtH)
          wd.events.length = 0
        }
      } catch {
        ticker = null
      }
    }
    return () => {
      ticker?.terminate()
      renderer.dispose()
      cancelAnimationFrame(raf)
      input.detach()
      window.removeEventListener('resize', onResize)
      audio.setTension(0)
    }
    // The loop owns the world for the lifetime of this component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ——— HUD data ———
  const tier = sanityTier(p.sanity)
  const delirium = tier === 'delirium'
  const chapter = CHAPTERS.find((c) => c.id === w.quest.chapter)!
  const stepDef = chapter?.steps[w.quest.step]
  const weaponId = selectedWeaponId(p)
  const weapon = WEAPONS[weaponId]
  const sel = selectedStack(p)
  const reserve = weapon.ammo ? countItem(p.inv, weapon.ammo) : weapon.fuel ? countItem(p.inv, weapon.fuel.item) : null
  const focus = focusRef.current
  const soul = p.soul ? SOULS[p.soul] : null
  const clockPct = w.clock.t / 420
  const phaseLabel = !w.clock.running ? 'Beneath' : w.clock.phase === 'day' ? 'Grey hours' : w.clock.phase === 'dusk' ? 'Dusk' : 'Night'
  const wave = w.wave.active ? w.enemies.filter((e) => e.fromWave && e.ai !== 'dead').length + w.wave.toSpawn : 0
  const shownHp = delirium && Math.random() < 0.06 ? Math.round(Math.random() * 100) : p.hp
  const hearth = w.structures.find((s) => s.id === w.hearth.id)
  const preset = PRESETS.find((pr) => pr.id === p.appearance.preset)
  const splinters = splintersHeld(w)
  const meter = (label: string, value: number, max: number, color: string, warn = false) => (
    <div className={`hx-meter${warn ? ' warn' : ''}${delirium && label === 'HP' ? ' flicker' : ''}`} title={`${label} ${Math.round(value)}/${max}`}>
      <span className="hx-meter-label">{label}</span>
      <span className="hx-meter-track"><i style={{ width: `${Math.max(0, Math.min(100, (100 * value) / max))}%`, background: color }} /></span>
    </div>
  )

  return (
    <div className={`hollow-game tier-${tier}${p.state === 'hidden' ? ' is-hidden' : ''}${hudShake ? ' hud-shake' : ''}`}>
      <canvas ref={canvasRef} className="hollow-canvas" tabIndex={0} aria-label="The Hollow — game view" />

      {/* ——— Sleek status block ——— */}
      <div className="hx-status" onClick={() => setPanel({ kind: 'stats' })} role="button" aria-label="Open your stats (K)">
        <div className="hx-portrait" style={{ borderColor: p.color }}>
          {preset ? <img src={assetUrl(preset.portrait)} alt="" /> : <span>{p.name[0]}</span>}
          <b className="hx-level">{p.level}</b>
        </div>
        <div className="hx-col">
          <div className="hx-name"><strong>{p.name}{p.perks ? <span className={`hx-badge ${p.perks.tier}`} title="Supporter"> ★</span> : null}</strong><span className="hx-scrip">¤ {p.scrip}</span></div>
          {meter('HP', shownHp, p.maxHp, '#c0462e', p.hp < p.maxHp * 0.3)}
          {meter('MIND', p.sanity, 100, p.sanity < 20 ? '#9a2a5a' : p.sanity < 40 ? '#a088d0' : '#d8d0c0', p.sanity < 25)}
          {meter('STAM', p.stamina, p.maxStamina, '#8aa082')}
          <div className="hx-mini">
            {meter('FOOD', p.hunger, 100, '#c08a4a', p.hunger < 25)}
            {meter('WARM', p.warmth, 100, p.warmth < 25 ? '#7aa0d0' : '#d07a3a', p.warmth < 25)}
            {meter('H2O', p.thirst ?? 100, 100, '#5a9ac0', (p.thirst ?? 100) < 25)}
          </div>
          <div className="hx-tags">
            <span className={`h-tier-dot ${tier}`} /> {TIER_LABEL[tier]}
            {p.bleeding > 0 && <span className="h-bleed">● Bleeding</span>}
            {p.state === 'hidden' && <span className="hx-hidden">◐ Hidden</span>}
            {p.flashlight.has && <span className="h-battery">{p.flashlight.on ? '☼' : '○'} {Math.round(p.flashlight.battery)}%</span>}
            <span className="hx-splinters" title={`${splinters} of 4 splinters of the bell`}>{[0, 1, 2, 3].map((i) => <i key={i} className={i < splinters ? 'on' : ''} />)}</span>
          </div>
        </div>
      </div>

      <div className="h-hud-tr">
        <div className="h-clock">
          <span>{w.clock.running ? `Day ${w.clock.day} · ${phaseLabel}` : 'Beneath Ashen Vale'}</span>
          {w.clock.running && <span className="h-clock-track"><i style={{ width: `${clockPct * 100}%` }} /><b style={{ left: `${(240 / 420) * 100}%` }} /><b style={{ left: `${(285 / 420) * 100}%` }} /></span>}
          {wave > 0 && <span className="h-wave">{wave} coming</span>}
          {hearth && w.flags.ev_hearth_lit && <span className="h-hearth">Hearth {hearth.lit ? `${Math.round((100 * hearth.hp) / hearth.maxHp)}%` : 'OUT'}</span>}
        </div>
        {w.event && (
          <div className={`hx-event ${w.event.id}`}>
            <strong>{w.event.name}</strong>
            <span>{Math.max(0, Math.ceil(w.event.dur - w.event.t))}s</span>
          </div>
        )}
        {w.finale?.active && <div className="hx-event finale"><strong>The Thirteenth Toll</strong><span>{Math.ceil(w.finale.dur - w.finale.t)}s</span></div>}
        <button className="h-objective" onClick={() => setObjOpen((o) => !o)} aria-expanded={objOpen}>
          <span className="h-obj-chapter">{chapter ? `${chapter.numeral} · ${chapter.title}` : ''}</span>
          <strong>{stepDef ? stepDef.title : 'Keep the Hearth burning'}</strong>
          {objOpen && <p>{stepDef ? stepDef.hint : 'The bell is silent. The nights go on.'}</p>}
        </button>
        {w.quests.active.filter((q) => q.owner === p.id).slice(0, 3).map((q) => (
          <div key={q.id} className="hx-quest">◇ {q.title}</div>
        ))}
      </div>

      {(net.pads?.length ?? 0) > 0 && (
        <div className="hx-team">
          {w.players.filter((o) => o.id !== mainId).map((o) => (
            <div key={o.id} className="hx-team-card" style={{ borderColor: o.color }}>
              <strong style={{ color: o.color }}>{o.name}</strong>
              <span className="hx-meter-track"><i style={{ width: `${(100 * o.hp) / o.maxHp}%`, background: '#c0462e' }} /></span>
              <span className="hx-meter-track"><i style={{ width: `${o.sanity}%`, background: '#d8d0c0' }} /></span>
              <em>{o.state === 'downed' ? 'DOWN' : ITEMS[o.inv[o.selected]?.item ?? '']?.name ?? 'Bare hands'} · ¤{o.scrip}</em>
            </div>
          ))}
        </div>
      )}
      {saveStatus.state !== 'idle' && (
        <div className={`hx-save ${saveStatus.state}`} key={saveStatus.at} title={saveStatus.detail}>
          {saveStatus.state === 'saving' ? '◌ Saving' : saveStatus.state === 'saved' ? '● Saved' : saveStatus.state === 'local' ? '● Saved locally' : '× Save failed'}
        </div>
      )}
      {roomCode && roomMode && (
        <RoomCodeBadge code={roomCode} mode={roomMode} players={w.players.length} persistent={roomPersistent} />
      )}
      {roomNotice && roomCode && roomMode && (
        <RoomCodeNotice
          code={roomCode}
          mode={roomMode}
          players={w.players.length}
          persistent={roomPersistent}
          onClose={() => setRoomNotice(false)}
        />
      )}

      {banner && (
        <div className="hx-banner" key={banner.key}>
          <strong>{banner.name}</strong>
          <span>{banner.text}</span>
        </div>
      )}
      {achieve && <div className="h-achieve" key={achieve.key}>◆ {achieve.name}</div>}
      {intro && <MonsterIntro key={intro.key} id={intro.id} />}

      <div className="h-toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`h-toast ${t.kind ?? ''}`}>
            <strong>{t.text}</strong>
            {t.sub && <span> — {t.sub}</span>}
          </div>
        ))}
      </div>

      {caption && (
        <div className={`h-caption ${caption.who}`} key={caption.id} aria-live="polite">
          {caption.who === 'radio' && <span className="h-caption-tag">RADIO</span>}
          {caption.who === 'ghost' && <img className="h-caption-face" src={assetUrl('assets/img/ghost-girl.png')} alt="" />}
          {caption.who === 'ghost' && <span className="h-caption-tag ghost">THE GIRL</span>}
          {caption.text}
        </div>
      )}

      {focus && !panel && (
        <div className="h-prompt">
          <kbd>E</kbd> {focus.label}
          {focus.hold > 0 && !focus.blocked && <span className="h-prompt-hold"><i style={{ width: `${Math.min(100, (100 * p.interactT) / focus.hold)}%` }} /></span>}
        </div>
      )}
      {p.state === 'downed' && (
        <div className="h-prompt danger">
          Down — {Math.ceil(p.downedT)}s. {w.players.length > 1 ? 'A teammate can revive you. ' : ''}{countItem(p.inv, 'bandage') + countItem(p.inv, 'medkit') > 0 ? 'Hold E to patch yourself up.' : ''}
          {p.interactT > 0 && <span className="h-prompt-hold"><i style={{ width: `${(100 * p.interactT) / 4}%` }} /></span>}
        </div>
      )}
      {p.state === 'possessed' && <div className="h-prompt danger">Something else is wearing you — mash E ({Math.ceil(p.possessedT)}s)</div>}
      {p.state === 'dead' && <div className="h-prompt danger">Ashen Vale is putting you back together…</div>}
      {p.state === 'use' && <div className="h-prompt">Using {sel ? ITEMS[sel.item]?.name : ''}…</div>}
      {p.state === 'reload' && <div className="h-prompt">Reloading…</div>}

      <div className="h-hud-bottom">
        <div className="h-soul" title={soul ? `${soul.ability}: ${soul.abilityDesc}` : 'No soul bound'}>
          {soul && <span className="h-soul-ring" style={{ ['--cd' as string]: `${(1 - p.soulCd / soul.cooldown) * 360}deg`, borderColor: soul.color }}>✧</span>}
        </div>
        <div className="h-hotbar">
          {p.inv.slice(0, p.hotbarSize ?? 6).map((s, i) => (
            <StackView key={i} stack={s} hotkey={String(i + 1)} selected={p.selected === i} onClick={() => actAs(mainId, 'selectSlot', i)} />
          ))}
        </div>
        <div className="h-weapon">
          <strong>{sel ? ITEMS[sel.item]?.name : 'Bare hands'}</strong>
          <span>
            {sel && ITEMS[sel.item]?.kind === 'consumable' ? 'Click to use' : sel && !ITEMS[sel.item]?.weapon ? 'Not a weapon' : weapon.magazine ? `${sel?.loaded ?? 0}/${weapon.magazine} · ${reserve}` : weapon.fuel ? `${reserve} fragments` : weapon.kind === 'thrown' ? `${sel?.count ?? 0} left` : ''}
          </span>
        </div>
      </div>

      <div className="h-keys" aria-hidden="true">H help · K stats · G settlement{w.flags.guide_found ? ' · V guide' : ''}</div>
      {showHelp && (
        <div className="h-help-card" role="dialog" aria-label="Controls">
          <h3>Controls</h3>
          <dl>
            <dt>WASD</dt><dd>Move · Shift run · C crouch · Space dodge</dd>
            <dt>Mouse</dt><dd>Crosshair = exact aim · LMB attacks on press (keep holding for a heavy) · RMB aim/block</dd>
            <dt>V</dt><dd>Field Survival Guide &amp; bestiary (once found)</dd>
            <dt>1–9</dt><dd>Hotbar (pack upgrades add slots 7–9) · T salute (Vanguard supporters)</dd>
            <dt>R / F / Q</dt><dd>Reload · torch · soul ability</dd>
            <dt>E</dt><dd>Interact · hold to search · hide · trade · revive</dd>
            <dt>1–6</dt><dd>Hotbar</dd><dt>Tab</dt><dd>Inventory, crafting, research, skills</dd>
            <dt>B</dt><dd>Build (X demolish)</dd><dt>G</dt><dd>Settlement &amp; properties</dd><dt>K</dt><dd>Your stats</dd>
            <dt>J</dt><dd>Journal &amp; map</dd><dt>O</dt><dd>Objective details</dd><dt>Esc</dt><dd>Pause &amp; rules</dd>
            <dt>Gamepad</dt><dd>Sticks move/aim · RT attack · LT aim · A dodge · X interact · B crouch · Y reload · Back inventory</dd>
          </dl>
          <button className="h-btn small" onClick={() => { setShowHelp(false); setPanel({ kind: 'rules' }) }}>Read the rules</button>{' '}
          <button className="h-btn small ghost" onClick={() => setShowHelp(false)}>Close (H)</button>
        </div>
      )}

      {scare && (
        <div className={`h-scare${scare.image.includes('nurse') ? ' crop' : ''}`} key={scare.key} aria-hidden="true">
          <img src={assetUrl(scare.image)} alt="" />
        </div>
      )}

      {buildMode && (
        <BuildBar w={w} p={p} selected={buildDef} demolish={demolishMode}
          onSelect={(id) => { setBuildDef(id); setDemolishMode(false) }}
          onDemolish={() => setDemolishMode((d) => !d)} onClose={() => setBuildMode(false)} />
      )}

      {panel?.kind === 'inventory' && (
        <InventoryPanel w={w} p={panelWho} act={act} tab={invTab} setTab={setInvTab} onClose={() => setPanel(null)} />
      )}
      {panel?.kind === 'journal' && <JournalPanel w={w} p={p} tab={journalTab} setTab={setJournalTab} onClose={() => setPanel(null)} onRead={(id) => setLore(id)} />}
      {panel?.kind === 'chest' && <ChestPanel w={w} p={p} chestId={panel.id} act={act} onClose={() => setPanel(null)} />}
      {panel?.kind === 'shop' && <ShopPanel w={w} p={p} vendor={panel.vendor} act={act} onClose={() => setPanel(null)} />}
      {panel?.kind === 'board' && <BoardPanel w={w} p={p} act={act} onClose={() => setPanel(null)} />}
      {panel?.kind === 'deed' && <DeedPanel w={w} p={p} id={panel.id} act={act} onClose={() => setPanel(null)} />}
      {panel?.kind === 'npc' && <NpcPanel w={w} id={panel.id} act={act} onClose={() => setPanel(null)} />}
      {panel?.kind === 'base' && <BasePanel w={w} p={p} act={act} onClose={() => setPanel(null)} />}
      {panel?.kind === 'stats' && <StatsPanel w={w} p={p} onClose={() => setPanel(null)} />}
      {panel?.kind === 'rules' && <RulesPanel onClose={() => setPanel(null)} />}
      {panel?.kind === 'supporter' && <SupporterPanel onClose={() => setPanel(null)} inGame={{ worldId: `w${w.seed}`, redeem }} />}
      {panel?.kind === 'guide' && <GuidePanel w={w} start={panel.start} onClose={() => setPanel(null)} />}
      {lore && <LoreReader id={lore} onClose={() => setLore(null)} />}
      {ending && <EndingPanel stage={ending} act={act} onClose={() => setEnding(null)} />}

      {panel?.kind === 'pause' && (
        <div className="h-pause" role="dialog" aria-label="Paused">
          <div className="h-pause-card">
            <p className="h-codex-cat">{net.mode === 'local' ? 'Paused' : 'Menu — the world keeps going online'}</p>
            <h2>{w.base.name}</h2>
            <button className="h-btn" onClick={() => setPanel(null)} autoFocus>Resume</button>
            <button className="h-btn ghost" onClick={() => setPanel({ kind: 'rules' })}>Rules</button>
            <button className="h-btn ghost" onClick={() => setPanel({ kind: 'supporter' })}>Supporter packs ★</button>
            <button className="h-btn ghost" onClick={() => setPanel({ kind: 'stats' })}>Stats</button>
            <button className="h-btn ghost" onClick={() => setPanel({ kind: 'journal' })}>Journal</button>
            <button className="h-btn ghost" onClick={() => { const r = gfxRef.current; if (!r) return; r.setGfxMode(r.gfxMode === 'hd' ? 'classic' : 'hd'); setGfx(r.gfxMode) }}>Graphics: {(gfxRef.current?.gfxMode ?? gfx) === 'hd' ? 'Enhanced (WebGL)' : 'Classic'}</button>
            <button className="h-btn ghost" onClick={onSettings}>Sound &amp; text settings</button>
            {net.mode !== 'client' && <button className="h-btn ghost" onClick={() => save()}>Save now</button>}
            <button className="h-btn ghost" onClick={() => onExit(save())}>{net.mode === 'client' ? 'Leave the campaign' : 'Save and leave'}</button>
            {savedNote && <p className="h-help">{savedNote}</p>}
          </div>
        </div>
      )}

      {chapterDone && (
        <div className="h-pause" role="dialog" aria-label="Chapter complete">
          <div className="h-pause-card chapter">
            <img className="h-chapter-art" src={assetUrl('assets/hollow/chapter-1.jpg')} alt="" />
            <p className="h-codex-cat">Chapter I complete</p>
            <h2>The Awakening</h2>
            <p>The Bellman is silent, and the first Splinter of the Bell is in your hands. Three more things hold the rest: the Listener at Relay 9, the Harvestman in the orchard, the Salt Wife in the marsh.</p>
            <p className="h-help">Chapter II — The Splinters of the Bell — begins. Bring all four splinters to the chapel bell.</p>
            <button className="h-btn" onClick={() => setChapterDone(null)} autoFocus>Go on</button>
          </div>
        </div>
      )}

      {savedNote && !panel && <div className="h-saved">{savedNote}</div>}
    </div>
  )
}
