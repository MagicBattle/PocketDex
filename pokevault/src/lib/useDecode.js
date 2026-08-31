import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from './useCountUp'

// The scramble alphabet. Slashes and bars dominate so unresolved text reads as
// the same material as the halftone field rather than as random letters.
const NOISE = '/\\|-_=+*<>[]{}0123456789ABCDEFGHJKLMNPQRSTUVWXYZ'

function noiseChar() {
  return NOISE[Math.floor(Math.random() * NOISE.length)]
}

/**
 * Resolves `text` character by character out of noise, left to right.
 *
 * The real string is returned immediately under reduced motion, and spaces and
 * newlines never scramble, so the shape of the line is stable from frame one
 * and nothing reflows while it decodes.
 *
 * @param text     the string to land on
 * @param options  delay before starting, and ms spent per character
 */
export function useDecode(text, { delay = 0, speed = 26 } = {}) {
  const [out, setOut] = useState(() => (prefersReducedMotion() ? text : ''))
  const frame = useRef(0)

  useEffect(() => {
    if (prefersReducedMotion()) {
      setOut(text)
      return
    }

    let start = 0
    let timer = 0

    const tick = (now) => {
      if (!start) start = now
      const elapsed = now - start
      const landed = elapsed / speed

      let next = ''
      for (let i = 0; i < text.length; i++) {
        const ch = text[i]
        if (ch === ' ' || ch === '\n') {
          next += ch
        } else if (i < landed) {
          next += ch
        } else if (i < landed + 6) {
          next += noiseChar()
        }
      }
      setOut(next)

      if (landed < text.length + 6) {
        frame.current = requestAnimationFrame(tick)
      } else {
        setOut(text)
      }
    }

    timer = setTimeout(() => {
      frame.current = requestAnimationFrame(tick)
    }, delay)

    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame.current)
    }
  }, [text, delay, speed])

  return out
}
