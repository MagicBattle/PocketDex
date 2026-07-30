import { Link } from 'react-router-dom'
import { Button } from '../components/ui'

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-4 text-center">
      <p className="text-5xl font-extrabold text-accent">404</p>
      <h1 className="mt-3 text-xl font-bold text-ink">Page not found</h1>
      <p className="mt-2 text-sm text-ink-muted">
        This page slipped out of the binder.
      </p>
      <Button as={Link} to="/" className="mt-6">
        Back home
      </Button>
    </div>
  )
}
