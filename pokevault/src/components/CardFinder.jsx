import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../lib/api'
import CardTile from './CardTile'
import { Button, EmptyState, ErrorText, Input, Spinner } from './ui'
import { paths } from './Mark'

// The set-browse endpoint returns no prices, and there's no batch price lookup,
// so we fetch prices one card at a time via /cards/:id. Only auto-price a
// filtered view this small, to respect the API's 100 req/hour limit.
const MAX_AUTOPRICE = 60

// Shared card picker used by Find Cards and the Rip-or-Skip pull manager.
// Two modes:
//   - "name": free-text search across all sets (slower; one API call per query)
//   - "set":  pick a set, load it once, then filter by rarity instantly
// `renderAction(card)` supplies the per-card overlay (add to binder, log pull, …).
export default function CardFinder({ renderAction }) {
  const [mode, setMode] = useState('name')

  return (
    <div>
      <div className="mb-4 inline-flex rounded-lg border border-border-input bg-surface p-1">
        {[
          ['name', 'By name'],
          ['set', 'By set'],
        ].map(([value, label]) => (
          <button
            key={value}
            onClick={() => setMode(value)}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
              mode === value
                ? 'bg-surface-active text-accent'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'name' ? (
        <NameMode renderAction={renderAction} />
      ) : (
        <SetMode renderAction={renderAction} />
      )}
    </div>
  )
}

// Some rarities come back as raw enums like "MEGA_ATTACK_RARE"; make them readable.
function prettyRarity(r) {
  if (!r.includes('_')) return r
  return r
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

function ResultGrid({ cards, renderAction }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {cards.map((card) => (
        <CardTile key={card.card_id} card={card} action={renderAction(card)} />
      ))}
    </div>
  )
}

// The card API sends search results one page at a time, sorted by set name, so
// newer sets like "SV: White Flare" are often past the first page.
const PAGE_SIZE = 24

function NameMode({ renderAction }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  // what was actually searched, so editing the box doesn't change "Show more"
  const [searched, setSearched] = useState('')
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)

  async function run(e) {
    e.preventDefault()
    if (!query.trim()) return
    setLoading(true)
    setError('')
    try {
      const cards = await api.searchCards(query.trim(), PAGE_SIZE, 1)
      setResults(cards)
      setSearched(query.trim())
      setPage(1)
      // a full page means there are probably more after it
      setHasMore(cards.length === PAGE_SIZE)
    } catch (err) {
      setError(err.message)
      setResults(null)
      setHasMore(false)
    } finally {
      setLoading(false)
    }
  }

  async function showMore() {
    setLoadingMore(true)
    setError('')
    try {
      const next = await api.searchCards(searched, PAGE_SIZE, page + 1)
      // skip any card we already show, in case the API repeats one
      const seen = new Set(results.map((c) => c.card_id))
      setResults([...results, ...next.filter((c) => !seen.has(c.card_id))])
      setPage(page + 1)
      setHasMore(next.length === PAGE_SIZE)
    } catch (err) {
      setError(err.message) // the cards already shown stay
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <div>
      <form onSubmit={run} className="mb-6 flex max-w-xl gap-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Card name, e.g. Charizard, Pikachu ex…"
          autoFocus
        />
        <Button type="submit" disabled={loading}>
          {loading ? 'Searching…' : 'Search'}
        </Button>
      </form>

      <ErrorText>{error}</ErrorText>
      {loading && (
        <div className="flex justify-center py-16">
          <Spinner className="h-8 w-8" />
        </div>
      )}
      {!loading && results && results.length === 0 && (
        <EmptyState title="No cards found" icon={paths.search}>
          Try another spelling or the “By set” tab.
        </EmptyState>
      )}
      {!loading && results && results.length > 0 && (
        <>
          <ResultGrid cards={results} renderAction={renderAction} />
          {hasMore && (
            <div className="mt-6 flex justify-center">
              <Button variant="secondary" onClick={showMore} disabled={loadingMore}>
                {loadingMore ? 'Loading…' : 'Show more'}
              </Button>
            </div>
          )}
        </>
      )}
      {!loading && results === null && !error && (
        <EmptyState title="Search by card name" icon={paths.search}>
          Type a card name above, or switch to “By set” to browse a whole set.
        </EmptyState>
      )}
    </div>
  )
}

function SetMode({ renderAction }) {
  const [setQuery, setSetQuery] = useState('')
  const [setResults, setSetResults] = useState(null) // matching sets to pick from
  const [selectedSet, setSelectedSet] = useState(null)
  const [cards, setCards] = useState(null)
  const [rarity, setRarity] = useState('all')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function findSets(e) {
    e.preventDefault()
    if (!setQuery.trim()) return
    setLoading(true)
    setError('')
    setSetResults(null)
    setSelectedSet(null)
    setCards(null)
    try {
      const sets = await api.searchSets(setQuery.trim())
      setSetResults(sets)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function openSet(set) {
    setSelectedSet(set)
    setCards(null)
    setRarity('all')
    setLoading(true)
    setError('')
    try {
      setCards(await api.getSetCards(set.set_id))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const rarities = useMemo(() => {
    if (!cards) return []
    return [...new Set(cards.map((c) => c.rarity).filter(Boolean))].sort()
  }, [cards])

  const shown = useMemo(() => {
    if (!cards) return []
    return rarity === 'all' ? cards : cards.filter((c) => c.rarity === rarity)
  }, [cards, rarity])

  // Lazily look up prices for the currently-filtered cards and cache them.
  const [priceMap, setPriceMap] = useState({}) // card_id -> price
  const [pricing, setPricing] = useState(false)
  const priceCache = useRef({}) // persists across filter changes this session
  const tooManyToPrice = shown.length > MAX_AUTOPRICE

  useEffect(() => {
    setPriceMap(priceCache.current)
    if (!cards || tooManyToPrice) return
    const targets = shown.filter(
      (c) => !c.market_price && priceCache.current[c.card_id] === undefined
    )
    if (targets.length === 0) return

    let cancelled = false
    setPricing(true)
    const queue = [...targets]
    async function worker() {
      while (queue.length && !cancelled) {
        const c = queue.shift()
        let price = c.market_price || 0
        try {
          const full = await api.getCard(c.card_id)
          price = full.market_price || 0
        } catch {
          // leave at 0; user can still price it manually after adding
        }
        priceCache.current[c.card_id] = price
        if (!cancelled) setPriceMap({ ...priceCache.current })
      }
    }
    // Small concurrency pool to stay gentle on the rate limit.
    Promise.all([worker(), worker(), worker(), worker()]).then(() => {
      if (!cancelled) setPricing(false)
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, rarity])

  // Merge fetched prices into the cards we render (and hand to renderAction, so
  // adding a card reuses the price instead of fetching again).
  const displayCards = useMemo(
    () => shown.map((c) => ({ ...c, market_price: priceMap[c.card_id] ?? c.market_price })),
    [shown, priceMap]
  )

  return (
    <div>
      {!selectedSet && (
        <>
          <form onSubmit={findSets} className="mb-6 flex max-w-xl gap-2">
            <Input
              value={setQuery}
              onChange={(e) => setSetQuery(e.target.value)}
              placeholder="Set name, e.g. Ascended Heroes, 151, Obsidian Flames…"
              autoFocus
            />
            <Button type="submit" disabled={loading}>
              {loading ? 'Searching…' : 'Find set'}
            </Button>
          </form>

          <ErrorText>{error}</ErrorText>
          {loading && (
            <div className="flex justify-center py-16">
              <Spinner className="h-8 w-8" />
            </div>
          )}
          {!loading && setResults && setResults.length === 0 && (
            <EmptyState title="No sets found" icon={paths.search}>
              Check the spelling, or try a shorter name.
            </EmptyState>
          )}
          {!loading && setResults && setResults.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {setResults.map((s) => (
                <button
                  key={s.set_id}
                  onClick={() => openSet(s)}
                  className="flex items-center gap-3 rounded-lg border border-border-card bg-surface p-3 text-left transition-colors hover:border-accent"
                >
                  {s.logo_url ? (
                    <img
                      src={s.logo_url}
                      alt=""
                      className="h-8 w-16 shrink-0 object-contain"
                    />
                  ) : (
                    <div className="h-8 w-16 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{s.name}</p>
                    <p className="truncate text-xs text-ink-faint">
                      {s.series} · {s.total} cards · {s.release_date}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
          {!loading && setResults === null && !error && (
            <EmptyState title="Browse a whole set" icon={paths.binders}>
              Search a set, then filter by rarity and add the cards you pulled, with
              no card-by-card searching.
            </EmptyState>
          )}
        </>
      )}

      {selectedSet && (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <button
              onClick={() => {
                setSelectedSet(null)
                setCards(null)
              }}
              className="text-sm text-ink-muted hover:text-ink"
            >
              ← Sets
            </button>
            <span className="font-semibold text-ink">{selectedSet.name}</span>
            {pricing && (
              <span className="flex items-center gap-1.5 text-xs text-ink-faint">
                <Spinner className="h-3.5 w-3.5" /> loading prices…
              </span>
            )}
            {rarities.length > 0 && (
              <select
                value={rarity}
                onChange={(e) => setRarity(e.target.value)}
                className="ml-auto rounded-lg border border-border-input bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
              >
                <option value="all">All rarities ({cards.length})</option>
                {rarities.map((r) => (
                  <option key={r} value={r}>
                    {prettyRarity(r)} ({cards.filter((c) => c.rarity === r).length})
                  </option>
                ))}
              </select>
            )}
          </div>

          {tooManyToPrice && (
            <p className="mb-4 text-xs text-ink-faint">
              Showing {shown.length} cards. Filter by rarity ({MAX_AUTOPRICE} or fewer)
              to load prices, or just add a card and its price fills in.
            </p>
          )}

          <ErrorText>{error}</ErrorText>
          {loading && (
            <div className="flex justify-center py-16">
              <Spinner className="h-8 w-8" />
            </div>
          )}
          {!loading && cards && shown.length === 0 && (
            <p className="py-10 text-center text-sm text-ink-muted">
              No cards match that rarity.
            </p>
          )}
          {!loading && shown.length > 0 && (
            <ResultGrid cards={displayCards} renderAction={renderAction} />
          )}
        </>
      )}
    </div>
  )
}
