import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { dateShort, money } from '../lib/format'
import { Spinner } from './ui'

const HEIGHT = 160
const PAD = { top: 12, right: 12, bottom: 24, left: 56 }
const DAY_MS = 24 * 60 * 60 * 1000

// Same rule as the backend: a gap bigger than this many days breaks the line,
// so a stretch with no saved prices shows up as a gap instead of a made up
// straight line across it.
const MAX_GAP_DAYS = 3

// Dates come back as "2026-12-15". Reading them as local noon keeps the day
// from shifting when the browser is behind UTC.
function toTime(day) {
  return new Date(`${day}T12:00:00`).getTime()
}

// Splits the points into runs with no big gaps, one SVG path per run.
function splitAtGaps(points) {
  const runs = []
  let run = []
  points.forEach((p, i) => {
    if (i > 0 && p.t - points[i - 1].t > MAX_GAP_DAYS * DAY_MS) {
      runs.push(run)
      run = []
    }
    run.push(p)
  })
  runs.push(run)
  return runs
}

// Keeps the chart as wide as the box it sits in.
function useWidth() {
  const ref = useRef(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!ref.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}

export default function PriceChart({ cardId, days = 90 }) {
  const [history, setHistory] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .priceHistory(cardId, days)
      .then(setHistory)
      .catch((e) => setError(e.message))
  }, [cardId, days])

  if (error) return <p className="text-sm text-negative">{error}</p>
  if (history === null) {
    return (
      <div className="flex justify-center py-6">
        <Spinner />
      </div>
    )
  }
  if (history.length === 0) {
    return (
      <p className="text-sm text-ink-muted">
        No saved prices yet. The daily job saves one price a day, so the chart
        fills in over time.
      </p>
    )
  }
  if (history.length === 1) {
    return (
      <p className="text-sm text-ink-muted">
        Only one day saved so far ({money(history[0].price)} on{' '}
        {dateShort(history[0].date)}). Not enough history for a chart yet.
      </p>
    )
  }
  return <LineChart history={history} days={days} />
}

function LineChart({ history, days }) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)

  const points = history.map((h) => ({ ...h, t: toTime(h.date) }))
  const prices = points.map((p) => p.price)
  let low = Math.min(...prices)
  let high = Math.max(...prices)
  if (low === high) {
    // a flat price would put the line on the edge, so give it some room
    low = low * 0.9
    high = high * 1.1
  }
  const first = points[0].t
  const last = points[points.length - 1].t

  const plotW = Math.max(width - PAD.left - PAD.right, 1)
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const x = (t) => PAD.left + ((t - first) / (last - first)) * plotW
  const y = (price) => PAD.top + (1 - (price - low) / (high - low)) * plotH

  const runs = splitAtGaps(points)
  const gridPrices = [high, (high + low) / 2, low]

  // finds the saved day closest to the mouse
  function onMove(e) {
    const box = e.currentTarget.getBoundingClientRect()
    const mouseX = e.clientX - box.left
    let closest = points[0]
    for (const p of points) {
      if (Math.abs(x(p.t) - mouseX) < Math.abs(x(closest.t) - mouseX)) closest = p
    }
    setHover(closest)
  }

  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          role="img"
          aria-label={`Price over the last ${days} days, ${points.length} saved days`}
        >
          {gridPrices.map((price, i) => (
            <g key={i}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(price)}
                y2={y(price)}
                className="stroke-border"
              />
              <text
                x={PAD.left - 8}
                y={y(price)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-ink-muted font-mono text-[10px]"
              >
                {money(price)}
              </text>
            </g>
          ))}

          <text
            x={PAD.left}
            y={HEIGHT - 6}
            className="fill-ink-muted font-mono text-[10px]"
          >
            {dateShort(points[0].date)}
          </text>
          <text
            x={width - PAD.right}
            y={HEIGHT - 6}
            textAnchor="end"
            className="fill-ink-muted font-mono text-[10px]"
          >
            {dateShort(points[points.length - 1].date)}
          </text>

          {runs.map((run, i) =>
            run.length > 1 ? (
              <path
                key={i}
                d={run.map((p, j) => `${j ? 'L' : 'M'}${x(p.t)},${y(p.price)}`).join(' ')}
                fill="none"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                className="stroke-accent"
              />
            ) : (
              // a lone day between two gaps still gets a dot so it isn't lost
              <circle
                key={i}
                cx={x(run[0].t)}
                cy={y(run[0].price)}
                r="3"
                className="fill-accent"
              />
            )
          )}

          {hover && (
            <g pointerEvents="none">
              <line
                x1={x(hover.t)}
                x2={x(hover.t)}
                y1={PAD.top}
                y2={HEIGHT - PAD.bottom}
                className="stroke-border-input"
              />
              <circle
                cx={x(hover.t)}
                cy={y(hover.price)}
                r="4"
                strokeWidth="2"
                className="fill-accent stroke-surface"
              />
            </g>
          )}
        </svg>
      )}

      {hover && (
        <div
          className="pointer-events-none absolute top-0 rounded-sm border border-border-card bg-surface-elevated px-2 py-1 font-mono text-[11px] text-ink shadow-pop"
          style={{
            // keep the label inside the box near the right edge
            left: Math.min(x(hover.t) + 8, width - 120),
          }}
        >
          <span className="text-ink-muted">{dateShort(hover.date)}</span>{' '}
          {money(hover.price)}
        </div>
      )}
    </div>
  )
}
