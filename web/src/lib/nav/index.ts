// Moving between screens in ways several features share.

import { useCanGoBack, useNavigate, useRouter, useSearch } from '@tanstack/react-router'
import { useCallback, useEffect, useRef } from 'react'

/**
 * Goes back to the screen this one was opened from. Opened from a link or
 * after a refresh with nothing behind it, it goes Home instead.
 */
export function useGoBack(): () => void {
  const router = useRouter()
  const navigate = useNavigate()
  const canGoBack = useCanGoBack()
  return () => {
    if (canGoBack) router.history.back()
    else void navigate({ to: '/' })
  }
}

export type FlowSteps = {
  /** The step to show. */
  step: number
  next: () => void
  back: () => void
  /** Leaves the flow, back to the screen it was opened from. */
  close: () => void
  /** Leaves the flow for Home, taking its steps out of the phone's history. */
  finish: () => void
  /** Like close, then goes on with `go` (which should replace): for when the opener's address changed. */
  closeTo: (go: () => void) => void
}

/**
 * Steps of a flow that live in the URL (?step=2), so the phone's back and
 * forward gestures move between them instead of leaving the flow. Every step
 * after the first is one history entry, and going back pops it.
 *
 * `reachable` is the furthest step the draft allows: after a reload the draft
 * is gone, so a later step falls back to it. While `locked` (money is saving)
 * a back gesture returns to the last step.
 */
export function useFlowSteps({ first, last, reachable, locked }: { first: number; last: number; reachable: number; locked: boolean }): FlowSteps {
  const router = useRouter()
  const navigate = useNavigate()
  const { step: inUrl } = useSearch({ strict: false })
  const at = typeof inUrl === 'number' ? Math.max(inUrl, first) : first
  const step = locked ? last : Math.min(at, reachable)
  const leaving = useRef(false)
  // The step a correction is already on its way from, so it's only sent once.
  const correcting = useRef<number | null>(null)

  const goTo = useCallback(
    (n: number, replace = false) => void navigate({ to: '.', search: (prev) => ({ ...prev, step: n === first ? undefined : n }), replace }),
    [navigate, first],
  )

  useEffect(() => {
    if (at === step) correcting.current = null
    if (at === step || leaving.current || correcting.current === at) return
    correcting.current = at
    if (step > at || router.history.location.state.__TSR_index >= at - step) router.history.go(step - at)
    else goTo(step, true)
  }, [at, step, router, goTo])

  /** Entries this flow added to the history after its first step. */
  const extra = at - first
  const cameFromSomewhere = () => router.history.location.state.__TSR_index > extra
  return {
    step,
    next: () => goTo(step + 1),
    back: () => router.history.back(),
    close: () => {
      leaving.current = true
      if (cameFromSomewhere()) router.history.go(-(extra + 1))
      else void navigate({ to: '/', replace: true })
    },
    finish: () => {
      leaving.current = true
      const home = () => void navigate({ to: '/', replace: true })
      if (extra === 0 || !cameFromSomewhere()) return home()
      const stop = router.history.subscribe(() => {
        stop()
        home()
      })
      router.history.go(-extra)
    },
    closeTo: (go) => {
      leaving.current = true
      if (!cameFromSomewhere()) return go()
      const stop = router.history.subscribe(() => {
        stop()
        go()
      })
      router.history.go(-(extra + 1))
    },
  }
}

/** ?step= as a whole number from 2 to `last`; anything else is the first step. */
export const stepParam = (step: unknown, last: number): { step?: number } => (Number.isInteger(step) && (step as number) > 1 && (step as number) <= last ? { step: step as number } : {})
