import type { Scene, StoryId } from '../types'
import { ITEMS } from '../types'
import { LORE } from '../lore'
import { STORY_ORDER, STORIES } from '../stories'
import { prologueScenes } from './prologue'
import { wardScenes } from './ward'
import { choirScenes } from './choir'
import { orchardScenes } from './orchard'
import { tideScenes } from './tide'
import { endingScenes } from './endings'
import { saltScenes } from './salt'
import { hushScenes } from './hush'

const bellScenes: Scene[] = [
  ...prologueScenes,
  ...wardScenes,
  ...choirScenes,
  ...orchardScenes,
  ...tideScenes,
  ...endingScenes,
]

export const STORY_SCENES: Record<StoryId, Scene[]> = {
  bell: bellScenes,
  salt: saltScenes,
  hush: hushScenes,
}

export const STORY_STARTS: Record<StoryId, string> = {
  bell: 'arrival',
  salt: 'salt_arrival',
  hush: 'hush_arrival',
}

export const SCENE_LIST: Scene[] = STORY_ORDER.flatMap((id) => STORY_SCENES[id])

export const SCENES: Record<string, Scene> = Object.fromEntries(SCENE_LIST.map((s) => [s.id, s]))

export const START_SCENE = STORY_STARTS.bell

export function getStoryEndings(storyId: StoryId) {
  return STORY_SCENES[storyId]
    .filter((scene) => scene.kind === 'ending' && scene.ending)
    .map((scene) => scene.ending!)
}

export function validateScenes() {
  const errors: string[] = []
  const ids = new Set(SCENE_LIST.map((s) => s.id))
  const storyOfScene = new Map<string, StoryId>()
  for (const storyId of STORY_ORDER) {
    for (const scene of STORY_SCENES[storyId]) storyOfScene.set(scene.id, storyId)
  }

  for (const scene of SCENE_LIST) {
    if (scene.kind === 'bell' && (!scene.next || !ids.has(scene.next))) {
      errors.push(`Bell scene ${scene.id} has no valid next scene.`)
    }
    if (scene.kind === 'ending' && !scene.ending) {
      errors.push(`Ending scene ${scene.id} has no ending metadata.`)
    }
    if (scene.kind === 'scene' && (!scene.choices || scene.choices.length === 0)) {
      errors.push(`Scene ${scene.id} has no choices.`)
    }
    if (scene.kind === 'chase') {
      if (!scene.chase) errors.push(`Chase scene ${scene.id} has no chase config.`)
      else {
        const { escape, caught } = scene.chase
        if (!ids.has(escape)) errors.push(`Chase ${scene.id} escapes to missing scene ${escape}.`)
        if (!ids.has(caught)) errors.push(`Chase ${scene.id} is caught at missing scene ${caught}.`)
        if (scene.chase.rounds.length === 0) errors.push(`Chase ${scene.id} has no rounds.`)
        for (const [i, round] of scene.chase.rounds.entries()) {
          if (!round.options.some((option) => option.correct)) {
            errors.push(`Chase ${scene.id} round ${i + 1} has no correct option.`)
          }
        }
      }
    }
    for (const choice of scene.choices ?? []) {
      if (!ids.has(choice.next)) errors.push(`Choice in ${scene.id} points to missing scene ${choice.next}.`)
    }
    const effects = [scene.enter, ...(scene.choices ?? []).map((choice) => choice.effects)]
    for (const effect of effects) {
      for (const lore of effect?.lore ?? []) {
        if (!LORE[lore]) errors.push(`Unknown lore id "${lore}" in ${scene.id}.`)
      }
      for (const item of effect?.items ?? []) {
        if (!ITEMS[item]) errors.push(`Unknown item id "${item}" in ${scene.id}.`)
      }
      for (const item of effect?.removeItems ?? []) {
        if (!ITEMS[item]) errors.push(`Unknown removed item id "${item}" in ${scene.id}.`)
      }
    }
  }

  // Each story is reached only from its own start.
  for (const storyId of STORY_ORDER) {
    const start = STORY_STARTS[storyId]
    if (!ids.has(start)) {
      errors.push(`Story ${storyId} starts at missing scene ${start}.`)
      continue
    }
    const reachable = new Set<string>([start])
    const queue = [start]
    while (queue.length) {
      const id = queue.shift()!
      const scene = SCENES[id]
      if (!scene) continue
      const nexts = [scene.next, scene.chase?.escape, scene.chase?.caught, ...(scene.choices ?? []).map((c) => c.next)]
        .filter(Boolean) as string[]
      for (const next of nexts) {
        if (!reachable.has(next) && SCENES[next]) {
          const belongs = storyOfScene.get(next)
          if (belongs !== storyId) {
            errors.push(`Story ${storyId} links into scene ${next} from another story.`)
            continue
          }
          reachable.add(next)
          queue.push(next)
        }
      }
    }
    for (const scene of STORY_SCENES[storyId]) {
      if (!reachable.has(scene.id)) errors.push(`Scene ${scene.id} in story ${storyId} is unreachable.`)
    }
  }

  // Every lore page should be discoverable somewhere.
  const referencedLore = new Set<string>()
  for (const scene of SCENE_LIST) {
    for (const lore of scene.enter?.lore ?? []) referencedLore.add(lore)
    for (const choice of scene.choices ?? []) {
      for (const lore of choice.effects?.lore ?? []) referencedLore.add(lore)
    }
  }
  for (const id of Object.keys(LORE)) {
    if (!referencedLore.has(id)) errors.push(`Lore entry ${id} is never unlocked.`)
  }

  for (const storyId of STORY_ORDER) {
    if (getStoryEndings(storyId).length === 0) errors.push(`Story ${storyId} has no endings.`)
    if (!STORIES[storyId]) errors.push(`Story metadata missing for ${storyId}.`)
  }

  return errors
}
