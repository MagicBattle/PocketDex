// Shared primitives. Everything here speaks the terminal language: square
// corners, monospace chrome, hairline structure, one accent.

import { Icon, paths } from './Mark'

export function Button({
  as: Tag = 'button',
  variant = 'primary',
  className = '',
  ...props
}) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-sm font-mono text-[11px] font-semibold tracking-[0.14em] uppercase transition-[background-color,border-color,color,box-shadow] duration-150 disabled:cursor-not-allowed disabled:opacity-45"
  const sizes = 'px-5 py-2.5'
  const variants = {
    primary:
      'bg-accent text-accent-ink shadow-accent hover:bg-accent-hover disabled:shadow-none',
    secondary:
      'border border-border-input text-ink hover:border-accent hover:text-accent',
    ghost: 'text-ink-muted hover:text-ink hover:bg-surface-hover',
    danger:
      'border border-border-input text-negative hover:border-negative hover:bg-surface-hover',
  }
  return (
    <Tag className={`${base} ${sizes} ${variants[variant]} ${className}`} {...props} />
  )
}

export function Input({ className = '', ...props }) {
  return (
    <input
      className={`w-full rounded-sm border border-border-input bg-surface px-3.5 py-2.5 text-ink outline-none transition-colors placeholder:text-ink-muted focus:border-accent ${className}`}
      {...props}
    />
  )
}

export function Field({ label, children }) {
  return (
    <label className="block">
      <span className="label mb-2 block">{label}</span>
      {children}
    </label>
  )
}

export function Spinner({ className = '' }) {
  return (
    <span
      className={`inline-block h-5 w-5 animate-spin rounded-full border border-border-input border-t-accent ${className}`}
      role="status"
      aria-label="Loading"
    />
  )
}

export function Card({ className = '', ...props }) {
  return (
    <div
      className={`rounded-md border border-border-card bg-surface shadow-card ${className}`}
      {...props}
    />
  )
}

export function EmptyState({ icon = paths.empty, title, children, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border-input px-6 py-16 text-center">
      <Icon d={icon} className="mb-4 h-7 w-7 text-ink-faint" />
      <h3 className="mb-1.5 font-display text-lg font-bold text-ink">{title}</h3>
      {children && <p className="mb-6 max-w-sm text-sm text-ink-muted">{children}</p>}
      {action}
    </div>
  )
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4 border-b border-border pb-4">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-extrabold text-ink">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function Modal({ open, onClose, title, children, size = 'md' }) {
  if (!open) return null
  const width = size === 'lg' ? 'max-w-2xl' : 'max-w-md'
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`max-h-[90vh] w-full ${width} overflow-y-auto rounded-md border border-border-card bg-surface-elevated p-6 shadow-pop`}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <h2 className="mb-5 border-b border-border pb-3 font-display text-lg font-bold text-ink">
            {title}
          </h2>
        )}
        {children}
      </div>
    </div>
  )
}

export function ErrorText({ children }) {
  if (!children) return null
  return <p className="text-sm text-negative">{children}</p>
}
