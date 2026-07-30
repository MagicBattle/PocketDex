import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { money } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import CardTile from '../components/CardTile'
import { Button, ErrorText, Spinner } from '../components/ui'

export default function SharedBinder() {
  const { shareId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [folder, setFolder] = useState(null)
  const [error, setError] = useState('')
  const [copying, setCopying] = useState(false)

  useEffect(() => {
    api
      .getSharedFolder(shareId)
      .then(setFolder)
      .catch((e) => setError(e.message))
  }, [shareId])

  async function copyToVault() {
    if (!user) {
      navigate('/login')
      return
    }
    setCopying(true)
    setError('')
    try {
      const copy = await api.copySharedFolder(shareId)
      navigate(`/binders/${copy.id}`)
    } catch (e) {
      setError(e.message)
      setCopying(false)
    }
  }

  if (!folder) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        {error ? <ErrorText>{error}</ErrorText> : <Spinner className="h-8 w-8" />}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-bg">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-sm font-bold text-accent-ink">
              PV
            </span>
            <span className="text-lg font-bold text-ink">PokeVault</span>
          </Link>
          <Button as={Link} to={user ? '/dashboard' : '/signup'} variant="secondary">
            {user ? 'My vault' : 'Sign up free'}
          </Button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-10">
        <p className="text-sm text-ink-faint">
          Shared binder by @{folder.owner_username}
        </p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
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
          <Button onClick={copyToVault} disabled={copying}>
            {copying ? 'Copying…' : user ? 'Copy to my vault' : 'Sign up to copy'}
          </Button>
        </div>

        <ErrorText>{error}</ErrorText>

        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {folder.cards.map((card) => (
            <CardTile
              key={card.id}
              card={card}
              footer={
                card.quantity > 1 ? (
                  <span className="text-xs text-ink-faint">×{card.quantity}</span>
                ) : null
              }
            />
          ))}
        </div>
      </div>
    </div>
  )
}
