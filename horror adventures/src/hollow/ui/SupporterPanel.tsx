import { useEffect, useState } from 'react'
import { SUPPORTER, type Tier } from '../content/supporter'
import { ApiError, cachedEntitlements, claimKit, ensureAccount, fetchMe, linkAccount, startCheckout, storedAccount } from '../net/cloud'
import { Panel } from './common'

/**
 * Optional supporter store. Payment happens on Stripe's own Checkout page
 * (card or Cash App Pay); this panel never sees payment details, and nothing
 * is unlocked until Stripe's signed webhook reaches the server.
 */
export function SupporterPanel({ onClose, inGame }: {
  onClose: () => void
  /** In a run: lets the player claim this world's kit (sent to whoever runs the world). */
  inGame?: { worldId: string; redeem: (token: string) => Promise<string | null> }
}) {
  const [owned, setOwned] = useState<Tier[]>(cachedEntitlements())
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [down, setDown] = useState(false)
  const [showKey, setShowKey] = useState(false)
  const [key, setKey] = useState('')

  const refresh = async () => {
    try {
      const me = await fetchMe()
      setOwned(me.entitlements)
      setDown(false)
    } catch (err) {
      if (err instanceof ApiError && (err.status === 503 || err.status === 0 || err.status === 404)) setDown(true)
      setStatus((err as Error).message)
    }
  }
  useEffect(() => {
    void refresh()
  }, [])

  const buy = async (tier: Tier) => {
    setBusy(tier)
    setStatus(null)
    try {
      await startCheckout(tier)
    } catch (err) {
      setStatus((err as Error).message)
      setBusy(null)
    }
  }

  const kit = async () => {
    if (!inGame) return
    setBusy('kit')
    setStatus(null)
    try {
      const { grant } = await claimKit(inGame.worldId)
      const err = await inGame.redeem(grant)
      setStatus(err ?? 'Kit unpacked into your pack.')
    } catch (err) {
      setStatus((err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const has5 = owned.includes('tier_5') || owned.includes('tier_10')
  const has10 = owned.includes('tier_10')
  const card = (tier: Tier) => {
    const t = SUPPORTER[tier]
    const mine = tier === 'tier_10' ? has10 : has5
    const upgrade = tier === 'tier_10' && has5 && !has10
    return (
      <article className={`h-sup-card ${tier}${mine ? ' owned' : ''}`} key={tier}>
        <header>
          <span className="h-sup-price">{upgrade ? '$5 upgrade' : t.price}</span>
          <h3>{t.name}</h3>
        </header>
        <ul>
          {t.perks.map((x) => <li key={x}>{x}</li>)}
        </ul>
        {mine ? (
          <p className="h-sup-owned">★ Yours — thank you.</p>
        ) : (
          <button className="h-btn" disabled={down || busy !== null} onClick={() => void buy(tier)}>
            {busy === tier ? 'Opening checkout…' : 'Pay with card or Cash App Pay'}
          </button>
        )}
      </article>
    )
  }

  return (
    <Panel title="Support The Hollow" onClose={onClose} wide className="h-supporter">
      <p className="h-help">Entirely optional. Packs add a cosmetic, a little health and space, and a starting kit. They never replace normal progression, and every weapon in them has a free equivalent. Payment is handled on Stripe’s secure checkout; the game never sees your card or Cash App details.</p>
      {down && <p className="h-sup-warn">The store is unavailable right now (the server is offline or not set up). Saving still works on this device.</p>}
      <div className="h-sup-grid">{card('tier_5')}{card('tier_10')}</div>
      {inGame && has5 && (
        <div className="h-sup-kit">
          <strong>This world’s {has10 ? 'Founder’s supply drop' : 'care package'}</strong>
          <span>Claimable once per world. The server records the claim, so reconnecting can’t duplicate it.</span>
          <button className="h-btn small" disabled={busy !== null} onClick={() => void kit()}>{busy === 'kit' ? 'Claiming…' : 'Claim kit'}</button>
        </div>
      )}
      {status && <p className="h-help" role="status">{status}</p>}
      <details className="h-sup-account" open={showKey} onToggle={(e) => setShowKey((e.target as HTMLDetailsElement).open)}>
        <summary>Account &amp; other devices</summary>
        <p className="h-help">Your purchases and cloud saves belong to an anonymous account on this browser. To use them elsewhere, copy this key into the same box on the other device. Keep it private: anyone with it can use your account.</p>
        <AccountKey />
        <div className="h-row">
          <input className="h-input" placeholder="Paste an account key" value={key} onChange={(e) => setKey(e.target.value)} spellCheck={false} />
          <button className="h-btn small ghost" disabled={!key.trim()} onClick={() => void linkAccount(key).then(() => { setKey(''); setStatus('Account linked.'); void refresh() }).catch((e) => setStatus((e as Error).message))}>Use this key</button>
        </div>
      </details>
    </Panel>
  )
}

function AccountKey() {
  const [k, setK] = useState(storedAccount()?.token ?? '')
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!k) void ensureAccount().then((a) => setK(a.token)).catch(() => {})
  }, [k])
  if (!k) return <p className="h-help">No account yet (the server is unreachable).</p>
  return (
    <div className="h-row">
      <code className="h-sup-key">{k.slice(0, 10)}…{k.slice(-6)}</code>
      <button className="h-btn small ghost" onClick={() => void navigator.clipboard?.writeText(k).then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy key'}</button>
    </div>
  )
}
