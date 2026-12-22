import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { money, percent } from '../lib/format'
import { useCountUp } from '../lib/useCountUp'
import { useAuth } from '../context/AuthContext'
import { AsciiField } from '../components/AsciiCanvas'
import { Icon, paths } from '../components/Mark'
import { ErrorText, Spinner } from '../components/ui'

export default function Dashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      api.listFolders(),
      api.packStats(),
      api.listWishlist(),
      api.topCards(5),
      api.composition(),
    ])
      .then(([folders, packStats, wishlist, topCards, composition]) =>
        setData({ folders, packStats, wishlist, topCards, composition })
      )
      .catch((e) => setError(e.message))
  }, [])

  if (!data) {
    return (
      <div className="flex flex-col items-center gap-4 py-24">
        {error ? (
          <ErrorText>{error}</ErrorText>
        ) : (
          <>
            <Spinner className="h-7 w-7" />
            <p className="label text-ink-faint">Reading the vault</p>
          </>
        )}
      </div>
    )
  }

  const { folders, packStats, wishlist, topCards, composition } = data
  const totalValue = composition.total_value
  const totalCards = composition.total_cards

  return (
    <div>
      <Readout
        username={user?.username}
        totalValue={totalValue}
        totalCards={totalCards}
        topCards={topCards}
      />

      <Telemetry
        totalCards={totalCards}
        binderCount={folders.length}
        packStats={packStats}
        wishlistCount={wishlist.length}
      />

      <Composition composition={composition} />

      <div className="mt-14 grid gap-10 lg:grid-cols-2 lg:gap-12">
        <RarityMix composition={composition} />
        <WatchlistPreview items={closestToTarget(wishlist).slice(0, 4)} total={wishlist.length} />
      </div>

      <RipLedger packStats={packStats} />
    </div>
  )
}

/* --------------------------------------------------------------------------
   The readout: one number, at instrument scale, with the collection it came
   from dealt out beside it. Everything else on this page supports these two.
   -------------------------------------------------------------------------- */

function Readout({ username, totalValue, totalCards, topCards }) {
  const counted = useCountUp(totalValue, 1100)
  const isEmpty = totalCards === 0

  return (
    <section className="grid items-center gap-10 lg:grid-cols-[1fr_auto] lg:gap-14">
      <div className="animate-rise min-w-0">
        <p className="font-mono text-[11px] tracking-[0.14em] text-ink-muted uppercase">
          {username}
          <span className="mx-2 text-ink-faint">/</span>
          vault
        </p>

        <p className="mt-7 flex items-center gap-2.5">
          <span className="pulse-dot inline-block h-1.5 w-1.5 rounded-full bg-accent" />
          <span className="label text-accent">Total value</span>
        </p>

        <p
          className="mt-2 font-mono text-[clamp(2.5rem,8vw,4.75rem)] leading-[0.92] font-medium text-ink tabular-nums"
          style={{ fontStretch: '80%', letterSpacing: '-0.045em' }}
          aria-label={money(totalValue)}
        >
          {money(counted)}
        </p>

        <p className="mt-4 text-sm text-ink-muted">
          {isEmpty
            ? 'Nothing in the vault yet. Find a card to put the first number on this screen.'
            : `Priced from live market data across ${totalCards} ${totalCards === 1 ? 'card' : 'cards'}.`}
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            to="/search"
            className="group flex items-center gap-2.5 rounded-sm bg-accent px-5 py-3 font-mono text-[11px] font-semibold tracking-[0.14em] text-accent-ink uppercase shadow-accent transition-colors hover:bg-accent-hover"
          >
            Find cards
            <span className="transition-transform duration-300 group-hover:translate-x-1">
              &gt;&gt;
            </span>
          </Link>
          <Link
            to="/rip-or-skip"
            className="rounded-sm border border-border-input px-5 py-3 font-mono text-[11px] font-semibold tracking-[0.14em] text-ink uppercase transition-colors hover:border-accent hover:text-accent"
          >
            Log a rip
          </Link>
        </div>
      </div>

      {isEmpty ? <EmptyVault /> : <VaultFan cards={topCards} />}
    </section>
  )
}

/* Geometry for one card in the fan: a rake around a shared pivot, with the
   outer cards riding lower so the group reads as an arc. */
function fanStyle(index, count) {
  const mid = (count - 1) / 2
  const offset = index - mid
  return {
    '--angle': `${offset * 7}deg`,
    '--lift': `${Math.abs(offset) ** 2 * 3}px`,
    zIndex: count - Math.abs(offset),
  }
}

