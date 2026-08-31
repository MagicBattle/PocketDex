import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { Mark } from '../components/Mark'
import DescentCanvas from '../components/landing/descent/DescentCanvas'
import DepthRail from '../components/landing/descent/DepthRail'
import { BANDS } from '../components/landing/descent/dive'
import { prefersReducedMotion, useCountUp } from '../lib/useCountUp'

/* ===========================================================================
   The descent.

   One continuous dive from the surface of dark water to the vault floor, where
   depth, rarity and price rise together. The camera only ever moves down; the
   copy floats past it in five bands, and the instrument on the left reads the
   whole way. The floor is the end of the page: the last thing on it is the
   number the dive was counting toward.

   Everything readable on this page is DOM. The canvas behind it is aria-hidden
   and carries no words at all.
   =========================================================================== */

function Nav() {
  return (
    <header className="dv-bar">
      <nav className="flex h-14 w-full max-w-2xl items-center justify-between gap-4 rounded-full border border-border-input bg-bg/60 pr-1.5 pl-5 backdrop-blur-xl">
        <Link to="/" className="group flex items-center gap-2.5 rounded-full">
          <Mark className="h-5 w-5 text-accent transition-transform duration-700 group-hover:rotate-180" />
          <span className="font-mono text-[13px] font-semibold tracking-[0.14em] text-ink uppercase">
            PokeVault
          </span>
        </Link>
        <div className="flex items-center gap-1">
          <Link
            to="/dashboard"
            className="rounded-full px-4 py-2.5 font-mono text-[11px] font-medium tracking-[0.14em] text-ink-muted uppercase transition-colors hover:text-ink"
          >
            Log in
          </Link>
          <Link
            to="/dashboard"
            className="rounded-full bg-accent px-4 py-2.5 font-mono text-[11px] font-semibold tracking-[0.14em] text-accent-ink uppercase transition-colors hover:bg-accent-hover"
          >
            Start
          </Link>
        </div>
      </nav>
    </header>
  )
}

/* The instrument's closing figure, and the only number on the page that counts
   rather than tracks. The rail's running value is a function of depth, so it is
   written from scroll; this one has arrived and is allowed to land. */
function FloorTotal() {
  const value = useCountUp(BANDS[BANDS.length - 1].value, 1400)
  return <p className="dv-total">${Math.round(value).toLocaleString('en-US')}</p>
}

export default function Landing() {
  const journeyRef = useRef(null)
  const progressRef = useRef(null)
  const reduced = prefersReducedMotion()

  // The rail reads the same scrubbed value the canvas does. Until the scene has
  // mounted there is nothing to read, so it holds at the surface.
  const readProgress = () => (progressRef.current ? progressRef.current() : 0)

  return (
    <div className="film min-h-screen overflow-x-hidden bg-bg">
      <DescentCanvas journeyRef={journeyRef} progressRef={progressRef} />
      <Nav />

      <div ref={journeyRef} className="dv-dive">
        <DepthRail readProgress={readProgress} reduced={reduced} />

        {/* Band 1. Surface. */}
        <section className="dv-band dv-band-left" aria-labelledby="dv-surface">
          <div className="dv-copy">
            <h1 id="dv-surface" className="dv-display">
              You don't know what it's worth.
            </h1>
            <p className="dv-lede">
              PokeVault prices every card in your collection, live, and keeps the
              number in one place.
            </p>
            <div className="dv-actions">
              <Link to="/dashboard" className="dv-cta">
                Start your vault
              </Link>
              <Link to="/dashboard" className="dv-cta-ghost">
                Log in
              </Link>
            </div>
          </div>
        </section>

        {/* Band 2. The shallows. */}
        <section className="dv-band dv-band-right" aria-labelledby="dv-shallows">
          <div className="dv-copy">
            <h2 id="dv-shallows" className="dv-h2">
              Every set. Every price.
            </h2>
            <p className="dv-lede">
              Search by name or walk a whole set. Real art, real market prices,
              one tap to file a card where it belongs.
            </p>
          </div>
        </section>

        {/* Band 3. The holo band. */}
        <section className="dv-band dv-band-left" aria-labelledby="dv-holo">
          <div className="dv-copy">
            <h2 id="dv-holo" className="dv-h2">
              Name your price. Watch it land.
            </h2>
            <p className="dv-lede">
              Live market prices on every card you own, and a watchlist that
              tells you how far the market still has to fall.
            </p>
          </div>
        </section>

        {/* Band 4. The abyss. */}
        <section className="dv-band dv-band-center" aria-labelledby="dv-abyss">
          <div className="dv-copy">
            <h2 id="dv-abyss" className="dv-h2">
              Rip it. Log it. See the damage.
            </h2>
            <p className="dv-lede">
              Every pack you open, against everything you actually pulled.
              PokeVault does the subtraction you have been avoiding.
            </p>
          </div>
        </section>

        {/* Band 5. The vault floor, and the end of the page. */}
        <section className="dv-band dv-band-floor dv-band-center" aria-labelledby="dv-floor">
          <div className="dv-copy">
            <p className="label">Vault floor, 260m</p>
            <FloorTotal />
            <h2 id="dv-floor" className="dv-h2 dv-floor-head">
              Binders you can share.
            </h2>
            <p className="dv-lede">
              Group cards however you think about them, then send a link a friend
              can copy straight into their own vault.
            </p>
            <div className="dv-actions">
              <Link to="/dashboard" className="dv-cta">
                Start your vault
              </Link>
              <Link to="/dashboard" className="dv-cta-ghost">
                Log in
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* The dive ends on the floor. All that follows is the hairline footer,
          on opaque ground so the fixed canvas is covered rather than left
          glowing behind it. */}
      <div className="dv-ground">
        <footer className="border-t border-border-input">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-10">
            <div className="flex items-center gap-2.5">
              <Mark className="h-5 w-5 text-ink-faint" />
              <span className="label">PokeVault, a portfolio project</span>
            </div>
            <span className="label">Card data and prices via PokeWallet</span>
          </div>
        </footer>
      </div>
    </div>
  )
}
