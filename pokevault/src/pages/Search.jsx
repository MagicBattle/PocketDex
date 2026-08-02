import { useState } from 'react'
import { api, withFreshPrice } from '../lib/api'
import CardFinder from '../components/CardFinder'
import AddToBinderModal from '../components/AddToBinderModal'
import { Button, PageHeader } from '../components/ui'

export default function Search() {
  const [selected, setSelected] = useState(null)
  const [toast, setToast] = useState('')

  function flash(msg) {
    setToast(msg)
    setTimeout(() => setToast(''), 2500)
  }

  async function addToWatchlist(rawCard) {
    try {
      const card = await withFreshPrice(rawCard)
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
        subtitle="Search by name, or browse a whole set and filter by rarity."
      />

      <CardFinder
        renderAction={(card) => (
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
        )}
      />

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
