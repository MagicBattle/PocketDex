import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../lib/useCountUp'

/* ===========================================================================
   The halftone resolver.

   A card is sampled down to a coarse grid, each cell drawn as a slash glyph
   tinted by the pixel underneath it, and then dissolved away cell by cell to
   uncover the real art. It is the same gesture in both directions: the vault
   resolving a card out of noise, and letting it fall back into it.

   Everything here is 2D canvas and one offscreen sampler. No WebGL, no
   dependencies, and nothing that runs when the tab is hidden or when the
   visitor has asked for less motion.
   =========================================================================== */

const GLYPHS = ['/', '/', '\\', '|', '-', '/', '\\', '/']

// Per-cell dissolve order. A stable hash beats Math.random so a cell keeps its
// place in the queue across every pass and the dissolve never re-shuffles.
function cellSeed(col, row) {
  const n = Math.sin(col * 127.1 + row * 311.7) * 43758.5453
  return n - Math.floor(n)
}

/* Samples one image into a grid of {luma, r, g, b} cells. Returns null when the
   pixels cannot be read, which is the signal to fall back to plain art. */
function sampleImage(img, cols, rows) {
  const off = document.createElement('canvas')
  off.width = cols
  off.height = rows
  const octx = off.getContext('2d', { willReadFrequently: true })
  if (!octx) return null
  octx.drawImage(img, 0, 0, cols, rows)

  let pixels
  try {
    pixels = octx.getImageData(0, 0, cols, rows).data
  } catch {
    // Tainted canvas: the CDN did not allow the read. Caller shows the art.
    return null
  }

  const cells = new Array(cols * rows)
  for (let i = 0; i < cols * rows; i++) {
    const r = pixels[i * 4]
    const g = pixels[i * 4 + 1]
    const b = pixels[i * 4 + 2]
    const a = pixels[i * 4 + 3] / 255
    cells[i] = {
      r,
      g,
      b,
      luma: ((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255) * a,
      alpha: a,
    }
  }
  return cells
}

/**
 * @param sources   card image URLs to cycle through
 * @param cell      grid pitch in CSS pixels; smaller reads finer and costs more
 * @param hold      ms a fully resolved card stays before dissolving out
 * @param onCard    called with the index of the card currently resolving
 */
export default function AsciiCanvas({
  sources,
  cell = 8,
  hold = 2600,
  onCard,
  className = '',
}) {
  const canvasRef = useRef(null)
  const fallbackRef = useRef(null)
  const onCardRef = useRef(onCard)
  onCardRef.current = onCard

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !sources.length) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduced = prefersReducedMotion()
    let frame = 0
    let alive = true
    let grid = null // { cols, rows, cells, img }
    let index = 0
    let phase = 'in' // in -> hold -> out
    let phaseStart = 0
    let resolve = 0

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let cols = 0
    let rows = 0
    let pitch = cell

    function measure() {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return false
      canvas.width = Math.round(rect.width * dpr)
      canvas.height = Math.round(rect.height * dpr)
      pitch = cell
      cols = Math.max(8, Math.floor(rect.width / pitch))
      rows = Math.max(8, Math.floor(rect.height / pitch))
      return true
    }

    function loadCard(i) {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.decoding = 'async'
      img.src = sources[i]
      img.onload = () => {
        if (!alive) return
        const cells = sampleImage(img, cols, rows)
        if (!cells) {
          // No pixel access. Show the art itself rather than a broken effect.
          if (fallbackRef.current) {
            fallbackRef.current.src = sources[i]
            fallbackRef.current.hidden = false
          }
          canvas.hidden = true
          return
        }
        grid = { cells, img }
        phase = 'in'
        phaseStart = performance.now()
        onCardRef.current?.(i)
      }
      img.onerror = () => {
        if (!alive) return
        // Skip a card that will not load rather than stalling the sequence.
        index = (index + 1) % sources.length
        loadCard(index)
      }
    }

    function draw(now) {
      if (!alive) return
      frame = requestAnimationFrame(draw)
      if (!grid) return

      const elapsed = now - phaseStart

      if (reduced) {
        resolve = 1
      } else if (phase === 'in') {
        // Exponential ease-out: quick commitment, long settle.
        const t = Math.min(elapsed / 1500, 1)
        resolve = 1 - Math.pow(1 - t, 3)
        if (t >= 1) {
          phase = 'hold'
          phaseStart = now
        }
      } else if (phase === 'hold') {
        resolve = 1
        if (elapsed >= hold && sources.length > 1) {
          phase = 'out'
          phaseStart = now
        }
      } else {
        const t = Math.min(elapsed / 700, 1)
        resolve = 1 - t * t
        if (t >= 1) {
          index = (index + 1) % sources.length
          grid = null
          loadCard(index)
          return
        }
      }

      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)

      // The art underneath, brought up as the glyphs retreat.
      ctx.globalAlpha = Math.max(0, resolve * resolve)
      ctx.drawImage(grid.img, 0, 0, w, h)
      ctx.globalAlpha = 1

      // The glyph field on top. A cell leaves once the resolve front passes it.
      const cw = w / cols
      const ch = h / rows
      ctx.font = `${Math.round(ch * 0.95)}px 'Martian Mono Variable', ui-monospace, monospace`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const c = grid.cells[row * cols + col]
          if (!c || c.alpha < 0.15 || c.luma < 0.06) continue

          const seed = cellSeed(col, row)
          // Bright cells go last, so a card's highlights are the final thing to
          // dissolve and the first thing to reappear.
          const threshold = seed * 0.55 + (1 - c.luma) * 0.45
          const cellAlpha = 1 - Math.min(1, Math.max(0, (resolve - threshold) * 6))
          if (cellAlpha <= 0.02) continue

          const glyph = GLYPHS[(col * 3 + row * 7 + Math.floor(seed * 8)) % GLYPHS.length]
          // Unresolved cells read as instrument phosphor; as the art arrives
          // they take on the card's own colour and hand off cleanly.
          const mix = resolve
          const r = Math.round(60 * (1 - mix) + c.r * mix)
          const g = Math.round(240 * (1 - mix) + c.g * mix)
          const b = Math.round(220 * (1 - mix) + c.b * mix)
          ctx.fillStyle = `rgba(${r},${g},${b},${cellAlpha * (0.35 + c.luma * 0.65)})`
          ctx.fillText(glyph, col * cw + cw / 2, row * ch + ch / 2)
        }
      }
    }

    if (!measure()) return
    loadCard(index)
    frame = requestAnimationFrame(draw)

    const onResize = () => {
      if (measure()) {
        grid = null
        loadCard(index)
      }
    }
    window.addEventListener('resize', onResize)

    return () => {
      alive = false
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', onResize)
    }
  }, [sources, cell, hold])

  return (
    <div className={`relative ${className}`} aria-hidden="true">
      <canvas ref={canvasRef} className="h-full w-full" />
      <img
        ref={fallbackRef}
        alt=""
        hidden
        className="absolute inset-0 h-full w-full object-contain"
      />
    </div>
  )
}

