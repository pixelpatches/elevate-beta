import { useEffect, useRef, useState } from 'react'

/**
 * Keeps a flag on for at least `ms` once it turns on, so a pending state
 * never flickers (Doherty threshold: show it at once, hold it 400ms).
 */
export function useMinDuration(on: boolean, ms = 400): boolean {
  const [shown, setShown] = useState(on)
  const since = useRef<number | null>(null)

  useEffect(() => {
    if (on) {
      since.current = Date.now()
      const id = setTimeout(() => setShown(true), 0)
      return () => clearTimeout(id)
    }
    if (since.current === null) return
    const left = ms - (Date.now() - since.current)
    const id = setTimeout(() => {
      since.current = null
      setShown(false)
    }, Math.max(0, left))
    return () => clearTimeout(id)
  }, [on, ms])

  return on || shown
}

/**
 * Turns on only after `delayMs` of `on`, so fast loads never flash a
 * skeleton. Use it to decide when to show Skeletons.
 */
export function useDelayedFlag(on: boolean, delayMs = 300): boolean {
  const [late, setLate] = useState(false)
  useEffect(() => {
    if (!on) {
      const id = setTimeout(() => setLate(false), 0)
      return () => clearTimeout(id)
    }
    const id = setTimeout(() => setLate(true), delayMs)
    return () => clearTimeout(id)
  }, [on, delayMs])
  return on && late
}
