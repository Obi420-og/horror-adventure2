// The Field Survival Guide (found near the start) and the hidden easter eggs.

import type { Player, Special, World } from './types'
import { addItem, makeStack } from './inventory'
import { emit, fire, giveXp, stat } from './world'
import { EGGS } from '../content/guide'

export const EGG_LABEL: Record<string, string> = Object.fromEntries(Object.entries(EGGS).map(([k, v]) => [k, v.label]))

export function takeGuide(w: World, p: Player, s: Special) {
  s.done = true
  addItem(p.inv, 'guide', 1)
  w.flags.guide_found = true
  for (const o of w.players) if (o.id !== p.id) addItem(o.inv, 'guide', 1)
  emit(w, { type: 'sound', name: 'page', x: p.x, y: p.y, vol: 0.8 })
  emit(w, { type: 'toast', text: 'Field Survival Guide', sub: 'Press V any time to read it. It fills in as you learn.' })
  emit(w, { type: 'guide', chapter: 'basics' })
  fire(w, 'guide_found')
}

export function interactEgg(w: World, p: Player, s: Special) {
  const egg = EGGS[s.data]
  if (!egg) return
  s.done = true
  stat(w, 'secrets')
  giveXp(w, p, 40)
  w.flags[`egg_${s.data}`] = true
  if (egg.loot) {
    for (const [item, n] of egg.loot) {
      const left = addItem(p.inv, item, n)
      if (left > 0) w.pickups.push({ id: w.nextId++, x: s.x, y: s.y, stack: makeStack(item, left), t: 0 })
    }
  }
  if (egg.sanity) p.sanity = Math.max(0, Math.min(100, p.sanity + egg.sanity))
  if (egg.sound) emit(w, { type: 'sound', name: egg.sound, x: s.x, y: s.y, vol: 0.8 })
  if (egg.scare) emit(w, { type: 'scream', intensity: 0.5 })
  emit(w, { type: 'narrate', line: egg.text, clip: egg.clip })
  emit(w, { type: 'toast', text: `Secret found: ${egg.name}`, sub: `${Object.keys(EGGS).filter((k) => w.flags[`egg_${k}`]).length} of ${Object.keys(EGGS).length} secrets` })
  if (Object.keys(EGGS).every((k) => w.flags[`egg_${k}`])) fire(w, 'all_secrets')
}
