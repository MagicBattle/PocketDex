import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import AbyssPoster from './AbyssPoster'
import { CARDS, clamp01 } from './dive'
import { prefersReducedMotion } from '../../../lib/useCountUp'

gsap.registerPlugin(ScrollTrigger)

/* ===========================================================================
   The canvas that carries the dive.

   Fixed behind everything, full viewport, and it never touches the copy. All
   five states are real and all five are reachable:

     reduced   prefers-reduced-motion, and the canvas is never mounted at all
     boot      the scene module is loading and the poster is up
     live      the dive
     poster    no WebGL on this machine
     lost      the context went away mid scroll, so the poster takes over

   Scroll is scrubbed once by GSAP into a single number. The render loop reads
   that number and eases toward it; nothing else about the page's scroll ever
   reaches three.
   =========================================================================== */

/* One instance per card, and there are 64 cards. A phone takes a prefix of
   each band, so it draws fewer cards but still never repeats one. */
const MOBILE_BUDGET = 40
const DESKTOP_BUDGET = 64

/* Band three names its cards as they drift past. Three labels at a time, no
   more, and never on a phone where they would sit on top of the copy. */
const MAX_LABELS = 3
const LABEL_HZ = 8

export default function DescentCanvas({ journeyRef, progressRef, onModeChange }) {
  const canvasRef = useRef(null)
  const labelHostRef = useRef(null)
  const [mode, setMode] = useState(() => (prefersReducedMotion() ? 'reduced' : 'boot'))

  useEffect(() => {
    onModeChange?.(mode)
  }, [mode, onModeChange])

  useEffect(() => {
    if (prefersReducedMotion()) return

    const canvas = canvasRef.current
    const journey = journeyRef.current
    if (!canvas || !journey) return

    const isMobile = window.innerWidth < 768
    let handle = null
    let cancelled = false
    let onScreen = true
    let scrollTween = null
    let resizeObserver = null
    let intersectionObserver = null
    let labelTimer = 0

    const scrub = { value: 0 }
    const readProgress = () => clamp01(scrub.value)

    const sync = () => {
      if (!handle) return
      if (onScreen && document.visibilityState === 'visible') handle.start()
      else handle.stop()
    }
    const onVisibility = () => sync()

    function onContextLost(event) {
      // Keep the browser from trying to restore into a scene whose buffers are
      // gone. The poster takes over and the page keeps scrolling.
      event.preventDefault()
      handle?.stop()
      if (!cancelled) setMode('lost')
    }
    canvas.addEventListener('webglcontextlost', onContextLost, false)

    import('./scene')
      .then(({ createDescent }) => {
        if (cancelled) return

        handle = createDescent(canvas, {
          budget: isMobile ? MOBILE_BUDGET : DESKTOP_BUDGET,
          readProgress,
          onReady: () => setMode((m) => (m === 'lost' ? m : 'live')),
        })

        if (!handle) {
          setMode('poster')
          return
        }

        handle.setViewport(window.innerWidth, window.innerHeight)

        // One scrub for the whole page. GSAP owns the mapping from scroll
        // position to dive progress; the loop owns the easing.
        scrollTween = gsap.to(scrub, {
          value: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: journey,
            start: 'top top',
            end: 'bottom bottom',
            scrub: true,
            invalidateOnRefresh: true,
          },
        })

        if (progressRef) progressRef.current = readProgress

        resizeObserver = new ResizeObserver(() => {
          handle?.setViewport(window.innerWidth, window.innerHeight)
          if (document.visibilityState !== 'visible') handle?.renderStill(readProgress())
        })
        resizeObserver.observe(document.documentElement)

        intersectionObserver = new IntersectionObserver((entries) => {
          onScreen = entries.some((e) => e.isIntersecting)
          sync()
        })
        intersectionObserver.observe(journey)

        document.addEventListener('visibilitychange', onVisibility)
        sync()

        // The drifting price labels. Positions come from the scene, but the
        // DOM is only touched a few times a second: sixty writes a second to
        // three absolutely positioned nodes is layout work for nothing.
        if (!isMobile && labelHostRef.current) {
          const host = labelHostRef.current
          const nodes = Array.from({ length: MAX_LABELS }, () => {
            const el = document.createElement('p')
            el.className = 'dv-price'
            el.setAttribute('aria-hidden', 'true')
            host.appendChild(el)
            return el
          })
          const point = { x: 0, y: 0 }
          const holoIndexes = handle.population
            .map((item, i) => ({ item, i }))
            .filter(({ item }) => item.band === 'holo')
            .map(({ i }) => i)

          labelTimer = setInterval(() => {
            if (!handle || document.visibilityState !== 'visible') return
            let used = 0
            for (const index of holoIndexes) {
              if (used >= MAX_LABELS) break
              if (!handle.project(index, point)) continue
              const card = CARDS[handle.population[index].card]
              const el = nodes[used]
              el.textContent = `${card.name} · ${card.rarity}`
              el.style.transform = `translate3d(${Math.round(point.x + 26)}px, ${Math.round(point.y)}px, 0)`
              el.dataset.on = 'true'
              used++
            }
            for (let k = used; k < nodes.length; k++) nodes[k].dataset.on = 'false'
          }, 1000 / LABEL_HZ)
        }
      })
      .catch(() => {
        if (!cancelled) setMode('poster')
      })

    return () => {
      cancelled = true
      clearInterval(labelTimer)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      resizeObserver?.disconnect()
      intersectionObserver?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      scrollTween?.scrollTrigger?.kill()
      scrollTween?.kill()
      handle?.dispose()
      handle = null
      if (labelHostRef.current) labelHostRef.current.replaceChildren()
    }
  }, [journeyRef, progressRef])

  const showPoster = mode !== 'live'

  return (
    <div className="dv-stage" aria-hidden="true">
      {showPoster && <AbyssPoster className="dv-poster" />}
      {mode !== 'reduced' && (
        <canvas ref={canvasRef} className="dv-canvas" data-visible={mode === 'live' ? 'true' : 'false'} />
      )}
      <div ref={labelHostRef} className="dv-prices" />
    </div>
  )
}
