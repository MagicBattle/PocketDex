import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { money } from '../lib/format'
import {
  Button,
  EmptyState,
  ErrorText,
  Field,
  Input,
  Modal,
  PageHeader,
  Spinner,
} from '../components/ui'
import { paths } from '../components/Mark'

export default function Binders() {
  const [folders, setFolders] = useState(null)
  const [error, setError] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [creating, setCreating] = useState(false)

  async function load() {
    try {
      setFolders(await api.listFolders())
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function handleCreate(e) {
    e.preventDefault()
    setCreating(true)
    setError('')
    try {
      await api.createFolder({ name: name.trim(), description: description.trim() })
      setName('')
      setDescription('')
      setShowCreate(false)
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setCreating(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Binders"
        subtitle="Organize your collection into folders with live totals."
        action={<Button onClick={() => setShowCreate(true)}>＋ New binder</Button>}
      />

      <ErrorText>{error}</ErrorText>

      {folders === null ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8" />
        </div>
      ) : folders.length === 0 ? (
        <EmptyState
          title="No binders yet"
          icon={paths.binders}
          action={<Button onClick={() => setShowCreate(true)}>Create your first binder</Button>}
        >
          Group your cards into folders (a set collection, your PC box, cards for
          trade) and watch each one’s total value.
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {folders.map((f) => (
            <Link
              key={f.id}
              to={`/binders/${f.id}`}
              className="group rounded-xl border border-border-card bg-surface p-5 transition-colors hover:border-border-input"
            >
              <div className="mb-3 flex items-start justify-between">
                <h3 className="font-semibold text-ink group-hover:text-accent">
                  {f.name}
                </h3>
                {f.is_public && (
                  <span className="rounded-full bg-surface-active px-2 py-0.5 text-xs text-accent">
                    shared
                  </span>
                )}
              </div>
              {f.description && (
                <p className="mb-4 line-clamp-2 text-sm text-ink-muted">
                  {f.description}
                </p>
              )}
              <div className="flex items-end justify-between">
                <span className="text-sm text-ink-faint">{f.card_count} cards</span>
                <span className="font-mono text-lg font-bold text-accent">
                  {money(f.total_value)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="New binder">
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Name">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
              placeholder="Vintage Holos"
            />
          </Field>
          <Field label="Description (optional)">
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="WOTC-era favorites"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating || !name.trim()}>
              {creating ? 'Creating…' : 'Create binder'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
