/* The mark: a vault dial read as a camera aperture. Four blades, a hairline
   ring, and a lit core. One stroke weight throughout, so it holds at 20px in
   the sidebar and at 96px on a splash without a second drawing. */
export function Mark({ className = 'h-6 w-6' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9.25" />
      <path d="M12 2.75V8M21.25 12H16M12 21.25V16M2.75 12H8" />
      <path d="M14.5 9.5 18 6M14.5 14.5 18 18M9.5 14.5 6 18M9.5 9.5 6 6" opacity="0.45" />
      <circle cx="12" cy="12" r="3.1" />
    </svg>
  )
}

/* The drawn icon set. Everything the app points at is a path in this one
   stroke weight, so no glyph or emoji ever stands in for an icon. */
export const paths = {
  overview: 'M3.5 12 12 4.5l8.5 7.5M6 10.5V20h12v-9.5M10 20v-5h4v5',
  search: 'M20.5 20.5 16 16m2-4.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z',
  binders: 'M5 3.5h12a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5Zm3.5 0v17M3.5 8h2m-2 4h2m-2 4h2',
  rip: 'M12 3.5 14.2 9l5.8.5-4.4 3.9 1.3 5.6L12 16.1 7.1 19l1.3-5.6L4 9.5 9.8 9 12 3.5Z',
  watchlist: 'M12 20.5S3.5 15.2 3.5 9.6a4.6 4.6 0 0 1 8.5-2.5 4.6 4.6 0 0 1 8.5 2.5c0 5.6-8.5 10.9-8.5 10.9Z',
  arrowOut: 'M7 17 17 7M9 7h8v8',
  plus: 'M12 5v14M5 12h14',
  empty: 'M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7Zm8 4.5v7m0-7 8-4.5M12 13 4 8.5',
}

export function Icon({ d, className = 'h-5 w-5 shrink-0' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  )
}
