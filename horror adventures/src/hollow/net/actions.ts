// Every discrete thing a player can ask the world to do, by name. The UI calls
// actions through this table so the same request works locally, as the host,
// or sent over the network from a client.

import type { Player, World } from '../sim/types'
import { build, craft, demolish, dropItem, moveItem, research, setActiveSoul, spendSkill, useItem } from '../sim/actions'
import { abandonQuest, acceptQuest, barter, buy, claimProperty, sell, turnInQuest, upgradeHearth, upgradeProperty } from '../sim/economy'
import { setNpcJob } from '../sim/npc'
import { chooseEnding } from '../sim/objective'
import { setActor } from '../sim/world'

type Fn = (w: World, p: Player, ...args: never[]) => string | null

export const ACTIONS: Record<string, Fn> = {
  build: build as Fn,
  demolish: demolish as Fn,
  craft: craft as Fn,
  research: research as Fn,
  moveItem: moveItem as Fn,
  dropItem: dropItem as Fn,
  useItem: useItem as Fn,
  spendSkill: spendSkill as Fn,
  setActiveSoul: setActiveSoul as Fn,
  buy: buy as Fn,
  sell: sell as Fn,
  barter: barter as Fn,
  claimProperty: claimProperty as Fn,
  upgradeProperty: upgradeProperty as Fn,
  acceptQuest: acceptQuest as Fn,
  turnInQuest: turnInQuest as Fn,
  abandonQuest: abandonQuest as Fn,
  upgradeHearth: upgradeHearth as Fn,
  setNpcJob: setNpcJob as Fn,
  chooseEnding: ((w: World, _p: Player, choice: 'seal' | 'remember') => chooseEnding(w, choice)) as Fn,
  selectSlot: ((_w: World, p: Player, i: number) => {
    if (i >= 0 && i < (p.hotbarSize ?? 6)) p.selected = i
    return null
  }) as Fn,
  emote: ((_w: World, p: Player) => {
    if (!p.perks || p.perks.tier !== 'tier_10' || p.emoteT > 0) return null
    p.emoteT = 2.4
    return null
  }) as Fn,
  renameBase: ((w: World, _p: Player, name: string, banner: string) => {
    w.base.name = String(name).slice(0, 28) || w.base.name
    if (/^#[0-9a-f]{6}$/i.test(banner)) w.base.banner = banner
    return null
  }) as Fn,
}

export type ActionName = keyof typeof ACTIONS

/** Run an action for a player on this machine (local play or the host). */
export function runAction(w: World, playerId: string, name: string, args: unknown[]): string | null {
  const fn = ACTIONS[name]
  const p = w.players.find((o) => o.id === playerId)
  if (!fn || !p) return 'Unknown action.'
  setActor(p.id)
  try {
    return (fn as (w: World, p: Player, ...a: unknown[]) => string | null)(w, p, ...args)
  } finally {
    setActor(null)
  }
}
