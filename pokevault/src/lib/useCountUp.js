import { useEffect, useRef, useState } from 'react'

export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * Counts from 0 up to `target` on mount so a figure lands rather than just
 * appears. Skips straight to the value when the user asked for reduced motion,
 * and cancels cleanly if the target changes mid-flight.
 */
export function useCountUp(target, duration = 900) {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0))
  const frame = useRef(0)

  useEffect(() => {
    if (prefersReducedMotion()) {
      setValue(target)
      return
    }

    let start = 0
    let settled = false

    const tick = (now) => {
      // Once the settle below has landed the true figure, later frames must not
      // walk it back. Animation frames are throttled in a background tab, so a
      // stale frame can arrive long after the count was supposed to be over and
      // drag a finished number back down mid-read.
      if (settled) return
      if (!start) start = now
      const progress = Math.min((now - start) / duration, 1)
      // Ease-out cubic: fast commitment, soft landing.
      const eased = 1 - Math.pow(1 - progress, 3)
      setValue(target * eased)
      if (progress < 1) frame.current = requestAnimationFrame(tick)
    }

    frame.current = requestAnimationFrame(tick)
    // Guarantee the true figure lands even if frames never run (background tab,
    // throttled rAF). The number is data, so it must never be left mid-count.
    const settle = setTimeout(() => {
      settled = true
      cancelAnimationFrame(frame.current)
      setValue(target)
    }, duration + 400)

    return () => {
      cancelAnimationFrame(frame.current)
      clearTimeout(settle)
    }
  }, [target, duration])

  return value
}
