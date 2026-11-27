import { useEffect, useMemo, useRef, useState } from 'react'
import { ITEMS, RARITY_COLOR } from '../content/items'
import { RECIPES, RESEARCH } from '../content/recipes'
import { SKILLS, SKILL_TREES } from '../content/skills'
import { SOULS } from '../content/souls'
import { LORE } from '../content/lore'
import { ENEMIES } from '../content/enemies'
import { ACHIEVEMENTS } from '../content/achievements'
import { CHAPTERS } from '../content/quests'
import { STRUCTURES, BUILD_CATEGORIES } from '../content/structures'
import { WEAPONS } from '../content/weapons'
import { T, TILE } from '../engine/grid'
import type { Player, World } from '../sim/types'
import { carriedWeight, countItem } from '../sim/inventory'
import { bagOf, carryLimit } from '../sim/loadout'
import { xpForLevel } from '../sim/world'
import { STATION_NAMES } from '../content/recipes'
import { isUnlocked, researchError, stationsNear, type SlotRef } from '../sim/actions'
import { Cost, ItemIcon, Panel, StackView } from './common'

/** Ask the world to do something by name (works locally and online). */
export type Act = (name: string, ...args: unknown[]) => void

// ——— Inventory / crafting / research / skills / souls ———

export type InvTab = 'inventory' | 'crafting' | 'research' | 'skills' | 'souls'

