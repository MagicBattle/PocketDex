import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { money, percent } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { Card, ErrorText, PageHeader, Spinner } from '../components/ui'

export default function Dashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api.listFolders(), api.packStats(), api.listWishlist()])
      .then(([folders, packStats, wishlist]) =>
        setData({ folders, packStats, wishlist })
      )
      .catch((e) => setError(e.message))
  }, [])

  if (!data) {
    return (
      <div className="flex justify-center py-20">
        {error ? <ErrorText>{error}</ErrorText> : <Spinner className="h-8 w-8" />}
      </div>
    )
  }

  const { folders, packStats, wishlist } = data
  const totalValue = folders.reduce((sum, f) => sum + f.total_value, 0)
  const totalCards = folders.reduce((sum, f) => sum + f.card_count, 0)
  const topBinders = [...folders]
    .sort((a, b) => b.total_value - a.total_value)
    .slice(0, 4)

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${user?.username}`}
        subtitle="Here’s where your collection stands today."
      />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Collection value"
          value={money(totalValue)}
          hint={`${totalCards} cards in ${folders.length} binders`}
          tone="accent"
          to="/binders"
        />
        <StatCard
          label="Pack ROI"
          value={packStats.session_count > 0 ? percent(packStats.roi) : '-'}
          hint={
            packStats.session_count > 0
              ? `${money(packStats.net)} net over ${packStats.session_count} ${packStats.session_count === 1 ? 'set' : 'sets'}`
              : 'No sets logged'
          }
          tone={packStats.net >= 0 ? 'positive' : 'negative'}
          to="/rip-or-skip"
        />
        <StatCard
          label="Watchlist"
          value={String(wishlist.length)}
          hint="cards tracked"
          to="/watchlist"
        />
        <StatCard
          label="Binders"
          value={String(folders.length)}
          hint="collections"
          to="/binders"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-ink">Top binders</h2>
            <Link to="/binders" className="text-sm text-accent hover:underline">
              View all
            </Link>
          </div>
          {topBinders.length === 0 ? (
            <Card className="p-6 text-center text-sm text-ink-muted">
              No binders yet.{' '}
              <Link to="/binders" className="text-accent hover:underline">
                Create one
              </Link>
              .
            </Card>
          ) : (
            <div className="space-y-2">
              {topBinders.map((f) => (
                <Link
                  key={f.id}
                  to={`/binders/${f.id}`}
                  className="flex items-center justify-between rounded-lg border border-border-card bg-surface px-4 py-3 transition-colors hover:border-border-input"
                >
                  <div>
                    <p className="text-sm font-medium text-ink">{f.name}</p>
                    <p className="text-xs text-ink-faint">{f.card_count} cards</p>
                  </div>
                  <span className="font-mono font-semibold text-accent">
                    {money(f.total_value)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-3 font-semibold text-ink">Quick actions</h2>
          <div className="grid grid-cols-2 gap-3">
            <QuickAction to="/search" title="Find cards" desc="Search live prices" />
            <QuickAction to="/binders" title="New binder" desc="Organize cards" />
            <QuickAction to="/rip-or-skip" title="Log a pack" desc="Track ROI" />
            <QuickAction to="/watchlist" title="Watchlist" desc="Set price targets" />
          </div>
        </section>
      </div>
    </div>
  )
}

function StatCard({ label, value, hint, tone, to }) {
  const toneClass =
    tone === 'accent'
      ? 'text-accent'
      : tone === 'positive'
        ? 'text-positive'
        : tone === 'negative'
          ? 'text-negative'
          : 'text-ink'
  return (
    <Link
      to={to}
      className="group block rounded-xl border border-border-card bg-surface p-5 shadow-card transition-colors hover:border-border-input"
    >
      <p className="text-xs font-medium tracking-wide text-ink-faint">{label}</p>
      <p className={`mt-2 font-mono text-3xl font-bold ${toneClass}`}>{value}</p>
      <p className="mt-1 text-xs text-ink-muted">{hint}</p>
    </Link>
  )
}

function QuickAction({ to, title, desc }) {
  return (
    <Link
      to={to}
      className="rounded-lg border border-border-card bg-surface p-4 transition-colors hover:border-border-input"
    >
      <p className="text-sm font-semibold text-ink">{title}</p>
      <p className="text-xs text-ink-muted">{desc}</p>
    </Link>
  )
}
