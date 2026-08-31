/* ===========================================================================
   The poster.

   Band four, held still: one card alone in the dark with its sheen walking
   from cyan to magenta. It stands in for the whole dive whenever the canvas
   cannot run, which is three separate cases and all of them real: reduced
   motion, no WebGL, and a context that was lost mid scroll.

   It is the abyss rather than the surface on purpose. One frame has to carry
   five bands, and the deepest one is the only image that says what is down
   there.
   =========================================================================== */

export default function AbyssPoster({ className = '' }) {
  return (
    <svg
      viewBox="0 0 720 900"
      className={className}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="ap-halo" cx="0.5" cy="0.46" r="0.42">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.3" />
          <stop offset="55%" stopColor="var(--color-holo)" stopOpacity="0.09" />
          <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
        </radialGradient>
        {/* The interference pair, as a single sheen across one card face. */}
        <linearGradient id="ap-foil" x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.62" />
          <stop offset="46%" stopColor="var(--color-ink)" stopOpacity="0.13" />
          <stop offset="100%" stopColor="var(--color-holo)" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id="ap-body" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor="var(--color-ink)" stopOpacity="0.14" />
          <stop offset="100%" stopColor="var(--color-ink)" stopOpacity="0.03" />
        </linearGradient>
      </defs>

      <rect width="720" height="900" fill="var(--color-bg)" />
      <ellipse cx="360" cy="414" rx="330" ry="320" fill="url(#ap-halo)" />

      <g transform="translate(360 414) rotate(-7)">
        <rect x="-118" y="-165" width="236" height="330" rx="11" fill="url(#ap-body)" />
        <rect x="-118" y="-165" width="236" height="330" rx="11" fill="url(#ap-foil)" />
        <rect
          x="-118"
          y="-165"
          width="236"
          height="330"
          rx="11"
          fill="none"
          stroke="var(--color-accent)"
          strokeOpacity="0.4"
        />
      </g>

      {/* Particulate, thinned to almost nothing the way it is at this depth. */}
      {[
        [140, 190], [612, 250], [96, 640], [640, 700], [250, 96],
        [470, 792], [180, 430], [560, 470], [330, 118], [400, 800],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2 : 1.3} fill="var(--color-ink)" opacity="0.16" />
      ))}
    </svg>
  )
}
