import { useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'
import { money, percent } from '../lib/format'
import {
  Button,
  Card,
  EmptyState,
  ErrorText,
  Field,
  Input,
  Modal,
  PageHeader,
  Spinner,
} from '../components/ui'

export default function RipOrSkip() {
  const [sets, setSets] = useState(null)
  const [error, setError] = useState('')
  const [selectedIds, setSelectedIds] = useState([]) // empty = all sets
  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState(null) // set being edited (count/price)
  const [managing, setManaging] = useState(null) // set whose pulls are open

  async function load() {
    try {
      setSets(await api.listPackSets())
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  // Keep the filter from pointing at sets that no longer exist.
  useEffect(() => {
    if (!sets) return
    setSelectedIds((ids) => ids.filter((id) => sets.some((s) => s.id === id)))
  }, [sets])

  const filtered = useMemo(() => {
    if (!sets) return []
    return selectedIds.length ? sets.filter((s) => selectedIds.includes(s.id)) : sets
  }, [sets, selectedIds])

  // Aggregate verdict over whatever is in view.
  const agg = useMemo(() => {
    const spent = filtered.reduce((s, x) => s + x.total_spent, 0)
    const pulled = filtered.reduce((s, x) => s + x.total_pulled, 0)
    return {
      spent: Math.round(spent * 100) / 100,
      pulled: Math.round(pulled * 100) / 100,
      net: Math.round((pulled - spent) * 100) / 100,
      roi: spent > 0 ? (pulled - spent) / spent : 0,
      sillyGoose: spent > 0 && pulled < spent,
    }
  }, [filtered])

  if (sets === null) {
    return (
      <div className="flex justify-center py-20">
        {error ? <ErrorText>{error}</ErrorText> : <Spinner className="h-8 w-8" />}
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Rip or Skip"
        subtitle="Log the sets you ripped, add your pulls, and find out whether you should’ve kept it sealed."
        action={<Button onClick={() => setShowAdd(true)}>＋ Add set</Button>}
      />

      <ErrorText>{error}</ErrorText>

      {sets.length === 0 ? (
        <EmptyState
          title="No sets yet"
          icon="🎴"
          action={<Button onClick={() => setShowAdd(true)}>Add your first set</Button>}
        >
          Add a set you’ve been ripping (like Ascended Heroes), log how many packs
          you opened and the price, then add your pulls to see if it was worth it.
        </EmptyState>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <FilterDropdown
              sets={sets}
              selectedIds={selectedIds}
              onChange={setSelectedIds}
            />
            <span className="text-sm text-ink-faint">
              Showing {filtered.length} of {sets.length}{' '}
              {sets.length === 1 ? 'set' : 'sets'}
            </span>
          </div>

          <VerdictCallout agg={agg} count={filtered.length} />

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {filtered.map((s) => (
              <SetCard
                key={s.id}
                set={s}
                onManage={() => setManaging(s)}
                onEdit={() => setEditing(s)}
                onDelete={async () => {
                  if (!confirm(`Delete “${s.name}” and its pulls?`)) return
                  try {
                    await api.deletePackSet(s.id)
                    await load()
                  } catch (e) {
                    setError(e.message)
                  }
                }}
              />
            ))}
          </div>
        </>
      )}

      {showAdd && (
        <AddSetModal
          existingNames={sets.map((s) => s.name)}
          onClose={() => setShowAdd(false)}
          onCreated={async () => {
            setShowAdd(false)
            await load()
          }}
        />
      )}

      {editing && (
        <EditSetModal
          set={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null)
            await load()
          }}
        />
      )}

      {managing && (
        <PullManagerModal
          set={managing}
          onClose={() => setManaging(null)}
          onChanged={load}
        />
      )}
    </div>
  )
}

function VerdictCallout({ agg, count }) {
  if (count === 0) {
    return (
      <div className="rounded-xl border border-border-callout bg-callout px-5 py-4 text-sm text-ink-callout">
        Nothing selected. Pick a set in the filter to see the verdict.
      </div>
    )
  }
  return (
    <div className="rounded-xl border border-border-callout bg-callout px-5 py-4">
      <p className="text-sm leading-relaxed text-ink-callout">
        <span className="font-semibold text-ink">Reality check:</span> across{' '}
        {count} {count === 1 ? 'set' : 'sets'} you spent{' '}
        <span className="font-mono text-ink">{money(agg.spent)}</span> ripping and
        pulled <span className="font-mono text-ink">{money(agg.pulled)}</span>.{' '}
        {agg.spent === 0 ? (
          <span className="text-ink-muted">Add packs and pulls to see the verdict.</span>
        ) : agg.sillyGoose ? (
          <span className="text-negative">
            🪿 Silly goose — you’re down {money(Math.abs(agg.net))}. You should’ve kept
            it sealed or bought the singles.
          </span>
        ) : (
          <span className="text-positive">
            Worth the rip — you’re up {money(agg.net)} ({percent(agg.roi)}).
          </span>
        )}
      </p>
    </div>
  )
}

function SetCard({ set, onManage, onEdit, onDelete }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-ink">{set.name}</h3>
          <p className="mt-0.5 text-xs text-ink-faint">
            {set.pack_count} packs × {money(set.price_per_pack)} ·{' '}
            {set.pull_count} pulls
          </p>
        </div>
        {set.pack_count > 0 &&
          (set.silly_goose ? (
            <span className="shrink-0 rounded-full bg-surface-hover px-2.5 py-1 text-xs font-semibold text-negative">
              🪿 Silly goose
            </span>
          ) : set.total_pulled > 0 ? (
            <span className="shrink-0 rounded-full bg-surface-active px-2.5 py-1 text-xs font-semibold text-positive">
              Worth it
            </span>
          ) : null)}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-4">
        <Stat label="Spent" value={money(set.total_spent)} />
        <Stat label="Pulled" value={money(set.total_pulled)} />
        <Stat
          label="Net"
          value={money(set.net)}
          tone={set.net >= 0 ? 'positive' : 'negative'}
        />
      </div>

      <div className="mt-4 flex items-center gap-2">
        <Button onClick={onManage} className="px-4 py-2">
          Add / view pulls
        </Button>
        <Button variant="secondary" onClick={onEdit} className="px-4 py-2">
          Edit
        </Button>
        <button
          onClick={onDelete}
          className="ml-auto rounded-lg px-2 py-1.5 text-ink-faint transition-colors hover:bg-surface-hover hover:text-negative"
          aria-label="Delete set"
        >
          ✕
        </button>
      </div>
    </Card>
  )
}

function Stat({ label, value, tone }) {
  const toneClass =
    tone === 'positive'
      ? 'text-positive'
      : tone === 'negative'
        ? 'text-negative'
        : 'text-ink'
  return (
    <div>
      <p className="text-xs text-ink-faint">{label}</p>
      <p className={`mt-0.5 font-mono text-sm font-semibold ${toneClass}`}>{value}</p>
    </div>
  )
}

function FilterDropdown({ sets, selectedIds, onChange }) {
  const [open, setOpen] = useState(false)
  const allSelected = selectedIds.length === 0

  function toggle(id) {
    onChange(
      selectedIds.includes(id)
        ? selectedIds.filter((x) => x !== id)
        : [...selectedIds, id]
    )
  }

  const label = allSelected
    ? 'All sets'
    : selectedIds.length === 1
      ? sets.find((s) => s.id === selectedIds[0])?.name
      : `${selectedIds.length} sets`

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-lg border border-border-input bg-surface px-4 py-2 text-sm text-ink transition-colors hover:border-ink-faint"
      >
        <span className="text-ink-faint">Filter:</span>
        <span className="font-medium">{label}</span>
        <span className="text-ink-faint">▾</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute z-20 mt-2 w-60 rounded-xl border border-border-card bg-surface-elevated p-2 shadow-pop">
            <button
              onClick={() => onChange([])}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-surface-hover ${
                allSelected ? 'text-accent' : 'text-ink'
              }`}
            >
              All sets {allSelected && <span>✓</span>}
            </button>
            <div className="my-1 border-t border-border" />
            <div className="max-h-64 overflow-y-auto">
              {sets.map((s) => {
                const on = selectedIds.includes(s.id)
                return (
                  <button
                    key={s.id}
                    onClick={() => toggle(s.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-surface-hover ${
                      on ? 'text-accent' : 'text-ink-secondary'
                    }`}
                  >
                    <span className="truncate">{s.name}</span>
                    {on && <span>✓</span>}
                  </button>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function AddSetModal({ existingNames, onClose, onCreated }) {
  const [name, setName] = useState('')
  const [packCount, setPackCount] = useState('')
  const [price, setPrice] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const lowerExisting = existingNames.map((n) => n.trim().toLowerCase())
  const duplicate = lowerExisting.includes(name.trim().toLowerCase())

  async function submit(e) {
    e.preventDefault()
    if (duplicate) {
      setError('You already have a set with that name.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await api.createPackSet({
        name: name.trim(),
        pack_count: parseInt(packCount, 10) || 0,
        price_per_pack: parseFloat(price) || 0,
      })
      onCreated()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Add a set">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Set name">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
            placeholder="Ascended Heroes"
          />
        </Field>
        {name.trim() && duplicate && (
          <p className="text-sm text-negative">
            You already have “{name.trim()}”. Set names must be unique.
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Packs opened">
            <Input
              type="number"
              min="0"
              value={packCount}
              onChange={(e) => setPackCount(e.target.value)}
              placeholder="50"
            />
          </Field>
          <Field label="Price per pack ($)">
            <Input
              type="number"
              step="0.01"
              min="0"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="5.00"
            />
          </Field>
        </div>
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving || !name.trim() || duplicate}>
            {saving ? 'Adding…' : 'Add set'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function EditSetModal({ set, onClose, onSaved }) {
  const [packCount, setPackCount] = useState(String(set.pack_count))
  const [price, setPrice] = useState(String(set.price_per_pack))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await api.updatePackSet(set.id, {
        pack_count: parseInt(packCount, 10) || 0,
        price_per_pack: parseFloat(price) || 0,
      })
      onSaved()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={`Edit ${set.name}`}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Packs opened">
            <Input
              type="number"
              min="0"
              value={packCount}
              onChange={(e) => setPackCount(e.target.value)}
              autoFocus
            />
          </Field>
          <Field label="Price per pack ($)">
            <Input
              type="number"
              step="0.01"
              min="0"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </Field>
        </div>
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function PullManagerModal({ set, onClose, onChanged }) {
  const [detail, setDetail] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState(null)
  const [searching, setSearching] = useState(false)
  const [busyId, setBusyId] = useState(null)

  async function loadDetail() {
    try {
      setDetail(await api.getPackSet(set.id))
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => {
    loadDetail()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function search(e) {
    e.preventDefault()
    if (!query.trim()) return
    setSearching(true)
    setError('')
    try {
      setResults(await api.searchCards(query.trim(), 12))
    } catch (e) {
      setError(e.message)
    } finally {
      setSearching(false)
    }
  }

  async function addPull(card) {
    setBusyId(card.card_id)
    setError('')
    try {
      await api.addPull(set.id, {
        card_id: card.card_id,
        name: card.name,
        set_name: card.set_name,
        image_url: card.image_url,
        market_price: card.market_price,
        quantity: 1,
      })
      await loadDetail()
      onChanged()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusyId(null)
    }
  }

  async function removePull(pullId) {
    try {
      await api.removePull(set.id, pullId)
      await loadDetail()
      onChanged()
    } catch (e) {
      setError(e.message)
    }
  }

  const spent = detail ? detail.total_spent : set.total_spent
  const pulled = detail ? detail.total_pulled : set.total_pulled

  return (
    <Modal open onClose={onClose} title={`${set.name} — pulls`} size="lg">
      <div className="mb-4 flex flex-wrap gap-4 rounded-lg border border-border-card bg-surface px-4 py-3 text-sm">
        <span className="text-ink-muted">
          Spent <span className="font-mono text-ink">{money(spent)}</span>
        </span>
        <span className="text-ink-muted">
          Pulled <span className="font-mono text-ink">{money(pulled)}</span>
        </span>
        <span
          className={`font-mono font-semibold ${
            pulled - spent >= 0 ? 'text-positive' : 'text-negative'
          }`}
        >
          {pulled - spent >= 0 ? 'Up' : 'Down'} {money(Math.abs(pulled - spent))}
        </span>
      </div>

      <form onSubmit={search} className="mb-4 flex gap-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search a card you pulled…"
          autoFocus
        />
        <Button type="submit" disabled={searching}>
          {searching ? 'Searching…' : 'Search'}
        </Button>
      </form>

      {results && (
        <div className="mb-5 grid max-h-56 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
          {results.length === 0 && (
            <p className="col-span-full text-sm text-ink-muted">No cards found.</p>
          )}
          {results.map((card) => (
            <button
              key={card.card_id}
              onClick={() => addPull(card)}
              disabled={busyId !== null}
              className="group relative overflow-hidden rounded-lg border border-border-card bg-surface text-left transition-colors hover:border-accent disabled:opacity-50"
              title={`Add ${card.name}`}
            >
              <div className="aspect-[2.5/3.5] bg-surface-elevated">
                {card.image_url && (
                  <img
                    src={card.image_url}
                    alt={card.name}
                    loading="lazy"
                    className="h-full w-full object-contain"
                  />
                )}
              </div>
              <div className="p-1.5">
                <p className="truncate text-xs text-ink">{card.name}</p>
                <p className="font-mono text-xs text-accent">
                  {card.market_price ? money(card.market_price) : '-'}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      <ErrorText>{error}</ErrorText>

      <h3 className="mb-2 text-sm font-semibold text-ink">
        Your pulls {detail && `(${detail.pulls.length})`}
      </h3>
      {!detail ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : detail.pulls.length === 0 ? (
        <p className="py-4 text-sm text-ink-muted">
          No pulls yet. Search above and click a card to add it.
        </p>
      ) : (
        <div className="space-y-2">
          {detail.pulls.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-3 rounded-lg border border-border-card bg-surface p-2"
            >
              {p.image_url ? (
                <img
                  src={p.image_url}
                  alt={p.name}
                  className="h-12 w-9 shrink-0 rounded object-contain"
                />
              ) : (
                <div className="h-12 w-9 shrink-0 rounded bg-surface-elevated" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-ink">{p.name}</p>
                <p className="truncate text-xs text-ink-faint">{p.set_name || '-'}</p>
              </div>
              {p.quantity > 1 && (
                <span className="text-xs text-ink-faint">×{p.quantity}</span>
              )}
              <span className="font-mono text-sm text-accent">
                {money(p.market_price * p.quantity)}
              </span>
              <button
                onClick={() => removePull(p.id)}
                className="rounded-lg px-2 py-1 text-ink-faint transition-colors hover:bg-surface-hover hover:text-negative"
                aria-label="Remove pull"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mt-6 flex justify-end">
        <Button variant="secondary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  )
}