/* ---------------------------------------------------------------------------
   The same field with nothing behind it: a slow drift of glyphs used where a
   collection has not been built yet. It is the empty vault, still powered on.
   --------------------------------------------------------------------------- */

export function AsciiField({ cell = 12, className = '' }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduced = prefersReducedMotion()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let frame = 0
    let alive = true
    let cols = 0
    let rows = 0

    function measure() {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return false
      canvas.width = Math.round(rect.width * dpr)
      canvas.height = Math.round(rect.height * dpr)
      cols = Math.max(6, Math.floor(rect.width / cell))
      rows = Math.max(6, Math.floor(rect.height / cell))
      return true
    }

    function draw(now) {
      if (!alive) return
      const w = canvas.width
      const h = canvas.height
      const cw = w / cols
      const ch = h / rows
      ctx.clearRect(0, 0, w, h)
      ctx.font = `${Math.round(ch * 0.9)}px 'Martian Mono Variable', ui-monospace, monospace`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      const t = reduced ? 0 : now / 2600

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const seed = cellSeed(col, row)
          // A slow diagonal wave decides which cells are lit at any moment.
          const wave = Math.sin(t + col * 0.35 + row * 0.22) * 0.5 + 0.5
          const a = Math.max(0, wave * 0.5 - seed * 0.32)
          if (a <= 0.02) continue
          ctx.fillStyle = `rgba(0, 245, 212, ${a})`
          ctx.fillText(seed > 0.5 ? '/' : '\\', col * cw + cw / 2, row * ch + ch / 2)
        }
      }

      if (!reduced) frame = requestAnimationFrame(draw)
    }

    if (!measure()) return
    frame = requestAnimationFrame(draw)

    const onResize = () => measure()
    window.addEventListener('resize', onResize)
    return () => {
      alive = false
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', onResize)
    }
  }, [cell])

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />
}
