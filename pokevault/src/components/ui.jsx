// Small shared UI primitives styled with the PokeVault theme tokens.

export function Button({
  as: Tag = 'button',
  variant = 'primary',
  className = '',
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-full text-sm font-semibold transition-[background-color,box-shadow,transform,color] duration-150 active:translate-y-px disabled:opacity-50 disabled:cursor-not-allowed disabled:active:translate-y-0'
  const sizes = 'px-5 py-2.5'
  const variants = {
    primary: 'bg-accent text-accent-ink shadow-accent hover:bg-accent-hover',
    secondary:
      'border border-border-input bg-surface text-ink hover:border-ink-faint hover:bg-surface-hover',
    ghost: 'text-ink-secondary hover:text-ink hover:bg-surface-hover',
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
      className={`w-full rounded-lg border border-border-input bg-surface px-4 py-2.5 text-ink placeholder:text-ink-faint outline-none focus:border-accent ${className}`}
      {...props}
    />
  )
}

export function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink-secondary">
        {label}
      </span>
      {children}
    </label>
  )
}

export function Spinner({ className = '' }) {
  return (
    <span
      className={`inline-block h-5 w-5 animate-spin rounded-full border-2 border-ink-faint border-t-accent ${className}`}
      role="status"
      aria-label="Loading"
    />
  )
}

export function Card({ className = '', ...props }) {
  return (
    <div
      className={`rounded-xl border border-border-card bg-surface shadow-card ${className}`}
      {...props}
    />
  )
}

export function EmptyState({ icon = '✦', title, children, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border-input bg-surface/50 px-6 py-16 text-center">
      <div className="mb-3 text-3xl">{icon}</div>
      <h3 className="mb-1 text-lg font-semibold text-ink">{title}</h3>
      {children && <p className="mb-5 max-w-sm text-sm text-ink-muted">{children}</p>}
      {action}
    </div>
  )
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`max-h-[90vh] w-full ${width} overflow-y-auto rounded-2xl border border-border-card bg-surface-elevated p-6 shadow-pop`}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <h2 className="mb-4 text-lg font-bold text-ink">{title}</h2>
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
