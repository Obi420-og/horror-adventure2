import { useState } from 'react'
import { ITEMS, RARITY_COLOR, itemValue } from '../content/items'
import { NPC_JOBS, PROPERTY_GROUPS, RULES, UPGRADE_COST, UPGRADE_NAMES, VENDORS } from '../content/economy'
import { HEARTH_LEVELS, STRUCTURES } from '../content/structures'
import { CHAPTERS } from '../content/quests'
import { DIFFICULTY } from '../content/presets'
import type { Player, World } from '../sim/types'
import { buyPrice, comfort, currentRent, groupOwner, questProgress, sellPrice, barterValue, vendorOpen } from '../sim/economy'
import { countItem } from '../sim/inventory'
import { splintersHeld } from '../sim/objective'
import { xpForLevel } from '../sim/world'
import { assetUrl } from '../../audio/AudioEngine'
import { Cost, ItemIcon, Panel } from './common'
import type { Act } from './panels'

// ——— Vendors ———

export function ShopPanel({ w, p, vendor, act, onClose }: { w: World; p: Player; vendor: string; act: Act; onClose: () => void }) {
  const v = VENDORS[vendor]
  const [tab, setTab] = useState<'buy' | 'sell' | 'barter'>('buy')
  const [want, setWant] = useState<string | null>(null)
  const [offer, setOffer] = useState<Record<number, number>>({})
  if (!v) return null
  const stock = w.vendorStock[vendor] ?? []
  const open = vendorOpen(w, vendor)
  const offerValue = Object.entries(offer).reduce((n, [slot, c]) => {
    const s = p.inv[Number(slot)]
    return s ? n + barterValue(p, s.item, c) : n
  }, 0)
  const wantLine = stock.find((s) => s.item === want)
  const wantPrice = wantLine ? buyPrice(w, p, wantLine.price) : 0
  return (
    <Panel title={`${v.name} — ${v.title}`} onClose={onClose} wide>
      <p className="h-shop-greet">“{v.greeting}”</p>
      <div className="h-shop-top">
        <span className="h-scrip">¤ {p.scrip} scrip</span>
        {!open && <span className="h-err">Not trading yet.</span>}
      </div>
      <nav className="h-tabs" role="tablist">
        {(['buy', 'sell', 'barter'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>
        ))}
      </nav>
      {tab === 'buy' && (
        <div className="h-shop-grid">
          {stock.map((s) => {
            const def = ITEMS[s.item]
            const price = buyPrice(w, p, s.price)
            return (
              <div key={s.item} className={`h-shop-item${s.qty <= 0 ? ' out' : ''}`}>
                <ItemIcon item={s.item} size={36} />
                <div>
                  <strong style={{ color: RARITY_COLOR[def.rarity] }}>{def.name}</strong>
                  <span className="h-meta">{s.qty > 0 ? `${s.qty} left` : 'Sold out'} · you have {countItem(p.inv, s.item)}</span>
                </div>
                <div className="h-shop-buy">
                  <span className="h-price">¤ {price}</span>
                  <button className="h-btn small" disabled={!open || s.qty <= 0 || p.scrip < price} onClick={() => act('buy', vendor, s.item, 1)}>Buy</button>
                  {def.stack > 1 && <button className="h-btn small ghost" disabled={!open || s.qty <= 0 || p.scrip < price * 5} onClick={() => act('buy', vendor, s.item, 5)}>×5</button>}
                </div>
              </div>
            )
          })}
        </div>
      )}
      {tab === 'sell' && (
        <div className="h-shop-grid">
          {p.inv.map((s, i) => {
            if (!s) return null
            const def = ITEMS[s.item]
            const price = sellPrice(w, p, vendor, s.item)
            const can = def.kind !== 'key' && def.kind !== 'currency' && price > 0
            return (
              <div key={i} className={`h-shop-item${can ? '' : ' out'}`}>
                <ItemIcon item={s.item} size={36} />
                <div>
                  <strong>{def.name}{s.count > 1 ? ` ×${s.count}` : ''}</strong>
                  <span className="h-meta">{can ? `¤ ${price} each` : 'Not for sale'}</span>
                </div>
                <div className="h-shop-buy">
                  <button className="h-btn small" disabled={!open || !can} onClick={() => act('sell', vendor, i, 1)}>Sell</button>
                  {s.count > 1 && <button className="h-btn small ghost" disabled={!open || !can} onClick={() => act('sell', vendor, i, s.count)}>All</button>}
                </div>
              </div>
            )
          })}
        </div>
      )}
      {tab === 'barter' && (
        <div className="h-barter">
          <div>
            <p className="h-sub">1 · Choose what you want</p>
            <div className="h-barter-want">
              {stock.filter((s) => s.qty > 0).map((s) => (
                <button key={s.item} className={`h-barter-pick${want === s.item ? ' on' : ''}`} onClick={() => setWant(s.item)} title={ITEMS[s.item].name}>
                  <ItemIcon item={s.item} size={30} />
                  <span>¤{buyPrice(w, p, s.price)}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="h-sub">2 · Offer goods (click to add, right-click to remove)</p>
            <div className="h-barter-want">
              {p.inv.map((s, i) => {
                if (!s || ITEMS[s.item].kind === 'key' || ITEMS[s.item].kind === 'currency') return null
                const n = offer[i] ?? 0
                return (
                  <button key={i} className={`h-barter-pick${n ? ' on' : ''}`} onClick={() => setOffer({ ...offer, [i]: Math.min(s.count, n + 1) })} onContextMenu={(e) => { e.preventDefault(); setOffer({ ...offer, [i]: Math.max(0, n - 1) }) }} title={`${ITEMS[s.item].name} — worth ${barterValue(p, s.item, 1)}`}>
                    <ItemIcon item={s.item} size={30} />
                    <span>{n}/{s.count}</span>
                  </button>
                )
              })}
            </div>
          </div>
          <div className="h-barter-sum">
            <span>Offer worth <strong>{offerValue}</strong> · they want <strong>{want ? wantPrice : '—'}</strong></span>
            <button className="h-btn" disabled={!want || offerValue < wantPrice || !open} onClick={() => {
              act('barter', vendor, want, Object.entries(offer).filter(([, c]) => c > 0).map(([slot, count]) => ({ slot: Number(slot), count })))
              setOffer({})
            }}>Trade</button>
          </div>
        </div>
      )}
    </Panel>
  )
}

// ——— Notice board ———

export function BoardPanel({ w, p, act, onClose }: { w: World; p: Player; act: Act; onClose: () => void }) {
  const mine = w.quests.active.filter((q) => q.owner === p.id)
  return (
    <Panel title="Notice Board" onClose={onClose} wide>
      <div className="h-board">
        <section>
          <p className="h-sub">Pinned requests — new ones each dawn</p>
          {w.quests.offers.length === 0 && <p className="h-help">Nothing pinned. Come back at dawn.</p>}
          {w.quests.offers.map((q) => (
            <article key={q.id} className="h-note">
              <h4>{q.title}</h4>
              <p>{q.text}</p>
              <p className="h-reward">¤ {q.reward.scrip} · {q.reward.xp} XP{q.reward.item ? ` · ${ITEMS[q.reward.item[0]].name} ×${q.reward.item[1]}` : ''}</p>
              <button className="h-btn small" disabled={mine.length >= 3} onClick={() => act('acceptQuest', q.id)}>Take it</button>
            </article>
          ))}
        </section>
        <section>
          <p className="h-sub">Your requests ({mine.length}/3)</p>
          {mine.length === 0 && <p className="h-help">You are not carrying any requests.</p>}
          {mine.map((q) => {
            const prog = questProgress(w, q, p)
            return (
              <article key={q.id} className="h-note mine">
                <h4>{q.title}</h4>
                <div className="h-qbar"><i style={{ width: `${(100 * prog) / q.count}%` }} /></div>
                <p className="h-meta">{prog}/{q.count} · ¤ {q.reward.scrip}</p>
                <div className="h-row">
                  <button className="h-btn small" disabled={prog < q.count} onClick={() => act('turnInQuest', q.id)}>Turn in</button>
                  <button className="h-btn small ghost" onClick={() => act('abandonQuest', q.id)}>Abandon</button>
                </div>
              </article>
            )
          })}
        </section>
      </div>
    </Panel>
  )
}

// ——— Deeds and properties ———

export function DeedPanel({ w, p, id, act, onClose }: { w: World; p: Player; id: number; act: Act; onClose: () => void }) {
  const pr = w.properties.find((o) => o.id === id)
  if (!pr) return null
  const g = PROPERTY_GROUPS[pr.group]
  const owner = w.players.find((o) => o.id === pr.owner)
  const set = w.properties.filter((o) => o.group === pr.group)
  const locked = pr.locked && !w.flags[pr.locked]
  return (
    <Panel title="Deed" onClose={onClose}>
      <div className="h-deed" style={{ borderColor: g.color }}>
        <div className="h-deed-band" style={{ background: g.color }}>{g.name}</div>
        <h3>{pr.name}</h3>
        <table className="h-deed-rent">
          <tbody>
            {pr.rent.map((r, i) => (
              <tr key={i} className={pr.owner && pr.level === i ? 'on' : ''}><td>{UPGRADE_NAMES[i]}</td><td>¤ {r} / dawn</td></tr>
            ))}
            <tr><td>Own all of {g.name}</td><td>rent ×2</td></tr>
          </tbody>
        </table>
        <p className="h-meta">Street: {set.map((o) => `${o.name}${o.owner ? ` (${w.players.find((x) => x.id === o.owner)?.name ?? '—'})` : ''}`).join(' · ')}</p>
        {locked ? (
          <p className="h-err">Something still lives here. Reclaim it first.</p>
        ) : pr.owner === p.id ? (
          <>
            <p>Yours. Paying <strong>¤ {currentRent(w, pr.id)}</strong> each dawn{groupOwner(w, pr.group) === p.id ? ' (whole street owned — doubled)' : ''}.</p>
            {pr.level < 3 && <button className="h-btn" disabled={p.scrip < UPGRADE_COST(pr.price, pr.level + 1)} onClick={() => act('upgradeProperty', pr.id)}>Upgrade to “{UPGRADE_NAMES[pr.level + 1]}” — ¤ {UPGRADE_COST(pr.price, pr.level + 1)}</button>}
          </>
        ) : owner ? (
          <p>Owned by <strong style={{ color: owner.color }}>{owner.name}</strong>.</p>
        ) : (
          <button className="h-btn" disabled={p.scrip < pr.price} onClick={() => act('claimProperty', pr.id)}>Claim for ¤ {pr.price}</button>
        )}
        <p className="h-help">You have ¤ {p.scrip}.</p>
      </div>
    </Panel>
  )
}

export function PropertyList({ w }: { w: World }) {
  const groups = Object.keys(PROPERTY_GROUPS)
  return (
    <div className="h-props">
      {groups.map((g) => (
        <section key={g}>
          <h4 style={{ color: PROPERTY_GROUPS[g].color }}>{PROPERTY_GROUPS[g].name}</h4>
          {w.properties.filter((pr) => pr.group === g).map((pr) => {
            const owner = w.players.find((o) => o.id === pr.owner)
            return (
              <div key={pr.id} className="h-prop-row">
                <span className="h-prop-swatch" style={{ background: PROPERTY_GROUPS[g].color }} />
                <span>{pr.name}</span>
                <span className="h-meta">{owner ? `${owner.name} · ${UPGRADE_NAMES[pr.level]} · ¤${currentRent(w, pr.id)}` : pr.locked && !w.flags[pr.locked] ? 'Unreclaimed' : `For sale · ¤${pr.price}`}</span>
              </div>
            )
          })}
        </section>
      ))}
    </div>
  )
}

// ——— Helpers ———

export function NpcPanel({ w, id, act, onClose }: { w: World; id: number; act: Act; onClose: () => void }) {
  const n = w.npcs.find((o) => o.id === id)
  if (!n) return null
  return (
    <Panel title={n.name} onClose={onClose}>
      <p className="h-help">Currently: <strong>{n.job === 'idle' ? 'resting' : NPC_JOBS.find((j) => j.id === n.job)?.name ?? n.job}</strong>. Helpers bring what they gather to the nearest stockpile or chest — build a Stockpile near the Hearth.</p>
      <div className="h-jobs">
        {NPC_JOBS.map((j) => (
          <button key={j.id} className={`h-diff-opt${n.job === j.id ? ' on' : ''}`} onClick={() => act('setNpcJob', n.id, j.id)}>
            <strong>{j.name}</strong>
            <span>{j.desc}</span>
          </button>
        ))}
        <button className={`h-diff-opt${n.job === 'idle' ? ' on' : ''}`} onClick={() => act('setNpcJob', n.id, 'idle')}>
          <strong>Rest</strong>
          <span>Stay by the fire.</span>
        </button>
      </div>
    </Panel>
  )
}

// ——— Base management ———

export function BasePanel({ w, p, act, onClose }: { w: World; p: Player; act: Act; onClose: () => void }) {
  const [name, setName] = useState(w.base.name)
  const lvl = HEARTH_LEVELS[w.hearthLevel]
  const next = HEARTH_LEVELS[w.hearthLevel + 1]
  const c = comfort(w)
  const counts = new Map<string, number>()
  for (const s of w.structures) counts.set(s.def, (counts.get(s.def) ?? 0) + 1)
  return (
    <Panel title="Settlement" onClose={onClose} wide>
      <div className="h-base">
        <section>
          <label className="h-cc-row wide"><span className="h-cc-label">Name</span><input className="h-input" value={name} maxLength={28} onChange={(e) => setName(e.target.value)} onBlur={() => act('renameBase', name, w.base.banner)} /></label>
          <div className="h-cc-row wide">
            <span className="h-cc-label">Banner</span>
            <span className="h-swatches">
              {['#8a2a24', '#2f3640', '#3d4a42', '#6b4b2a', '#5a3f70', '#c6a268', '#e3dac6'].map((col) => (
                <button key={col} className={`h-swatch${w.base.banner === col ? ' on' : ''}`} style={{ background: col }} onClick={() => act('renameBase', name, col)} aria-label={`Banner ${col}`} />
              ))}
            </span>
          </div>
          <div className="h-stat-cards">
            <div className="h-stat-card"><span>Hearth</span><strong>{lvl.name}</strong><em>radius {lvl.radius}</em></div>
            <div className="h-stat-card"><span>Comfort</span><strong>{c}</strong><em>+{(c / 60).toFixed(1)} Sanity/s at home</em></div>
            <div className="h-stat-card"><span>Helpers</span><strong>{w.npcs.filter((n) => n.recruited && !n.vendor).length}</strong><em>{w.npcs.filter((n) => n.vendor).length} vendors</em></div>
            <div className="h-stat-card"><span>Structures</span><strong>{w.structures.length - 1}</strong><em>{counts.get('turret') ?? 0} turrets · {counts.get('stockpile') ?? 0} stockpiles</em></div>
          </div>
          {next ? (
            <div className="h-upgrade">
              <p><strong>Upgrade to {next.name}</strong> — brighter, tougher, a wider circle to build in (radius {next.radius}).</p>
              <Cost cost={next.cost} have={(i) => countItem(p.inv, i)} />
              <button className="h-btn" onClick={() => act('upgradeHearth')}>Upgrade the Hearth</button>
            </div>
          ) : <p className="h-help">The Great Hearth burns as bright as it can.</p>}
        </section>
        <section>
          <p className="h-sub">Helpers</p>
          {w.npcs.filter((n) => n.recruited && !n.vendor).map((n) => (
            <div key={n.id} className="h-prop-row"><span>{n.name}</span><span className="h-meta">{n.job} · {n.state}</span></div>
          ))}
          {!w.npcs.some((n) => n.recruited && !n.vendor) && <p className="h-help">No one yet. Survivors call for help out in the Vale — find them and lead them home.</p>}
          <p className="h-sub">Properties</p>
          <PropertyList w={w} />
        </section>
      </div>
    </Panel>
  )
}

// ——— Sleek stat sheet ———

export function StatsPanel({ w, p, onClose }: { w: World; p: Player; onClose: () => void }) {
  const owned = w.properties.filter((pr) => pr.owner === p.id)
  const rent = owned.reduce((n, pr) => n + currentRent(w, pr.id), 0)
  const net = p.inv.reduce((n, s) => (s ? n + itemValue(s.item) * s.count : n), 0)
  const ch = CHAPTERS.find((c) => c.id === w.quest.chapter)
  const ring = (v: number, max: number, color: string, label: string) => {
    const pct = Math.max(0, Math.min(1, v / max))
    return (
      <div className="h-ring" style={{ ['--p' as string]: `${pct * 360}deg`, ['--c' as string]: color }}>
        <span><strong>{Math.round(v)}</strong><em>{label}</em></span>
      </div>
    )
  }
  return (
    <Panel title={p.name} onClose={onClose} wide className="h-stats-panel">
      <div className="h-sheet">
        <div className="h-rings">
          {ring(p.hp, p.maxHp, '#b8442e', 'Health')}
          {ring(p.sanity, 100, '#b8a0e0', 'Sanity')}
          {ring(p.hunger, 100, '#c08a4a', 'Food')}
          {ring(p.warmth, 100, '#d07a3a', 'Warmth')}
          {ring(p.stamina, p.maxStamina, '#8aa082', 'Stamina')}
        </div>
        <div className="h-stat-cards">
          <div className="h-stat-card"><span>Level</span><strong>{p.level}</strong><em>{p.xp}/{xpForLevel(p.level)} XP · {p.skillPoints} points</em></div>
          <div className="h-stat-card gold"><span>Scrip</span><strong>¤ {p.scrip}</strong><em>goods worth ¤{net}</em></div>
          <div className="h-stat-card"><span>Properties</span><strong>{owned.length}</strong><em>¤{rent} rent each dawn</em></div>
          <div className="h-stat-card violet"><span>Splinters</span><strong>{splintersHeld(w)}/4</strong><em>{ch ? `Chapter ${ch.numeral} · ${ch.title}` : ''}</em></div>
          <div className="h-stat-card"><span>Nights</span><strong>{w.stats.nights ?? 0}</strong><em>day {w.clock.day} · {DIFFICULTY[w.difficulty].name}</em></div>
          <div className="h-stat-card"><span>Kills</span><strong>{w.stats.kills ?? 0}</strong><em>{w.stats.bounties ?? 0} bounties</em></div>
          <div className="h-stat-card"><span>Requests</span><strong>{w.stats.quests_done ?? 0}</strong><em>{w.quests.active.filter((q) => q.owner === p.id).length} active</em></div>
          <div className="h-stat-card"><span>Rescued</span><strong>{w.stats.rescued ?? 0}</strong><em>{w.stats.revives ?? 0} revives</em></div>
          <div className="h-stat-card"><span>Built</span><strong>{w.stats.built ?? 0}</strong><em>{w.stats.crafted ?? 0} crafted</em></div>
          <div className="h-stat-card"><span>Rent earned</span><strong>¤ {w.stats.rent ?? 0}</strong><em>¤{w.stats.scrip_spent ?? 0} spent</em></div>
          <div className="h-stat-card"><span>Lore</span><strong>{w.lore.length}</strong><em>{w.achievements.length} achievements</em></div>
          <div className="h-stat-card"><span>Hid</span><strong>{w.stats.hid ?? 0}</strong><em>{w.stats.deaths ?? 0} deaths</em></div>
        </div>
        {w.players.length > 1 && (
          <div className="h-team">
            {w.players.map((o) => (
              <div key={o.id} className="h-team-row">
                <span className="h-prop-swatch" style={{ background: o.color }} />
                <strong>{o.name}</strong>
                <span className="h-meta">Lv {o.level} · ¤{o.scrip} · {w.properties.filter((pr) => pr.owner === o.id).length} properties · {o.state}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Panel>
  )
}

// ——— Rules ———

export function RulesPanel({ onClose }: { onClose: () => void }) {
  return (
    <Panel title="Rules of Ashen Vale" onClose={onClose} wide>
      <div className="h-rules">
        {RULES.map((r, i) => (
          <section key={r.title}>
            <h3><span className="h-numeral">{['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][i]}</span> {r.title}</h3>
            {r.body.map((b, k) => <p key={k}>{b}</p>)}
          </section>
        ))}
      </div>
    </Panel>
  )
}

// ——— The end ———

export function EndingPanel({ stage, act, onClose }: { stage: 'choice' | 'seal' | 'remember'; act: Act; onClose: () => void }) {
  if (stage === 'choice') {
    return (
      <div className="h-pause" role="dialog" aria-label="The choice">
        <div className="h-pause-card chapter">
          <img className="h-chapter-art" src={assetUrl('assets/hollow/chapter-1.jpg')} alt="" />
          <p className="h-codex-cat">The bell falls silent</p>
          <h2>What will you let it be?</h2>
          <p>The thirteenth toll still hangs in the air. Under your feet, something enormous waits to hear what you decide.</p>
          <button className="h-btn" onClick={() => act('chooseEnding', 'seal')}>Seal the Hollow — ring it shut forever</button>
          <button className="h-btn ghost" onClick={() => act('chooseEnding', 'remember')}>Let it remember — open the door in you</button>
        </div>
      </div>
    )
  }
  const seal = stage === 'seal'
  return (
    <div className="h-pause" role="dialog" aria-label="Ending">
      <div className="h-pause-card chapter">
        <img className="h-chapter-art" src={assetUrl(seal ? 'assets/img/ending-dawn.jpg' : 'assets/img/ending-dark.jpg')} alt="" />
        <p className="h-codex-cat">{seal ? 'Ending — The Lid Holds' : 'Ending — Let It Remember'}</p>
        <h2>{seal ? 'Dawn over Ashen Vale' : 'The town opens its eyes'}</h2>
        {seal ? (
          <p>The bell rings once more, and the sound folds the valley shut. The ash stops falling. In the morning the maps are wrong again — Ashen Vale is on them, small and ordinary, with a fire still burning in a clearing. You remember everything. That is the price.</p>
        ) : (
          <p>You put your hand on the bell and do not ring it. The symbol on your arm finishes itself. Below the town, four hundred and twelve names answer at once, and the First Witness remembers the rest of you. It is not cruel. It is only very, very interested.</p>
        )}
        <p className="h-help">The campaign continues — the settlement, your properties and the nights remain. Thank you for playing The Hollow.</p>
        <button className="h-btn" onClick={onClose} autoFocus>Return to the settlement</button>
      </div>
    </div>
  )
}

export function structureName(id: string) {
  return STRUCTURES[id]?.name ?? id
}
