import { money } from '../lib/format'

// Displays a single Pokémon card with art, name, set and price. `action` is an
// optional node rendered as a hover overlay (e.g. "Add to binder").
export default function CardTile({ card, action, footer }) {
  return (
    <div className="group relative overflow-hidden rounded-xl border border-border-card bg-surface transition-colors hover:border-border-input">
      <div className="relative aspect-[2.5/3.5] bg-surface-elevated">
        {card.image_url ? (
          <img
            src={card.image_url}
            alt={card.name}
            loading="lazy"
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-ink-faint">
            No image
          </div>
        )}
        {action && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
            {action}
          </div>
        )}
      </div>
      <div className="p-3">
        <p className="truncate text-sm font-semibold text-ink" title={card.name}>
          {card.name}
        </p>
        <p className="truncate text-xs text-ink-muted" title={card.set_name}>
          {card.set_name || '-'}
        </p>
        <div className="mt-2 flex items-center justify-between">
          <span className="font-mono text-sm font-semibold text-accent">
            {card.market_price ? money(card.market_price) : '-'}
          </span>
          {footer}
        </div>
      </div>
    </div>
  )
}
