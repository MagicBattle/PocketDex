import { useEffect, useState } from 'react'
import { api, withFreshPrice } from '../lib/api'
import { Button, ErrorText, Input, Modal, Spinner } from './ui'

// Lets the user drop a given card into one of their binders, or spin up a new
// binder on the spot.
export default function AddToBinderModal({ card, open, onClose, onAdded }) {
  const [folders, setFolders] = useState(null)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)

  function loadFolders() {
    setError('')
    setFolders(null)
    api
      .listFolders()
      .then(setFolders)
      // Fall through to an empty list on failure: leaving folders at null would
      // strand the modal on its loading spinner with no way out.
      .catch((e) => {
        setError(e.message)
        setFolders([])
      })
  }

  useEffect(() => {
    if (!open) return
    loadFolders()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  async function addTo(folderId) {
    setBusyId(folderId)
    setError('')
    try {
      const priced = await withFreshPrice(card)
      await api.addCardToFolder(folderId, {
        card_id: priced.card_id,
        name: priced.name,
        set_name: priced.set_name,
        image_url: priced.image_url,
        rarity: priced.rarity,
        market_price: priced.market_price,
        quantity: 1,
      })
      onAdded?.()
      onClose()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusyId(null)
    }
  }

  async function createAndAdd(e) {
    e.preventDefault()
    if (!newName.trim()) return
    setCreating(true)
    setError('')
    try {
      const folder = await api.createFolder({ name: newName.trim() })
      await addTo(folder.id)
      setNewName('')
    } catch (e) {
      setError(e.message)
    } finally {
      setCreating(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Add “${card?.name}” to a binder`}>
      {folders === null ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : (
        <>
          <div className="mb-4 max-h-60 space-y-2 overflow-y-auto">
            {folders.length === 0 && !error && (
              <p className="text-sm text-ink-muted">
                No binders yet. Create your first one below.
              </p>
            )}
            {folders.map((f) => (
              <button
                key={f.id}
                onClick={() => addTo(f.id)}
                disabled={busyId !== null}
                className="flex w-full items-center justify-between rounded-lg border border-border-card bg-surface px-4 py-3 text-left transition-colors hover:border-border-input disabled:opacity-50"
              >
                <span>
                  <span className="block text-sm font-medium text-ink">{f.name}</span>
                  <span className="block text-xs text-ink-faint">
                    {f.card_count} cards
                  </span>
                </span>
                {busyId === f.id ? (
                  <Spinner />
                ) : (
                  <span className="text-accent">＋</span>
                )}
              </button>
            ))}
          </div>

          <form onSubmit={createAndAdd} className="flex gap-2 border-t border-border pt-4">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New binder name"
            />
            <Button type="submit" variant="secondary" disabled={creating || !newName.trim()}>
              Create
            </Button>
          </form>
        </>
      )}

      {/* Outside the loading branch so a failed load is always reported rather
          than leaving the user staring at a spinner. */}
      {error && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <ErrorText>{error}</ErrorText>
          <Button
            variant="secondary"
            onClick={loadFolders}
            className="shrink-0 px-4 py-1.5"
          >
            Retry
          </Button>
        </div>
      )}
    </Modal>
  )
}