function VaultFan({ cards }) {
  if (!cards.length) return <EmptyVault />

  // px-5 reserves room for the rake: a rotated card's corner reaches past its
  // layout box and would otherwise sit flush against the viewport edge.
  return (
    <div className="fan flex justify-center px-5 pt-4 lg:pt-0">
      {cards.map((card, i) => (
        <div
          key={card.id}
          className="fan-slot relative w-18 shrink-0 not-first:-ml-6 sm:w-27.5 sm:not-first:-ml-9 lg:w-31 lg:not-first:-ml-10"
          style={fanStyle(i, cards.length)}
        >
          <Link
            to={`/binders/${card.folder_id}`}
            className="group block rounded-md outline-none"
            title={`${card.name} · ${money(card.line_value)} · ${card.folder_name}`}
          >
            <div
              className="animate-deal overflow-hidden rounded-md border border-border-card bg-surface-elevated shadow-pop"
              style={{ animationDelay: `${140 + i * 70}ms` }}
            >
              {card.image_url ? (
                <img
                  src={card.image_url}
                  alt={card.name}
                  className="aspect-2.5/3.5 w-full object-cover"
                />
              ) : (
                <div className="flex aspect-2.5/3.5 w-full items-center justify-center px-2 text-center font-mono text-[10px] text-ink-muted">
                  {card.name}
                </div>
              )}
            </div>
          </Link>
        </div>
      ))}
    </div>
  )
}

/* First run: the vault is powered on and empty. The same halftone field the
   landing page resolves cards out of, here with nothing in it yet. */
function EmptyVault() {
  return (
    <div className="relative mx-auto aspect-2.5/3.5 w-44 overflow-hidden rounded-md border border-dashed border-border-input sm:w-56">
      <AsciiField cell={10} className="absolute inset-0 h-full w-full opacity-70" />
      <div className="absolute inset-0 flex items-end justify-center pb-5">
        <span className="label text-ink-muted">Empty</span>
      </div>
    </div>
  )
}

/* --------------------------------------------------------------------------
   Telemetry: the supporting figures on one hairline-divided rail. Deliberately
   not four boxes; the readout above stays the only focal number.
   -------------------------------------------------------------------------- */

function Telemetry({ totalCards, binderCount, packStats, wishlistCount }) {
  const hasRips = packStats.session_count > 0
  const cells = [
    { label: 'Cards', value: String(totalCards), to: '/binders' },
    { label: 'Binders', value: String(binderCount), to: '/binders' },
    {
      label: 'Pack ROI',
      value: hasRips ? percent(packStats.roi) : 'No rips',
      tone: hasRips ? (packStats.net >= 0 ? 'positive' : 'negative') : 'muted',
      to: '/rip-or-skip',
    },
    { label: 'Watching', value: String(wishlistCount), to: '/watchlist' },
  ]

  const tones = {
    positive: 'text-positive',
    negative: 'text-negative',
    muted: 'text-ink-muted',
  }

  return (
    <div className="stagger mt-14 grid grid-cols-2 border-y border-border sm:grid-cols-4">
      {cells.map((c, i) => (
        <Link
          key={c.label}
          to={c.to}
          style={{ '--i': i + 3 }}
          className="group border-border px-4 py-5 transition-colors not-first:border-l max-sm:nth-[3]:border-l-0 max-sm:nth-[n+3]:border-t"
        >
          <p className="label transition-colors group-hover:text-accent">{c.label}</p>
          <p
            className={`mt-2 font-mono text-xl font-medium tabular-nums ${tones[c.tone] || 'text-ink'}`}
          >
            {c.value}
          </p>
        </Link>
      ))}
    </div>
  )
}

/* --------------------------------------------------------------------------
   Panels
   -------------------------------------------------------------------------- */

function PanelHeading({ children, action }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-4 border-b border-border pb-3">
      <h2 className="label text-ink-secondary">{children}</h2>
      {action}
    </div>
  )
}

function PanelLink({ to, children }) {
  return (
    <Link
      to={to}
      className="group flex shrink-0 items-center gap-1.5 font-mono text-[11px] tracking-[0.12em] text-ink-muted uppercase transition-colors hover:text-accent"
    >
      {children}
      <span className="transition-transform duration-300 group-hover:translate-x-0.5">
        &gt;&gt;
      </span>
    </Link>
  )
}

function EmptyRow({ children }) {
  return (
    <p className="flex items-center gap-3 border border-dashed border-border-input px-5 py-8 text-sm text-ink-muted">
      <Icon d={paths.empty} className="h-5 w-5 shrink-0 text-ink-faint" />
      {children}
    </p>
  )
}

/* --------------------------------------------------------------------------
   Composition: where the value actually sits.

   A vault total says how much. This says how it is distributed, which is the
   part a collector cannot work out in their head. Both bars are aggregated on
   the server across every card, so they describe the whole collection rather
   than the handful the page happens to have loaded.
   -------------------------------------------------------------------------- */

