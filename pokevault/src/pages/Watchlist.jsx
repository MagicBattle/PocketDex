import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { dateShort, money } from '../lib/format'
import { ALERTS_CHANGED } from '../lib/useUnreadAlerts'
import {
  Button,
  EmptyState,
  ErrorText,
  Input,
  PageHeader,
  Spinner,
} from '../components/ui'
import { paths } from '../components/Mark'
import PriceChart from '../components/PriceChart'

// "+5.2%" or "-3.1%". null means the backend didn't have enough saved prices.
function changeText(pct) {
  if (pct === null || pct === undefined) return null
  return `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`
}

function changeColor(pct) {
  if (pct > 0) return 'text-positive'
  if (pct < 0) return 'text-negative'
  return 'text-ink-muted'
}

export default function Watchlist() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [trends, setTrends] = useState(null)
  const [alerts, setAlerts] = useState([])

  async function loadAlerts() {
    try {
      setAlerts(await api.listAlerts())
    } catch {
      setAlerts([]) // alerts are extra too
    }
  }

  async function load() {
    try {
      setItems(await api.listWishlist())
    } catch (e) {
      setError(e.message)
    }
    // trends are extra, so if they fail the watchlist still shows
    try {
      setTrends(await api.priceTrends())
    } catch {
      setTrends(null)
    }
  }

  useEffect(() => {
    load()
    loadAlerts()
  }, [])

  async function markRead(id) {
    try {
      if (id) await api.markAlertRead(id)
      else await api.markAllAlertsRead()
      await loadAlerts()
      window.dispatchEvent(new Event(ALERTS_CHANGED))
    } catch (e) {
      setError(e.message)
    }
  }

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

      {alerts.length > 0 && <Alerts alerts={alerts} onRead={markRead} />}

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
        <>
          {trends && <Movers movers={trends.movers} />}
          <div className="space-y-3">
            {items.map((item) => (
              <WatchRow
                key={item.id}
                item={item}
                trend={trends?.cards.find((c) => c.card_id === item.card_id)}
                onChange={load}
                onError={setError}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// Cards that dropped to the user's target price. The daily price job makes
// these, one each time a price goes from above the target to at or under it.
function Alerts({ alerts, onRead }) {
  const unread = alerts.filter((a) => !a.is_read).length
  return (
    <div className="mb-6 rounded-md border border-border-card bg-surface p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="label">
          Price alerts{unread > 0 && <span className="text-accent"> ({unread} new)</span>}
        </p>
        {unread > 0 && (
          <button
            onClick={() => onRead(null)}
            className="font-mono text-[11px] tracking-[0.12em] text-ink-muted uppercase hover:text-accent"
          >
            Mark all read
          </button>
        )}
      </div>
      <ul className="max-h-64 space-y-2 overflow-y-auto">
        {alerts.map((a) => (
          <li
            key={a.id}
            className={`flex items-center gap-3 rounded-sm border px-2 py-1.5 ${
              a.is_read ? 'border-border' : 'border-accent'
            }`}
          >
            {a.image_url ? (
              <img src={a.image_url} alt="" className="h-9 w-6 shrink-0 object-contain" />
            ) : (
              <div className="h-9 w-6 shrink-0 bg-surface-elevated" />
            )}
            <div className="min-w-0 flex-1">
              <p className={`truncate text-sm ${a.is_read ? 'text-ink-muted' : 'text-ink'}`}>
                {a.name} dropped to {money(a.price)}
              </p>
              <p className="text-xs text-ink-faint">
                Your target was {money(a.target_price)}, {dateShort(a.date)}
              </p>
            </div>
            {!a.is_read && (
              <button
                onClick={() => onRead(a.id)}
                className="shrink-0 font-mono text-[11px] tracking-[0.12em] text-ink-muted uppercase hover:text-accent"
              >
                Mark read
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

// The cards from the watchlist and binders that moved the most in 7 days.
function Movers({ movers }) {
  return (
    <div className="mb-6 rounded-md border border-border-card bg-surface p-4">
      <p className="label mb-3">Biggest movers, last 7 days</p>
      {movers.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Not enough history yet. Prices are saved once a day, so this shows up
          after about a week.
        </p>
      ) : (
        <div className="flex flex-wrap gap-3">
          {movers.map((m) => (
            <div
              key={m.card_id}
              className="flex min-w-0 items-center gap-2 rounded-sm border border-border px-2 py-1.5"
            >
              {m.image_url ? (
                <img src={m.image_url} alt="" className="h-9 w-6 shrink-0 object-contain" />
              ) : (
                <div className="h-9 w-6 shrink-0 bg-surface-elevated" />
              )}
              <div className="min-w-0">
                <p className="max-w-40 truncate text-xs text-ink">{m.name}</p>
                <p className={`font-mono text-xs ${changeColor(m.change_7d)}`}>
                  {changeText(m.change_7d)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// 7d and 30d change under a card's name, or a plain note when there's no history.
function TrendLine({ trend }) {
  if (!trend || (trend.change_7d === null && trend.change_30d === null)) {
    return <p className="mt-1 text-xs text-ink-faint">Not enough history yet</p>
  }
  return (
    <p className="mt-1 flex gap-3 font-mono text-xs">
      {[
        ['7d', trend.change_7d],
        ['30d', trend.change_30d],
      ].map(([label, pct]) => (
        <span key={label}>
          <span className="text-ink-faint">{label} </span>
          {pct === null ? (
            <span className="text-ink-faint">not enough history</span>
          ) : (
            <span className={changeColor(pct)}>{changeText(pct)}</span>
          )}
        </span>
      ))}
    </p>
  )
}

function WatchRow({ item, trend, onChange, onError }) {
  const [target, setTarget] = useState(String(item.target_price || ''))
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [showChart, setShowChart] = useState(false)

  const over = item.pct_from_target
  // 0 means we don't know the card's price, not that it's free
  const noPrice = !item.market_price
  const atOrUnder = !noPrice && over <= 0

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
    <div className="rounded-xl border border-border-card bg-surface p-3">
      {/* on a phone the card takes the whole first line and the numbers go under it */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 sm:flex-nowrap">
        <div className="flex w-full min-w-0 items-center gap-4 sm:w-auto sm:flex-1">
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
            <TrendLine trend={trend} />
          </div>
        </div>

        <div className="hidden text-right sm:block">
          <p className="text-xs text-ink-faint">Market</p>
          <p className="font-mono text-sm text-ink">{noPrice ? '-' : money(item.market_price)}</p>
        </div>

        <div className="sm:text-right">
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

        <div className="sm:w-24 sm:text-right">
          {item.target_price > 0 && (
            <span
              className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${
                noPrice
                  ? 'bg-surface-hover text-ink-muted'
                  : atOrUnder
                    ? 'bg-surface-active text-positive'
                    : 'bg-surface-hover text-negative'
              }`}
            >
              {noPrice
                ? 'No price yet'
                : atOrUnder
                  ? over === 0
                    ? 'At target'
                    : `${Math.abs(over)}% under`
                  : `${over}% over`}
            </span>
          )}
        </div>

        <div className="ml-auto flex items-center gap-1 sm:ml-0">
          <button
            onClick={() => setShowChart(!showChart)}
            className={`rounded-lg px-2 py-1.5 hover:bg-surface-hover hover:text-ink ${
              showChart ? 'text-accent' : 'text-ink-faint'
            }`}
            title={showChart ? 'Hide price history' : 'Show price history'}
            aria-expanded={showChart}
          >
            <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M1 13 L5 8 L8 10 L13 3" />
            </svg>
          </button>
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
      {showChart && (
        <div className="mt-3 border-t border-border pt-3">
          <PriceChart cardId={item.card_id} />
        </div>
      )}
    </div>
  )
}
