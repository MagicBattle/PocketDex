import { useState } from 'react'
import { api } from '../lib/api'
import CardTile from '../components/CardTile'
import AddToBinderModal from '../components/AddToBinderModal'
import { Button, EmptyState, ErrorText, Input, PageHeader, Spinner } from '../components/ui'

export default function Search() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [toast, setToast] = useState('')

  async function handleSearch(e) {
    e.preventDefault()
    if (!query.trim()) return
    setLoading(true)
    setError('')
    try {
      const data = await api.searchCards(query.trim())
      setResults(data)
    } catch (err) {
      setError(err.message)
      setResults(null)
    } finally {
      setLoading(false)
    }
  }

  function flash(msg) {
    setToast(msg)
    setTimeout(() => setToast(''), 2500)
  }

  async function addToWatchlist(card) {
    try {
      await api.addWishlist({
        card_id: card.card_id,
        name: card.name,
        set_name: card.set_name,
        image_url: card.image_url,
        market_price: card.market_price,
        target_price: card.market_price,
      })
      flash(`Added ${card.name} to your watchlist`)
    } catch (err) {
      flash(err.message)
    }
  }

  return (
    <div>
      <PageHeader
        title="Find Cards"
        subtitle="Search live prices and art from the PokéTCG database."
      />

      <form onSubmit={handleSearch} className="mb-8 flex max-w-xl gap-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, e.g. Charizard, Pikachu ex…"
          autoFocus
        />
        <Button type="submit" disabled={loading}>
          {loading ? 'Searching…' : 'Search'}
        </Button>
      </form>

      <ErrorText>{error}</ErrorText>

      {loading && (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8" />
        </div>
      )}

      {!loading && results !== null && results.length === 0 && (
        <EmptyState title="No cards found" icon="🔍">
          Try another spelling or a different card name.
        </EmptyState>
      )}

      {!loading && results && results.length > 0 && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {results.map((card) => (
            <CardTile
              key={card.card_id}
              card={card}
              action={
                <div className="flex flex-col gap-2">
                  <Button onClick={() => setSelected(card)} className="px-4 py-2">
                    ＋ Binder
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => addToWatchlist(card)}
                    className="px-4 py-2"
                  >
                    ♥ Watchlist
                  </Button>
                </div>
              }
            />
          ))}
        </div>
      )}

      {results === null && !loading && !error && (
        <EmptyState title="Search the PokéTCG universe" icon="✦">
          Start typing a card name above to see live prices and add cards to your
          binders or watchlist.
        </EmptyState>
      )}

      {selected && (
        <AddToBinderModal
          card={selected}
          open={!!selected}
          onClose={() => setSelected(null)}
          onAdded={() => flash(`Added ${selected.name} to your binder`)}
        />
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-border-card bg-surface-elevated px-5 py-2.5 text-sm text-ink shadow-xl">
          {toast}
        </div>
      )}
    </div>
  )
}
