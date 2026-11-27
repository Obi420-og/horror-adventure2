import type { CSSProperties, ReactNode } from 'react'
import { ITEMS, RARITY_COLOR } from '../content/items'
import { WEAPONS } from '../content/weapons'
import type { Stack } from '../sim/types'
import { getImage } from '../render/sprites'

const iconCache = new Map<string, string>()
function iconUrl(item: string): string | null {
  const hit = iconCache.get(item)
  if (hit) return hit
  const c = getImage(`icon_${item}`)
  if (!c) return null
  const url = c.toDataURL()
  iconCache.set(item, url)
  return url
}

export function ItemIcon({ item, size = 34 }: { item: string; size?: number }) {
  const def = ITEMS[item]
  if (!def) return null
  const style: CSSProperties = {
    width: size,
    height: size,
    color: def.icon.color,
    borderColor: RARITY_COLOR[def.rarity],
    fontSize: Math.round(size * 0.55),
  }
  const url = iconUrl(item)
  return (
    <span className="h-icon" style={style} aria-hidden="true">
      {url ? <img src={url} alt="" style={{ width: '90%', height: '90%', objectFit: 'contain' }} draggable={false} /> : def.icon.glyph}
    </span>
  )
}

export function StackView({ stack, selected, hotkey, onClick, onContext, draggable, onDragStart, onDrop, title }: {
  stack: Stack | null
  selected?: boolean
  hotkey?: string
  onClick?: () => void
  onContext?: () => void
  draggable?: boolean
  onDragStart?: () => void
  onDrop?: () => void
  title?: string
}) {
  const def = stack ? ITEMS[stack.item] : null
  const weapon = def?.weapon ? WEAPONS[def.weapon] : null
  return (
    <button
      type="button"
      className={`h-slot${selected ? ' selected' : ''}${stack ? '' : ' empty'}`}
      onClick={onClick}
      onContextMenu={(e) => {
        e.preventDefault()
        onContext?.()
      }}
      draggable={Boolean(stack) && draggable}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', 'slot')
        onDragStart?.()
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        onDrop?.()
      }}
      title={title ?? (def ? def.name : 'Empty')}
      aria-label={def ? `${def.name}${stack && stack.count > 1 ? `, ${stack.count}` : ''}` : 'Empty slot'}
    >
      {hotkey && <span className="h-slot-key">{hotkey}</span>}
      {stack && <ItemIcon item={stack.item} />}
      {stack && stack.count > 1 && <span className="h-slot-count">{stack.count}</span>}
      {stack && weapon?.magazine !== undefined && <span className="h-slot-ammo">{stack.loaded ?? 0}/{weapon.magazine}</span>}
      {stack && stack.durability !== undefined && weapon?.durability && (
        <span className="h-slot-dur">
          <i style={{ width: `${(100 * stack.durability) / weapon.durability}%` }} />
        </span>
      )}
    </button>
  )
}

export function Bar({ value, max, color, label, flicker }: { value: number; max: number; color: string; label: string; flicker?: boolean }) {
  const pct = Math.max(0, Math.min(100, (100 * value) / max))
  return (
    <div className={`h-bar${flicker ? ' flicker' : ''}`} aria-label={`${label} ${Math.round(value)} of ${max}`}>
      <span className="h-bar-label">{label}</span>
      <span className="h-bar-track">
        <i style={{ width: `${pct}%`, background: color }} />
      </span>
      <span className="h-bar-val">{Math.round(value)}</span>
    </div>
  )
}

export function Panel({ title, onClose, children, wide, className }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; className?: string }) {
  return (
    <div className={`h-panel${wide ? ' wide' : ''} ${className ?? ''}`} role="dialog" aria-label={title}>
      <header className="h-panel-head">
        <h2>{title}</h2>
        <button type="button" className="h-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </header>
      <div className="h-panel-body">{children}</div>
    </div>
  )
}

export function Cost({ cost, have }: { cost: Record<string, number>; have: (item: string) => number }) {
  return (
    <span className="h-cost">
      {Object.entries(cost).map(([item, n]) => {
        const ok = have(item) >= n
        return (
          <span key={item} className={ok ? 'ok' : 'short'}>
            <ItemIcon item={item} size={16} /> {ITEMS[item]?.name ?? item} {have(item)}/{n}
          </span>
        )
      })}
    </span>
  )
}
