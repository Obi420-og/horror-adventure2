import type { Effect, GameState, Requirement, Scene, Settings, StatKey, Stats, StoryId } from './types'
import { DEFAULT_SETTINGS, SETTINGS_KEY, SHARDS } from './types'
import { SCENES, STORY_STARTS } from './scenes'
import { LORE } from './lore'
import { STORY_ORDER } from './stories'

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
const SAVE_PREFIX = 'ashfall.save.v3.'
const ENDINGS_KEY = 'ashfall.endings.v2'

export const STARTING_STATS: Stats = { resolve: 4, clarity: 6, mark: 0 }

export function createInitialState(storyId: StoryId): GameState {
  return {
    storyId,
    sceneId: STORY_STARTS[storyId],
    stats: { ...STARTING_STATS },
    flags: {},
    items: [],
    lore: [],
    ledger: [],
    entered: [],
    startedAt: Date.now(),
    updatedAt: Date.now(),
    playTime: 0,
    endingId: null,
  }
}

export function hasRequirement(req: Requirement | undefined, state: GameState): boolean {
  if (!req) return true
  const flags = req.flags ?? []
  if (flags.some((f) => !state.flags[f])) return false
  const flagsAny = req.flagsAny ?? []
  if (flagsAny.length > 0 && !flagsAny.some((f) => state.flags[f])) return false
  const notFlags = req.notFlags ?? []
  if (notFlags.some((f) => state.flags[f])) return false
  const items = req.items ?? []
  if (items.some((i) => !state.items.includes(i))) return false
  const itemsAny = req.itemsAny ?? []
  if (itemsAny.length > 0 && !itemsAny.some((i) => state.items.includes(i))) return false
  const notItems = req.notItems ?? []
  if (notItems.some((i) => state.items.includes(i))) return false
  for (const key of ['resolve', 'clarity', 'mark'] as StatKey[]) {
    const min = req.minStats?.[key]
    if (min !== undefined && state.stats[key] < min) return false
    const max = req.maxStats?.[key]
    if (max !== undefined && state.stats[key] > max) return false
  }
  if (req.shards !== undefined && shardCount(state) < req.shards) return false
  if (req.lore && req.lore.some((l) => !state.lore.includes(l))) return false
  return true
}

export function shardCount(state: GameState): number {
  return SHARDS.filter((s) => state.items.includes(s)).length
}

export function applyEffects(state: GameState, effect: Effect | undefined, ledgerId: string): GameState {
  if (!effect) return state
  const next: GameState = {
    ...state,
    flags: { ...state.flags },
    items: [...state.items],
    lore: [...state.lore],
    ledger: [...state.ledger],
    stats: { ...state.stats },
  }
  for (const f of effect.flags ?? []) next.flags[f] = true
  for (const f of effect.unflags ?? []) delete next.flags[f]
  for (const item of effect.items ?? []) {
    if (!next.items.includes(item)) next.items.push(item)
  }
  for (const item of effect.removeItems ?? []) {
    next.items = next.items.filter((i) => i !== item)
  }
  for (const key of ['resolve', 'clarity', 'mark'] as StatKey[]) {
    const delta = effect.stats?.[key]
    if (delta !== undefined) next.stats[key] = clamp(next.stats[key] + delta, key === 'clarity' ? 1 : 0, 10)
  }
  for (const lore of effect.lore ?? []) {
    if (LORE[lore] && !next.lore.includes(lore)) next.lore.push(lore)
  }
  if (effect.ledger && !next.ledger.some((e) => e.text === effect.ledger)) {
    next.ledger.push({ id: `${ledgerId}:${next.ledger.length}`, text: effect.ledger, scene: state.sceneId })
  }
  return next
}

/** Apply the entry effects of a scene, exactly once. */
export function enterScene(state: GameState, sceneId: string): GameState {
  const scene = SCENES[sceneId]
  if (!scene) return state
  let next = { ...state, sceneId }
  if (scene.enter && !next.entered.includes(sceneId)) {
    next = applyEffects(next, scene.enter, `${sceneId}:enter`)
  }
  if (!next.entered.includes(sceneId)) {
    next = { ...next, entered: [...next.entered, sceneId] }
  }
  if (scene.kind === 'ending' && scene.ending) {
    next = { ...next, endingId: scene.ending.id }
  }
  next.updatedAt = Date.now()
  return next
}