export function InventoryPanel({ w, p, act, tab, setTab, onClose }: { w: World; p: Player; act: Act; tab: InvTab; setTab: (t: InvTab) => void; onClose: () => void }) {
  const [drag, setDrag] = useState<SlotRef | null>(null)
  const [detail, setDetail] = useState<number | null>(null)
  const have = (item: string) => countItem(p.inv, item)
  const stations = stationsNear(w, p)
  const weight = carriedWeight(p.inv)
  const sel = detail !== null ? p.inv[detail] : null
  const selDef = sel ? ITEMS[sel.item] : null
  const tabs: [InvTab, string][] = [['inventory', 'Inventory'], ['crafting', 'Crafting'], ['research', 'Research'], ['skills', `Skills${p.skillPoints ? ` (${p.skillPoints})` : ''}`], ['souls', 'Souls']]

  return (
    <Panel title={p.name} onClose={onClose} wide>
      <nav className="h-tabs" role="tablist">
        {tabs.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </nav>

      {tab === 'inventory' && (
        <div className="h-inv">
          <div>
            <p className="h-sub">Hotbar (1–6)</p>
            <div className="h-grid">
              {p.inv.slice(0, p.hotbarSize ?? 6).map((s, i) => (
                <StackView key={i} stack={s} hotkey={String(i + 1)} selected={detail === i} draggable
                  onClick={() => setDetail(i)} onContext={() => act('useItem', i)}
                  onDragStart={() => setDrag({ where: 'inv', index: i })}
                  onDrop={() => drag && act('moveItem', drag, { where: 'inv', index: i })} />
              ))}
            </div>
            <p className="h-sub">Pack</p>
            <div className="h-grid">
              {p.inv.slice(p.hotbarSize ?? 6).map((s, k) => {
                const i = k + (p.hotbarSize ?? 6)
                return (
                  <StackView key={i} stack={s} selected={detail === i} draggable
                    onClick={() => setDetail(i)} onContext={() => act('useItem', i)}
                    onDragStart={() => setDrag({ where: 'inv', index: i })}
                    onDrop={() => drag && act('moveItem', drag, { where: 'inv', index: i })} />
                )
              })}
            </div>
            <p className={`h-weight${weight > carryLimit(p) ? ' over' : ''}`}>
              {bagOf(p).name} · {p.inv.length} slots · Carrying {weight.toFixed(1)} / {carryLimit(p)} {weight > carryLimit(p) ? '— overburdened, you move slowly' : ''}
            </p>
            <p className="h-help">Drag to rearrange. Right-click to use or equip. Weapons in the hotbar are wielded with 1–6.</p>
          </div>
          <aside className="h-detail">
            {sel && selDef ? (
              <>
                <div className="h-detail-head">
                  <ItemIcon item={sel.item} size={44} />
                  <div>
                    <h3 style={{ color: RARITY_COLOR[selDef.rarity] }}>{selDef.name}</h3>
                    <p className="h-rarity">{selDef.rarity} · {selDef.kind}</p>
                  </div>
                </div>
                <p className="h-desc">{selDef.desc}</p>
                {selDef.weapon && <WeaponStats id={selDef.weapon} />}
                <p className="h-meta">Weight {(selDef.weight * sel.count).toFixed(1)}{sel.durability !== undefined ? ` · Durability ${sel.durability}` : ''}</p>
                <div className="h-row">
                  {(selDef.kind === 'consumable' || (selDef.kind === 'weapon' && detail! >= 6)) && (
                    <button className="h-btn" onClick={() => act('useItem', detail!)}>{selDef.kind === 'weapon' ? 'Equip' : 'Use'}</button>
                  )}
                  <button className="h-btn ghost" onClick={() => { act('dropItem', detail!); setDetail(null) }}>Drop</button>
                </div>
              </>
            ) : (
              <p className="h-help">Select an item to inspect it.</p>
            )}
          </aside>
        </div>
      )}

      {tab === 'crafting' && (
        <div className="h-list">
          <p className="h-help">
            Stations nearby: {[...stations].map((s) => STATION_NAMES[s]).join(' · ')}
          </p>
          {RECIPES.filter((r) => !r.supporter || p.perks?.tier === r.supporter).map((r) => {
            const known = isUnlocked(w, r.unlock)
            const out = ITEMS[r.out]
            const atStation = stations.has(r.station)
            const enough = Object.entries(r.inputs).every(([k, n]) => have(k) >= n)
            return (
              <div key={r.id} className={`h-recipe${known ? '' : ' locked'}`}>
                <ItemIcon item={r.out} />
                <div className="h-recipe-main">
                  <h4>{known ? out.name : 'Unknown recipe'}{r.count > 1 ? ` ×${r.count}` : ''}</h4>
                  {known ? <Cost cost={r.inputs} have={have} /> : <span className="h-help">Research or discover to learn.</span>}
                  <span className="h-station">{STATION_NAMES[r.station]}</span>
                </div>
                <button className="h-btn" disabled={!known || !atStation || !enough} onClick={() => act('craft', r.id)}>
                  Craft
                </button>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'research' && (
        <div className="h-list">
          <p className="h-help">Research is done at a Workbench and unlocks new structures and recipes for everyone in the settlement.</p>
          {RESEARCH.map((r) => {
            const done = w.research.includes(r.id)
            const err = done ? null : researchError(w, p, r.id)
            return (
              <div key={r.id} className={`h-recipe${done ? ' done' : ''}`}>
                <span className="h-icon" style={{ color: done ? '#91a08b' : '#c6a268' }}>{done ? '✓' : '✎'}</span>
                <div className="h-recipe-main">
                  <h4>{r.name}</h4>
                  <p className="h-desc">{r.desc}</p>
                  {!done && <Cost cost={r.cost} have={have} />}
                  {!done && err && <span className="h-err">{err}</span>}
                </div>
                <button className="h-btn" disabled={done || Boolean(err)} onClick={() => act('research', r.id)}>
                  {done ? 'Known' : 'Research'}
                </button>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'skills' && (
        <div>
          <div className="h-xp">
            <span>Level {p.level}</span>
            <span className="h-bar-track"><i style={{ width: `${(100 * p.xp) / xpForLevel(p.level)}%`, background: '#c6a268' }} /></span>
            <span>{p.skillPoints} point{p.skillPoints === 1 ? '' : 's'} to spend</span>
          </div>
          <div className="h-trees">
            {SKILL_TREES.map((tree) => (
              <section key={tree.id} className="h-tree">
                <h4>{tree.name}</h4>
                <p className="h-help">{tree.blurb}</p>
                {SKILLS.filter((s) => s.tree === tree.id).map((s) => {
                  const rank = p.skills[s.id] ?? 0
                  return (
                    <div key={s.id} className="h-skill">
                      <div>
                        <strong>{s.name}</strong>
                        <span className="h-ranks">{Array.from({ length: s.ranks }, (_, i) => (i < rank ? '◆' : '◇')).join('')}</span>
                        <p className="h-desc">{s.desc}</p>
                      </div>
                      <button className="h-btn small" disabled={p.skillPoints <= 0 || rank >= s.ranks} onClick={() => act('spendSkill', s.id)}>+</button>
                    </div>
                  )
                })}
              </section>
            ))}
          </div>
        </div>
      )}

      {tab === 'souls' && (
        <div className="h-list">
          <p className="h-help">Ancient souls bind to one bearer. You can carry several but only one is risen at a time; exchange them beside the Hearth. In co-op, bearers will share passives with nearby teammates (planned).</p>
          {Object.values(SOULS).map((s) => {
            const owned = p.souls.includes(s.id)
            const active = p.soul === s.id
            return (
              <div key={s.id} className={`h-recipe${owned ? '' : ' locked'}`}>
                <span className="h-icon" style={{ color: s.color }}>✧</span>
                <div className="h-recipe-main">
                  <h4>{owned ? s.name : '— unbound —'}</h4>
                  {owned ? (
                    <>
                      <p className="h-desc"><strong>{s.ability}</strong> (Q, {s.cooldown}s, −{s.sanityCost} Sanity): {s.abilityDesc}</p>
                      <p className="h-desc">Passive: {s.passive}</p>
                    </>
                  ) : (
                    <p className="h-desc">{s.source}</p>
                  )}
                </div>
                {owned && (
                  <button className="h-btn" disabled={active} onClick={() => act('setActiveSoul', s.id)}>
                    {active ? 'Risen' : 'Raise'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </Panel>
  )
}

function WeaponStats({ id }: { id: string }) {
  const w = WEAPONS[id]
  if (!w) return null
  return (
    <dl className="h-stats">
      <dt>Damage</dt>
      <dd>{w.pellets ? `${w.damage}×${w.pellets}` : w.damage}{w.heavyDamage ? ` (heavy ${w.heavyDamage})` : ''} {w.damageType}</dd>
      <dt>Speed</dt>
      <dd>{(1 / w.cooldown).toFixed(1)}/s</dd>
      {w.magazine && <><dt>Magazine</dt><dd>{w.magazine} · reload {w.reloadTime}s</dd></>}
      <dt>Noise</dt>
      <dd>{w.noise > 300 ? 'Deafening' : w.noise > 120 ? 'Loud' : 'Quiet'}</dd>
    </dl>
  )
}

// ——— Build bar ———

export function BuildBar({ w, p, selected, onSelect, demolish, onDemolish, onClose }: { w: World; p: Player; selected: string; onSelect: (id: string) => void; demolish: boolean; onDemolish: () => void; onClose: () => void }) {
  const have = (item: string) => countItem(p.inv, item)
  const def = STRUCTURES[selected]
  const [cat, setCat] = useState(BUILD_CATEGORIES.find((c) => c.items.includes(selected))?.id ?? 'defence')
  const items = BUILD_CATEGORIES.find((c) => c.id === cat)?.items ?? []
  return (
    <div className="h-build" role="toolbar" aria-label="Build">
      <div className="h-build-items">
        <nav className="h-build-cats">{BUILD_CATEGORIES.map((c) => <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>{c.name}</button>)}</nav>
        {items.map((id) => {
          const d = STRUCTURES[id]
          const unlocked = isUnlocked(w, d.unlock)
          const affordable = Object.entries(d.cost).every(([k, n]) => have(k) >= n)
          return (
            <button key={id} className={`h-build-item${selected === id && !demolish ? ' on' : ''}${unlocked ? '' : ' locked'}${affordable ? '' : ' poor'}`} onClick={() => onSelect(id)} title={unlocked ? d.desc : 'Research required'}>
              <span className="h-build-swatch" style={{ background: d.color }} />
              <span>{unlocked ? d.name : 'Locked'}</span>
            </button>
          )
        })}
      </div>
      <div className="h-build-info">
        {demolish ? (
          <p><strong>Demolish</strong> — click a structure to take it down. You get back part of its materials.</p>
        ) : (
          <>
            <p><strong>{def.name}</strong> — {def.desc}</p>
            {isUnlocked(w, def.unlock) ? <Cost cost={def.cost} have={have} /> : <span className="h-err">Requires research at a Workbench.</span>}
          </>
        )}
        <div className="h-row">
          <button className={`h-btn ghost${demolish ? ' on' : ''}`} onClick={onDemolish}>Demolish (X)</button>
          <button className="h-btn ghost" onClick={onClose}>Done (B)</button>
        </div>
        <p className="h-help">Click to place inside the Hearth’s circle. Enemies will break through walls they cannot path around.</p>
      </div>
    </div>
  )
}

// ——— Chest ———

export function ChestPanel({ w, p, chestId, act, onClose }: { w: World; p: Player; chestId: number; act: Act; onClose: () => void }) {
  const [drag, setDrag] = useState<SlotRef | null>(null)
  const chest = w.structures.find((s) => s.id === chestId)
  if (!chest) return null
  return (
    <Panel title="Storage Chest" onClose={onClose} wide>
      <div className="h-chest">
        <div>
          <p className="h-sub">Chest</p>
          <div className="h-grid">
            {chest.store.map((s, i) => (
              <StackView key={i} stack={s} draggable onDragStart={() => setDrag({ where: 'chest', id: chestId, index: i })}
                onDrop={() => drag && act('moveItem', drag, { where: 'chest', id: chestId, index: i })}
                onClick={() => {
                  const free = p.inv.findIndex((o) => !o)
                  if (s && free >= 0) act('moveItem', { where: 'chest', id: chestId, index: i }, { where: 'inv', index: free })
                }} />
            ))}
          </div>
        </div>
        <div>
          <p className="h-sub">You</p>
          <div className="h-grid">
            {p.inv.map((s, i) => (
              <StackView key={i} stack={s} draggable onDragStart={() => setDrag({ where: 'inv', index: i })}
                onDrop={() => drag && act('moveItem', drag, { where: 'inv', index: i })}
                onClick={() => {
                  const free = chest.store.findIndex((o) => !o)
                  if (s && free >= 0) act('moveItem', { where: 'inv', index: i }, { where: 'chest', id: chestId, index: free })
                }} />
            ))}
          </div>
        </div>
      </div>
      <p className="h-help">Click an item to move it across, or drag it to a slot.</p>
    </Panel>
  )
}

// ——— Journal: objectives, codex, bestiary, achievements, map ———

export type JournalTab = 'objectives' | 'codex' | 'bestiary' | 'achievements' | 'map'

export function JournalPanel({ w, p, tab, setTab, onClose, onRead }: { w: World; p: Player; tab: JournalTab; setTab: (t: JournalTab) => void; onClose: () => void; onRead: (id: string) => void }) {
  const tabs: [JournalTab, string][] = [['objectives', 'Objectives'], ['codex', 'Codex'], ['bestiary', 'Bestiary'], ['achievements', 'Achievements'], ['map', 'Map']]
  return (
    <Panel title="Journal" onClose={onClose} wide>
      <nav className="h-tabs" role="tablist">
        {tabs.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      {tab === 'objectives' && (
        <div className="h-list">
          {CHAPTERS.map((c) => (
            <section key={c.id} className={`h-chapter${c.status === 'planned' ? ' planned' : ''}`}>
              <h3><span className="h-numeral">{c.numeral}</span> {c.title} {c.status === 'planned' && <em>Planned — not yet playable</em>}</h3>
              {c.id === w.quest.chapter && (
                <ol className="h-steps">
                  {c.steps.map((s, i) => (
                    <li key={s.id} className={i < w.quest.step ? 'done' : i === w.quest.step ? 'current' : 'later'}>
                      <strong>{i <= w.quest.step ? s.title : '…'}</strong>
                      {i === w.quest.step && <p className="h-desc">{s.hint}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ))}
          <p className="h-help">Night {w.clock.day} · {w.stats.nights ?? 0} survived · {w.stats.kills ?? 0} entities destroyed · {w.stats.built ?? 0} structures raised</p>
        </div>
      )}
      {tab === 'codex' && (
        <div className="h-codex">
          {Object.values(LORE).map((l) => {
            const read = w.lore.includes(l.id)
            return (
              <button key={l.id} className={`h-codex-entry${read ? '' : ' unknown'}${l.forbidden ? ' forbidden' : ''}`} disabled={!read} onClick={() => onRead(l.id)}>
                <span className="h-codex-cat">{l.category}</span>
                <strong>{read ? l.title : '???'}</strong>
              </button>
            )
          })}
        </div>
      )}
      {tab === 'bestiary' && (
        <div className="h-list">
          {Object.values(ENEMIES).map((e) => {
            const seen = p.seen.includes(e.id)
            return (
              <div key={e.id} className={`h-beast${seen ? '' : ' unknown'}`}>
                <h4>{seen ? e.name : '— unseen —'} <span className="h-tier">{e.tier}</span></h4>
                {seen && (
                  <>
                    <p className="h-desc">{e.lore}</p>
                    <p className="h-counter"><strong>Counterplay:</strong> {e.counter}</p>
                  </>
                )}
              </div>
            )
          })}
        </div>
      )}
      {tab === 'achievements' && <AchievementList earned={w.achievements} />}
      {tab === 'map' && <MapView w={w} p={p} />}
    </Panel>
  )
}

export function AchievementList({ earned }: { earned: string[] }) {
  return (
    <div className="h-ach">
      <p className="h-help">{earned.length} / {ACHIEVEMENTS.length} earned</p>
      {ACHIEVEMENTS.map((a) => {
        const got = earned.includes(a.id)
        const hidden = a.secret && !got
        return (
          <div key={a.id} className={`h-ach-item${got ? ' got' : ''}`}>
            <span className="h-ach-mark">{got ? '◆' : '◇'}</span>
            <div>
              <strong>{hidden ? 'Secret' : a.name}</strong>
              <p className="h-desc">{hidden ? 'Its description is hidden until you earn it.' : a.desc}</p>
            </div>
            <span className="h-tier">{a.category}</span>
          </div>
        )
      })}
    </div>
  )
}

const MAP_COLORS: Record<number, string> = {
  [T.ROCK]: '#0b0a08', [T.FWALL]: '#3a3e37', [T.FFLOOR]: '#55544a', [T.DIRT]: '#3a3127', [T.GRASS]: '#2f3524', [T.BRICK]: '#4a2e22',
  [T.WOOD]: '#4a3828', [T.ROAD]: '#45423c', [T.WATER]: '#1a2622', [T.TREE]: '#181b13', [T.STAIRS]: '#77756d', [T.STONE]: '#4c4a45',
  [T.FENCE]: '#3a2c20', [T.RUBBLE]: '#3c3a35', [T.CARPET]: '#3a2020', [T.GRAVE]: '#55534c',
}

function MapView({ w, p }: { w: World; p: Player }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const base = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = w.grid.w
    c.height = w.grid.h
    const ctx = c.getContext('2d')!
    for (let y = 0; y < w.grid.h; y++)
      for (let x = 0; x < w.grid.w; x++) {
        ctx.fillStyle = MAP_COLORS[w.grid.tiles[w.grid.idx(x, y)]] ?? '#000'
        ctx.fillRect(x, y, 1, 1)
      }
    return c
  }, [w.seed, w.grid])
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ctx = c.getContext('2d')!
    const s = 4
    c.width = w.grid.w * s
    c.height = w.grid.h * s
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(base, 0, 0, c.width, c.height)
    for (const st of w.structures) {
      ctx.fillStyle = STRUCTURES[st.def].color
      ctx.fillRect(st.tx * s, st.ty * s, s, s)
    }
    const mark = (x: number, y: number, color: string, r = 4) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc((x / TILE) * s, (y / TILE) * s, r, 0, Math.PI * 2)
      ctx.fill()
    }
    mark(w.hearth.x, w.hearth.y, '#e08a3c', 5)
    const chapter = CHAPTERS.find((c2) => c2.id === w.quest.chapter)
    const step = chapter?.steps[w.quest.step]
    const m = step?.marker ? w.markers[step.marker] : undefined
    if (m) mark(m.x, m.y, '#c6a268', 5)
    mark(p.x, p.y, '#e9e2d3', 4)
  }, [base, w, p.x, p.y])
  return (
    <div className="h-map">
      <canvas ref={ref} aria-label="Survey map of Ashen Vale" />
      <p className="h-help">A surveyor’s map of Ashen Vale, found folded in your coat. ● you · ● the Hearth · ● current objective</p>
    </div>
  )
}

// ——— Lore reader ———

export function LoreReader({ id, onClose }: { id: string; onClose: () => void }) {
  const l = LORE[id]
  if (!l) return null
  return (
    <div className="h-lore" role="dialog" aria-label={l.title}>
      <div className={`h-lore-paper${l.forbidden ? ' forbidden' : ''}`}>
        <p className="h-codex-cat">{l.category}{l.forbidden ? ' · forbidden' : ''}</p>
        <h2>{l.title}</h2>
        <p>{l.text}</p>
        {l.sanity ? <p className="h-err">Reading this cost you {l.sanity} Sanity.</p> : null}
        <button className="h-btn" onClick={onClose} autoFocus>Close</button>
      </div>
    </div>
  )
}
