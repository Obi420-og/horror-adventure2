// Bestiary bookkeeping. First sightings are recorded in systems.ts (updateSanity),
// which emits a 'bestiary' event the UI turns into a monster introduction card.
// This keeps older saves in step: anything a player has seen is in the bestiary.

import type { World } from './types'

export function updateBestiary(w: World) {
  if (Math.floor(w.time) === Math.floor(w.time - 1 / 60)) return
  for (const p of w.players) for (const id of p.seen) if (!w.bestiary.includes(id)) w.bestiary.push(id)
}
