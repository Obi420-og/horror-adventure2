import { useEffect, useMemo, useState } from 'react'
import type { GameState } from '../game/types'
import { ITEMS, SHARDS } from '../game/types'
import { LORE, LORE_ORDER } from '../game/lore'
import { STORIES } from '../game/stories'
import { Modal } from './Modal'
import { Prose } from './Prose'

type Tab = 'town' | 'bell' | 'people' | 'ledger' | 'pockets'

const TABS: { id: Tab; label: string }[] = [
  { id: 'town', label: 'The Town' },
  { id: 'bell', label: 'The Bell' },
  { id: 'people', label: 'The People' },
  { id: 'ledger', label: 'The Ledger' },
  { id: 'pockets', label: 'Pockets' },
]

const CATEGORY: Record<Exclude<Tab, 'ledger' | 'pockets'>, string> = {
  town: 'The Town',
  bell: 'The Bell',
  people: 'The People',
}

interface JournalProps {
  open: boolean
  onClose: () => void
  state: GameState
}

export function Journal({ open, onClose, state }: JournalProps) {
  const [tab, setTab] = useState<Tab>('town')
  const [selected, setSelected] = useState<string | null>(null)

  const story = STORIES[state.storyId]
  const storyLore = useMemo(
    () => LORE_ORDER.filter((id) => (LORE[id]?.story ?? 'bell') === state.storyId),
    [state.storyId],
  )
  const loreForTab = useMemo(() => {
    if (tab === 'ledger' || tab === 'pockets') return []
    return storyLore.filter((id) => LORE[id]?.category === CATEGORY[tab])
  }, [tab, storyLore])

  useEffect(() => {
    if (!open) return
    const firstUnlocked = loreForTab.find((id) => state.lore.includes(id)) ?? null
    setSelected(firstUnlocked)
  }, [open, tab, loreForTab, state.lore])

  useEffect(() => {
    if (!selected) return
    if (tab === 'ledger' || tab === 'pockets') setSelected(null)
  }, [tab, selected])

  const entry = selected ? LORE[selected] : null
  const unlockedCount = storyLore.filter((id) => state.lore.includes(id)).length
  const known = storyLore.filter((id) => state.lore.includes(id))
  const shardCount = SHARDS.filter((s) => state.items.includes(s)).length
  const unknownCount = state.ledger.length

  return (
    <Modal open={open} onClose={onClose} kicker="What the town remembers of you" title="The Journal" wide className="journal-modal">
      <div className="journal">
        <p className="journal-story-label">{story.numeral} · {story.title}</p>
        <nav className="journal-tabs" role="tablist" aria-label="Journal sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={`journal-tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {t.id === 'ledger' && <span className="tab-count">{unknownCount}</span>}
              {t.id === 'pockets' && <span className="tab-count">{state.items.length}</span>}
            </button>
          ))}
        </nav>

        {tab === 'ledger' ? (
          <div className="journal-single">
            <p className="journal-intro">
              Every choice leaves a mark. These are the things the town will remember when the bell rings again.
            </p>
            <ol className="ledger-list ledger-list-journal">
              {state.ledger.map((entry, i) => (
                <li key={entry.id}>
                  <span className="ledger-index">{String(i + 1).padStart(2, '0')}</span>
                  <span>{entry.text}</span>
                </li>
              ))}
              {state.ledger.length === 0 && <li className="ledger-empty">Nothing yet. The night is young.</li>}
            </ol>
          </div>
        ) : tab === 'pockets' ? (
          <div className="journal-single">
            <div className="pockets-stats">
              {state.storyId === 'bell' ? (
                <div>
                  <span className="summary-label">Splinters of the bell</span>
                  <span className="summary-value">{shardCount} / 4</span>
                </div>
              ) : (
                <div>
                  <span className="summary-label">Memories recovered</span>
                  <span className="summary-value">{known.length}</span>
                </div>
              )}
              <div>
                <span className="summary-label">Resolve</span>
                <span className="summary-value">{state.stats.resolve}</span>
              </div>
              <div>
                <span className="summary-label">Clarity</span>
                <span className="summary-value">{state.stats.clarity}</span>
              </div>
              <div>
                <span className="summary-label">Mark</span>
                <span className="summary-value">{state.stats.mark}</span>
              </div>
            </div>
            <div className="inventory">
              {state.items.length === 0 && <p className="journal-empty">Your pockets are empty. That has never saved anyone.</p>}
              {state.items.map((id) => {
                const item = ITEMS[id]
                if (!item) return null
                return (
                  <div className="item" key={id}>
                    <h4>{item.name}</h4>
                    <p>{item.description}</p>
                  </div>
                )
              })}
            </div>
            <p className="journal-footnote">
              {known.length} memories recovered · {storyLore.length - known.length} still under the water
            </p>
          </div>
        ) : (
          <div className="journal-body">
            <div className="journal-list" role="listbox" aria-label={CATEGORY[tab]}>
              {loreForTab.map((id) => {
                const lore = LORE[id]
                const isUnlocked = state.lore.includes(id)
                return (
                  <button
                    key={id}
                    role="option"
                    aria-selected={selected === id}
                    className={`journal-entry ${selected === id ? 'selected' : ''} ${isUnlocked ? '' : 'locked'}`}
                    onClick={() => isUnlocked && setSelected(id)}
                    disabled={!isUnlocked}
                  >
                    <span className="journal-entry-kicker">{isUnlocked ? lore.kicker : 'Not yet remembered'}</span>
                    <span className="journal-entry-title">{isUnlocked ? lore.title : '— — —'}</span>
                  </button>
                )
              })}
            </div>
            <div className="journal-detail">
              {entry ? (
                <>
                  <p className="kicker">{entry.kicker}</p>
                  <h3>{entry.title}</h3>
                  <Prose paragraphs={entry.body} className="journal-prose" />
                  <div className="journal-detail-footer">{entry.category}</div>
                </>
              ) : (
                <div className="journal-empty">
                  <p>{tab === 'people' ? 'The people of Ashfall are not ready to be seen.' : 'The town is still keeping this from you.'}</p>
                  <span>{unlockedCount} memories in all</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