/* One accent, stepped. Segments read as one material at different depths
   rather than as a second and third colour arriving on the page. */
const SEGMENT_ALPHA = [1, 0.72, 0.52, 0.37, 0.26, 0.18]

function segmentStyle(i) {
  return { backgroundColor: 'var(--color-accent)', opacity: SEGMENT_ALPHA[i] ?? 0.12 }
}

function StackedBar({ slices, total, labelOf, className = '' }) {
  if (!total) return null
  return (
    <div className={`flex h-2.5 w-full overflow-hidden rounded-full bg-surface ${className}`}>
      {slices.map((slice, i) => (
        <span
          key={labelOf(slice)}
          className="h-full first:rounded-l-full last:rounded-r-full"
          style={{ ...segmentStyle(i), width: `${(slice.value / total) * 100}%` }}
          title={`${labelOf(slice)}: ${money(slice.value)}`}
        />
      ))}
    </div>
  )
}

function Legend({ slices, total, labelOf, hrefOf }) {
  return (
    <ul className="stagger mt-6">
      {slices.map((slice, i) => {
        const share = total ? (slice.value / total) * 100 : 0
        const label = labelOf(slice)
        const row = (
          <>
            <span
              className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
              style={segmentStyle(i)}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-ink">{label}</span>
              <span className="block font-mono text-[11px] tracking-[0.1em] text-ink-muted uppercase">
                {slice.cards} {slice.cards === 1 ? 'card' : 'cards'}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block font-mono text-sm font-medium text-ink tabular-nums">
                {money(slice.value)}
              </span>
              <span className="block font-mono text-[11px] text-ink-faint tabular-nums">
                {share.toFixed(1)}%
              </span>
            </span>
          </>
        )

        const className =
          'flex items-start gap-3.5 border-b border-border px-1 py-3.5 transition-colors hover:bg-surface'

        return (
          <li key={label} style={{ '--i': i }}>
            {hrefOf ? (
              <Link to={hrefOf(slice)} className={`group ${className}`}>
                {row}
              </Link>
            ) : (
              <div className={className}>{row}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function Composition({ composition }) {
  const { by_binder: binders, total_value: total, top_share: topShare } = composition

  if (!binders.length) {
    return (
      <section className="mt-14">
        <PanelHeading action={<PanelLink to="/binders">All binders</PanelLink>}>
          Where the value sits
        </PanelHeading>
        <EmptyRow>
          <span>
            No binders yet.{' '}
            <Link to="/binders" className="text-accent underline">
              Create your first
            </Link>
            .
          </span>
        </EmptyRow>
      </section>
    )
  }

  return (
    <section className="mt-14">
      <PanelHeading action={<PanelLink to="/binders">All binders</PanelLink>}>
        Where the value sits
      </PanelHeading>

      <StackedBar slices={binders} total={total} labelOf={(b) => b.name} />

      {/* Concentration is the reading a collector cannot do by eye: how much of
          the vault is riding on one card. */}
      <p className="mt-4 text-sm text-ink-muted">
        Your single most valuable card is{' '}
        <span className="font-mono text-ink tabular-nums">
          {(topShare * 100).toFixed(1)}%
        </span>{' '}
        of the vault, spread across {binders.length}{' '}
        {binders.length === 1 ? 'binder' : 'binders'}.
      </p>

      <Legend
        slices={binders}
        total={total}
        labelOf={(b) => b.name}
        hrefOf={(b) => `/binders/${b.id}`}
      />
    </section>
  )
}

function RarityMix({ composition }) {
  const { by_rarity: rarities, total_value: total } = composition

  return (
    <section>
      <PanelHeading>Value by rarity</PanelHeading>
      {rarities.length === 0 ? (
        <EmptyRow>
          <span>Nothing filed yet, so there is no mix to read.</span>
        </EmptyRow>
      ) : (
        <>
          <StackedBar slices={rarities} total={total} labelOf={(r) => r.rarity} />
          <Legend slices={rarities} total={total} labelOf={(r) => r.rarity} />
        </>
      )}
    </section>
  )
}

/* --------------------------------------------------------------------------
   The rip ledger: what the packs cost against what came out of them, on one
   shared scale so the gap between the two bars is the answer.
   -------------------------------------------------------------------------- */

function RipLedger({ packStats }) {
  const { total_spent: spent, total_pulled: pulled, net, roi, session_count: sessions } = packStats
  const up = net >= 0
  const scale = Math.max(spent, pulled, 1)

  return (
    <section className="mt-14">
      <PanelHeading action={<PanelLink to="/rip-or-skip">Rip or skip</PanelLink>}>
        The honest subtraction
      </PanelHeading>

      {sessions === 0 ? (
        <EmptyRow>
          <span>
            No rips logged.{' '}
            <Link to="/rip-or-skip" className="text-accent underline">
              Log a pack
            </Link>{' '}
            to see what it actually cost.
          </span>
        </EmptyRow>
      ) : (
        <div className="grid gap-10 sm:grid-cols-[1fr_auto] sm:items-end sm:gap-14">
          <div className="stagger min-w-0">
            <LedgerBar label="Spent on packs" value={spent} scale={scale} index={0} />
            <LedgerBar label="Pulled, at market" value={pulled} scale={scale} index={1} accent />
          </div>

          <div className="shrink-0 sm:text-right">
            <p className="label">Net</p>
            <p
              className={`mt-1.5 font-mono text-[clamp(1.75rem,5vw,2.75rem)] leading-none font-medium tabular-nums ${
                up ? 'text-positive' : 'text-negative'
              }`}
            >
              {up ? '+' : '-'}
              {money(Math.abs(net))}
            </p>
            <p className="mt-2.5 font-mono text-[11px] text-ink-muted tabular-nums">
              {percent(roi)} return over {sessions} {sessions === 1 ? 'set' : 'sets'}
            </p>
          </div>
        </div>
      )}
    </section>
  )
}

function LedgerBar({ label, value, scale, index, accent = false }) {
  return (
    <div style={{ '--i': index }} className="not-first:mt-6">
      <div className="flex items-baseline justify-between gap-4">
        <p className="label">{label}</p>
        <p className="font-mono text-sm font-medium text-ink tabular-nums">{money(value)}</p>
      </div>
      <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-surface">
        <span
          className="block h-full rounded-full"
          style={{
            width: `${(value / scale) * 100}%`,
            backgroundColor: accent ? 'var(--color-accent)' : 'var(--color-border-input)',
          }}
        />
      </div>
    </div>
  )
}

// Cards already at or under their target first, then the ones closest above it.
// Without a price or a target there's nothing to compare, so those go last.
function closestToTarget(items) {
  const distance = (item) =>
    item.market_price > 0 && item.target_price > 0 ? item.pct_from_target : Infinity
  // comparing with < and > because Infinity - Infinity isn't a number
  return [...items].sort((a, b) => {
    const [x, y] = [distance(a), distance(b)]
    return x < y ? -1 : x > y ? 1 : 0
  })
}

function WatchlistPreview({ items, total }) {
  return (
    <section>
      <PanelHeading
        action={total > 0 ? <PanelLink to="/watchlist">All {total}</PanelLink> : null}
      >
        Closest to your target
      </PanelHeading>

      {items.length === 0 ? (
        <EmptyRow>
          <span>
            Nothing on your watchlist.{' '}
            <Link to="/search" className="text-accent underline">
              Track a card
            </Link>
            .
          </span>
        </EmptyRow>
      ) : (
        <div className="stagger">
          {items.map((item, i) => {
            const over = item.pct_from_target
            // 0 means we don't know the card's price, not that it's free
            const noPrice = !item.market_price
            const atOrUnder = !noPrice && over <= 0
            const hasTarget = item.target_price > 0
            // How far the market has come toward the number you set. Full bar
            // means the card is at or under it.
            const proximity =
              hasTarget && !noPrice
                ? Math.max(0, Math.min(1, item.target_price / item.market_price))
                : 0

            return (
              <Link
                key={item.id}
                to="/watchlist"
                style={{ '--i': i }}
                className="group flex items-center gap-3.5 border-b border-border px-1 py-3 transition-colors hover:bg-surface"
              >
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt=""
                    className="h-14 w-10 shrink-0 rounded-sm border border-border-card object-contain"
                  />
                ) : (
                  <div className="h-14 w-10 shrink-0 rounded-sm border border-border-card bg-surface-elevated" />
                )}

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">
                    {item.name}
                  </span>
                  <span className="mt-1 flex items-center gap-2 font-mono text-[11px] text-ink-muted tabular-nums">
                    {noPrice ? '-' : money(item.market_price)}
                    {hasTarget && (
                      <>
                        <span className="text-ink-faint">-&gt;</span>
                        <span className="text-ink-secondary">{money(item.target_price)}</span>
                      </>
                    )}
                  </span>
                  {hasTarget && (
                    <span className="mt-1.5 block h-px w-24 bg-border">
                      <span
                        className={`block h-px transition-[width] duration-700 ease-out ${
                          atOrUnder ? 'bg-positive' : 'bg-ink-faint'
                        }`}
                        style={{ width: `${proximity * 100}%` }}
                      />
                    </span>
                  )}
                </span>

                {hasTarget && (
                  <span
                    className={`shrink-0 font-mono text-[11px] font-medium tabular-nums ${
                      atOrUnder ? 'text-positive' : 'text-ink-muted'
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
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}
