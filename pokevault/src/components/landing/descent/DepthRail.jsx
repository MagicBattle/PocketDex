import { useEffect, useRef } from 'react'
import { BANDS, bandAt, depthAt, valueAt } from './dive'
import { prefersReducedMotion } from '../../../lib/useCountUp'

/* ===========================================================================
   The instrument.

   Pinned to the left edge for the whole dive: how deep you are, what band you
   are in, and what the water around you is worth. It is the page's readout,
   not decoration, so it is mono, it is aligned, and it never rounds a number
   into something friendlier than the truth.

   Depth and value are written straight onto their text nodes from the same
   scroll value the canvas reads. Routing them through React state would put a
   re-render of the whole page on every frame of a scroll, and the numbers are
   the one thing here that has to stay smooth.
   =========================================================================== */

export default function DepthRail({ readProgress, reduced = false }) {
  const depthRef = useRef(null)
  const valueRef = useRef(null)
  const bandRef = useRef(null)
  const fillRef = useRef(null)

  useEffect(() => {
    // Reduced motion gets the instrument at its final reading, which is the
    // honest resting state of a dive that has already happened.
    if (reduced || prefersReducedMotion()) {
      const last = BANDS[BANDS.length - 1]
      if (depthRef.current) depthRef.current.textContent = depthAt(1).toFixed(0).padStart(3, '0')
      if (valueRef.current) valueRef.current.textContent = money(last.value)
      if (bandRef.current) bandRef.current.textContent = last.name
      if (fillRef.current) fillRef.current.style.transform = 'scaleY(1)'
      return
    }

    let raf = 0
    let lastBand = ''
    let lastDepth = -1

    const tick = () => {
      const p = readProgress()
      const metres = Math.round(depthAt(p))

      if (metres !== lastDepth) {
        lastDepth = metres
        if (depthRef.current) depthRef.current.textContent = String(metres).padStart(3, '0')
        if (valueRef.current) valueRef.current.textContent = money(valueAt(p))
        if (fillRef.current) fillRef.current.style.transform = `scaleY(${p.toFixed(4)})`
      }

      const band = bandAt(p).name
      if (band !== lastBand) {
        lastBand = band
        if (bandRef.current) bandRef.current.textContent = band
      }

      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [readProgress, reduced])

  return (
    <aside className="dv-rail" aria-hidden="true">
      <div className="dv-rail-track">
        <span ref={fillRef} className="dv-rail-fill" />
      </div>

      <div className="dv-rail-readout">
        <p className="label">Depth</p>
        <p className="dv-rail-depth">
          <span ref={depthRef}>000</span>
          <span className="dv-rail-unit">m</span>
        </p>

        <p className="label dv-rail-band" ref={bandRef}>
          Surface
        </p>

        <p className="label dv-rail-cap">Est. value at this depth</p>
        <p className="dv-rail-value" ref={valueRef}>
          $0
        </p>
      </div>
    </aside>
  )
}

function money(n) {
  return `$${Math.round(n).toLocaleString('en-US')}`
}
