import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { money } from '../lib/format'
import {
  Button,
  EmptyState,
  ErrorText,
  Input,
  PageHeader,
  Spinner,
} from '../components/ui'
import { paths } from '../components/Mark'

export default function Watchlist() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')

  async function load() {
    try {
      setItems(await api.listWishlist())
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  if (items === null) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-8 w-8" />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Watchlist"
        subtitle="Track cards you want and how far the market is from your target."
      />

      <ErrorText>{error}</ErrorText>

      {items.length === 0 ? (
        <EmptyState
          title="Your watchlist is empty"
          icon={paths.watchlist}
          action={<Button as={Link} to="/search">Find cards to watch</Button>}
        >
          Add cards from Find Cards, set a target price, and track the gap to your
          number.
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <WatchRow key={item.id} item={item} onChange={load} onError={setError} />
          ))}
        </div>
      )}
    </div>
  )
}

function WatchRow({ item, onChange, onError }) {
  const [target, setTarget] = useState(String(item.target_price || ''))
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)

  const over = item.pct_from_target
  const atOrUnder = over <= 0

  async function saveTarget() {
    setBusy(true)
    try {
      await api.updateWishlist(item.id, { target_price: parseFloat(target) || 0 })
      setEditing(false)
      onChange()
    } catch (e) {
      onError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function refresh() {
    setBusy(true)
    try {
      await api.refreshWishlist(item.id)
      onChange()
    } catch (e) {
      onError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    try {
      await api.deleteWishlist(item.id)
      onChange()
    } catch (e) {
      onError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex items-center gap-4 rounded-xl border border-border-card bg-surface p-3">
      {item.image_url ? (
        <img
          src={item.image_url}
          alt={item.name}
          className="h-20 w-14 shrink-0 rounded object-contain"
        />
      ) : (
        <div className="h-20 w-14 shrink-0 rounded bg-surface-elevated" />
      )}

      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-ink">{item.name}</p>
        <p className="truncate text-xs text-ink-muted">{item.set_name || '-'}</p>
      </div>

      <div className="hidden text-right sm:block">
        <p className="text-xs text-ink-faint">Market</p>
        <p className="font-mono text-sm text-ink">{money(item.market_price)}</p>
      </div>

      <div className="text-right">
        <p className="text-xs text-ink-faint">Target</p>
        {editing ? (
          <div className="flex items-center gap-1">
            <Input
              type="number"
              step="0.01"
              min="0"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="w-24 px-2 py-1"
            />
            <Button onClick={saveTarget} disabled={busy} className="px-3 py-1">
              Save
            </Button>
          </div>
        ) : (
          <button
            onClick={() => setEditing(true)}
            className="font-mono text-sm text-ink hover:text-accent"
          >
            {money(item.target_price)}
          </button>
        )}
      </div>

      <div className="w-24 text-right">
        {item.target_price > 0 && (
          <span
            className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${
              atOrUnder
                ? 'bg-surface-active text-positive'
                : 'bg-surface-hover text-negative'
            }`}
          >
            {atOrUnder
              ? over === 0
                ? 'At target'
                : `${Math.abs(over)}% under`
              : `${over}% over`}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={refresh}
          disabled={busy}
          className="rounded-lg px-2 py-1.5 text-ink-faint hover:bg-surface-hover hover:text-ink"
          title="Refresh price"
        >
          ↻
        </button>
        <button
          onClick={remove}
          disabled={busy}
          className="rounded-lg px-2 py-1.5 text-ink-faint hover:bg-surface-hover hover:text-negative"
          title="Remove"
        >
          ✕
        </button>
      </div>
    </div>
  )
}
