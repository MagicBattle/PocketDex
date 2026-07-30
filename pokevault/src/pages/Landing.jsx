import { Link } from 'react-router-dom'
import { Button } from '../components/ui'

// Real PokéTCG card art (public CDN). Each hero column gets its own distinct set
// so no two columns show the same cards.
const HERO_COLUMNS = [
  [
    'https://images.pokemontcg.io/base1/4.png',
    'https://images.pokemontcg.io/base1/2.png',
    'https://images.pokemontcg.io/sm115/68.png',
    'https://images.pokemontcg.io/xy5/8.png',
    'https://images.pokemontcg.io/sv2/245.png',
    'https://images.pokemontcg.io/base1/16.png',
  ],
  [
    'https://images.pokemontcg.io/sv3pt5/199.png',
    'https://images.pokemontcg.io/base1/15.png',
    'https://images.pokemontcg.io/base1/58.png',
    'https://images.pokemontcg.io/swsh45/18.png',
    'https://images.pokemontcg.io/xy2/12.png',
    'https://images.pokemontcg.io/gym2/2.png',
  ],
  [
    'https://images.pokemontcg.io/base4/4.png',
    'https://images.pokemontcg.io/base1/10.png',
    'https://images.pokemontcg.io/xy1/1.png',
    'https://images.pokemontcg.io/swsh4/25.png',
    'https://images.pokemontcg.io/sv3pt5/151.png',
    'https://images.pokemontcg.io/swsh12pt5/160.png',
  ],
]

const FEATURES = [
  {
    title: 'Binders that share',
    body: 'Organize your collection into folders with live totals, then share a link so friends can copy an entire binder into their own vault. No other tracker does this.',
    featured: true,
  },
  {
    title: 'Live card search',
    body: 'Search every set with real art and current market prices, pulled straight from the PokéTCG API.',
  },
  {
    title: 'Rip or Skip ROI',
    body: 'Log pack openings and get an honest reality check: what you spent ripping vs. what you actually pulled.',
  },
  {
    title: 'Watchlist alerts',
    body: 'Track cards you want with a target price and see exactly how far the market is from your number.',
  },
]

function FlowColumn({ cards, direction, offset }) {
  const doubled = [...cards, ...cards]
  return (
    <div className="relative h-full w-40 shrink-0 overflow-hidden">
      <div
        className={`flex flex-col gap-4 ${direction}`}
        style={{ animationDelay: `${offset}s` }}
      >
        {doubled.map((src, i) => (
          <img
            key={i}
            src={src}
            alt=""
            aria-hidden="true"
            className="w-40 rounded-lg border border-border-card shadow-lg"
          />
        ))}
      </div>
    </div>
  )
}

export default function Landing() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-bg">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-6 py-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-sm font-bold text-accent-ink">
            PV
          </span>
          <span className="font-display text-lg font-bold text-ink">PokeVault</span>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/login" className="text-sm font-medium text-ink-secondary hover:text-ink">
            Log in
          </Link>
          <Button as={Link} to="/signup">
            Sign up free
          </Button>
        </div>
      </header>

      <section className="relative mx-auto grid max-w-6xl items-center gap-8 px-6 py-16 md:grid-cols-2 md:py-24">
        <div className="min-w-0 animate-rise">
          <span className="inline-flex items-center gap-2 rounded-full border border-border-callout bg-callout px-3 py-1 text-xs font-medium text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            Your collection, quantified
          </span>
          <h1 className="mt-6 text-[2.75rem] font-bold leading-[0.95] text-ink sm:text-5xl md:text-6xl lg:text-7xl">
            Track your cards like a{' '}
            <span className="text-accent">portfolio</span>.
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ink-secondary">
            Search live prices, organize binders, log pack openings, and see what
            your collection is really worth, all in one premium dashboard.
          </p>
          <div className="mt-8 flex items-center gap-3">
            <Button as={Link} to="/signup" className="px-7 py-3 text-base">
              Start your vault
            </Button>
            <Button as={Link} to="/login" variant="secondary" className="px-7 py-3 text-base">
              Log in
            </Button>
          </div>
        </div>

        {/* Flowing card hero */}
        <div className="relative hidden h-[460px] justify-center gap-4 overflow-hidden md:flex">
          {/* Accent glow behind the cards */}
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/10 blur-3xl" />
          <FlowColumn cards={HERO_COLUMNS[0]} direction="flow-up" offset={0} />
          <FlowColumn cards={HERO_COLUMNS[1]} direction="flow-down" offset={-8} />
          <FlowColumn cards={HERO_COLUMNS[2]} direction="flow-up" offset={-16} />
          {/* Fade edges into the background */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-bg to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-bg to-transparent" />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <h2 className="mb-8 text-2xl font-bold text-ink">
          Everything a collector needs
        </h2>
        {/* Bento: the social share feature (the app's differentiator) leads at
            double width; the rest fill in around it. */}
        <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <div
              key={f.title}
              className={`rounded-xl border bg-surface p-6 transition-colors ${
                f.featured
                  ? 'border-border-callout bg-surface-active/40 sm:col-span-2'
                  : 'border-border-card hover:border-border-input'
              } ${i === FEATURES.length - 1 ? 'lg:col-span-1' : ''}`}
            >
              {f.featured && (
                <span className="mb-3 inline-block rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-ink">
                  The social one
                </span>
              )}
              <h3
                className={`mb-2 font-semibold text-ink ${
                  f.featured ? 'text-xl' : ''
                }`}
              >
                {f.title}
              </h3>
              <p className="text-sm leading-relaxed text-ink-muted">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-6 py-8 text-sm text-ink-faint">
          PokeVault: a portfolio project. Card data & prices via the PokéTCG API.
        </div>
      </footer>
    </div>
  )
}
