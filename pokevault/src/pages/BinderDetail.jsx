import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { money } from '../lib/format'
import CardTile from '../components/CardTile'
import { Button, EmptyState, ErrorText, Spinner } from '../components/ui'
import { paths } from '../components/Mark'

export default function BinderDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [folder, setFolder] = useState(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  async function load() {
    try {
      setFolder(await api.getFolder(id))
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function toggleShare() {
    setError('')
    try {
      const updated = await api.updateFolder(id, { is_public: !folder.is_public })
      setFolder({ ...folder, is_public: updated.is_public, share_id: updated.share_id })
    } catch (e) {
      setError(e.message)
    }
  }

  function copyLink() {
    const url = `${window.location.origin}/shared/${folder.share_id}`
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function removeCard(rowId) {
    try {
      await api.removeCardFromFolder(id, rowId)
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  async function deleteBinder() {
    if (!confirm(`Delete “${folder.name}”? This can’t be undone.`)) return
    try {
      await api.deleteFolder(id)
      navigate('/binders')
    } catch (e) {
      setError(e.message)
    }
  }

  if (!folder) {
    return (
      <div className="flex justify-center py-20">
        {error ? <ErrorText>{error}</ErrorText> : <Spinner className="h-8 w-8" />}
      </div>
    )
  }

  return (
    <div>
      <Link
        to="/binders"
        className="mb-6 inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink"
      >
        ← All binders
      </Link>

      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">{folder.name}</h1>
          {folder.description && (
            <p className="mt-1 text-sm text-ink-muted">{folder.description}</p>
          )}
          <p className="mt-3 flex items-baseline gap-3">
            <span className="font-mono text-2xl font-bold text-accent">
              {money(folder.total_value)}
            </span>
            <span className="text-sm text-ink-faint">{folder.card_count} cards</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={toggleShare}>
            {folder.is_public ? 'Sharing: On' : 'Share binder'}
          </Button>
          {folder.is_public && (
            <Button variant="secondary" onClick={copyLink}>
              {copied ? 'Copied!' : 'Copy link'}
            </Button>
          )}
          <Button variant="danger" onClick={deleteBinder}>
            Delete
          </Button>
        </div>
      </div>

      {folder.is_public && (
        <div className="mb-6 rounded-lg border border-border-callout bg-callout px-4 py-3 text-sm text-ink-callout">
          This binder is public. Anyone with the link can view it and copy it into
          their own vault.
        </div>
      )}

      <ErrorText>{error}</ErrorText>

      {folder.cards.length === 0 ? (
        <EmptyState
          title="This binder is empty"
          icon={paths.binders}
          action={<Button as={Link} to="/search">Find cards to add</Button>}
        >
          Head to Find Cards and drop some cards in here.
        </EmptyState>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {folder.cards.map((card) => (
            <CardTile
              key={card.id}
              card={card}
              footer={
                card.quantity > 1 ? (
                  <span className="text-xs text-ink-faint">×{card.quantity}</span>
                ) : null
              }
              action={
                <Button
                  variant="danger"
                  onClick={() => removeCard(card.id)}
                  className="px-4 py-2"
                >
                  Remove
                </Button>
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}