export interface TransitionResult {
  state: GameState
  statsChanged: boolean
}

export function makeChoice(state: GameState, choiceIndex: number): TransitionResult {
  const scene = SCENES[state.sceneId]
  const choice = scene?.choices?.[choiceIndex]
  if (!choice || !hasRequirement(choice.req, state)) {
    return { state, statsChanged: false }
  }
  const before = { ...state.stats }
  let next = applyEffects(state, choice.effects, `${state.sceneId}:${choiceIndex}`)
  next = enterScene(next, choice.next)
  const statsChanged = (['resolve', 'clarity', 'mark'] as StatKey[]).some((k) => before[k] !== next.stats[k])
  return { state: next, statsChanged }
}

export function continueBell(state: GameState): GameState {
  const scene = SCENES[state.sceneId]
  if (!scene?.next) return state
  return enterScene(state, scene.next)
}

export function resolveChase(state: GameState, escaped: boolean): GameState {
  const scene = SCENES[state.sceneId]
  const chase = scene?.chase
  if (!chase) return state
  const target = escaped ? chase.escape : chase.caught
  const effects = escaped ? chase.escapeEffects : chase.caughtEffects
  let next = applyEffects(
    { ...state, flags: { ...state.flags } },
    { ...effects, flags: [...(effects?.flags ?? []), escaped ? 'chaseEscaped' : 'chaseCaught'] },
    `${scene.id}:chase`,
  )
  next = enterScene(next, target)
  return next
}

export function markScareSeen(state: GameState, flag: string): GameState {
  if (state.flags[flag]) return state
  const next = { ...state, flags: { ...state.flags, [flag]: true }, updatedAt: Date.now() }
  saveGame(next)
  return next
}

export function loadGame(storyId: StoryId): GameState | null {
  try {
    const raw = localStorage.getItem(`${SAVE_PREFIX}${storyId}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as GameState
    if (!parsed || parsed.storyId !== storyId) return null
    if (typeof parsed.sceneId !== 'string' || !SCENES[parsed.sceneId]) return null
    return {
      ...createInitialState(storyId),
      ...parsed,
      storyId,
      stats: { ...STARTING_STATS, ...parsed.stats },
      flags: parsed.flags ?? {},
      items: parsed.items ?? [],
      lore: parsed.lore ?? [],
      ledger: parsed.ledger ?? [],
      entered: parsed.entered ?? [],
    }
  } catch {
    return null
  }
}

export function loadAllSaves(): Partial<Record<StoryId, GameState>> {
  const saves: Partial<Record<StoryId, GameState>> = {}
  for (const storyId of STORY_ORDER) {
    const save = loadGame(storyId)
    if (save && !save.endingId) saves[storyId] = save
  }
  return saves
}

export function saveGame(state: GameState) {
  try {
    localStorage.setItem(`${SAVE_PREFIX}${state.storyId}`, JSON.stringify(state))
  } catch {
    /* storage can be unavailable in private mode */
  }
}

export function clearSave(storyId: StoryId) {
  try {
    localStorage.removeItem(`${SAVE_PREFIX}${storyId}`)
  } catch {
    /* ignore */
  }
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    /* ignore */
  }
}

export function loadEndings(): string[] {
  try {
    const raw = localStorage.getItem(ENDINGS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function recordEnding(storyId: StoryId, endingId: string): string[] {
  const key = `${storyId}:${endingId}`
  const current = loadEndings()
  if (!current.includes(key)) {
    const next = [...current, key]
    try {
      localStorage.setItem(ENDINGS_KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
    return next
  }
  return current
}

export function getScene(id: string): Scene | undefined {
  return SCENES[id]
}

export function getVisibleText(state: GameState, scene: Scene): string[] {
  const extra = (scene.conditional ?? [])
    .filter((c) => hasRequirement(c.req, state))
    .map((c) => c.text)
  return [...scene.text, ...extra]
}

export function getStatLabel(key: StatKey): string {
  return key === 'resolve' ? 'Resolve' : key === 'clarity' ? 'Clarity' : 'Mark'
}

export function getStatDelta(before: Stats, after: Stats): Partial<Stats> {
  const delta: Partial<Stats> = {}
  for (const key of ['resolve', 'clarity', 'mark'] as StatKey[]) {
    if (before[key] !== after[key]) delta[key] = after[key] - before[key]
  }
  return delta
}
