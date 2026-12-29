import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Icon, type IconName } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type ToastProps = {
  /** What just happened: "Added $420 to Mortgage and Property Tax." */
  message: ReactNode
  /** Optional quieter second line: "Mortgage slice is funded." */
  detail?: ReactNode
  /** A grey icon before the words, to match a message on the page: "offline". */
  icon?: IconName
  /** The one action, usually Undo. Without one the edge is fainter, there's no timer bar, and a swipe left or right clears it. */
  action?: { label: string; onClick: () => void }
  /** How long it stays, in ms. 6000 by default. Pauses while hovered or focused (WCAG 2.2.1). */
  duration?: number
  /** Called when the time runs out, or when it's swiped away. */
  onTimeout?: () => void
  className?: string
}

/** How far a swipe must go, as a share of the toast's width, to clear it. */
const SWIPE_SHARE = 1 / 3
/** A flick this fast (px per ms) clears it even when short. */
const FLICK_SPEED = 0.5
const SLIDE_MS = 120

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A short confirmation at the bottom of the screen, above the bottom bar,
 * with an optional Undo. A polite live region announces it. With an action, a
 * thin bar drains to show the time left; hover and focus pause it. With
 * nothing to tap, it has a fainter edge and no bar, and a swipe clears it
 * early (signed off 2026-12-28).
 */
export function Toast({ message, detail, icon, action, duration = 6000, onTimeout, className }: ToastProps) {
  const [paused, setPaused] = useState(false)
  const left = useRef(duration)
  const started = useRef(0)

  useEffect(() => {
    if (paused) return
    started.current = Date.now()
    const id = setTimeout(() => onTimeout?.(), left.current)
    return () => {
      clearTimeout(id)
      left.current -= Date.now() - started.current
    }
  }, [paused, onTimeout])

  // Swiping, for touch only: a toast with an action stays put, so a swipe can't lose the Undo.
  const swipe = useRef<{ id: number; x: number; t: number } | null>(null)
  const [offset, setOffset] = useState(0)
  const [sliding, setSliding] = useState(false)

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (action || e.pointerType === 'mouse' || !e.isPrimary) return
    swipe.current = { id: e.pointerId, x: e.clientX, t: e.timeStamp }
    e.currentTarget.setPointerCapture(e.pointerId)
    setSliding(false)
    setPaused(true)
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (swipe.current?.id === e.pointerId) setOffset(e.clientX - swipe.current.x)
  }
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const s = swipe.current
    if (s?.id !== e.pointerId) return
    swipe.current = null
    const dx = e.clientX - s.x
    const width = e.currentTarget.offsetWidth
    const speed = Math.abs(dx) / Math.max(e.timeStamp - s.t, 1)
    const away = e.type === 'pointerup' && (Math.abs(dx) > width * SWIPE_SHARE || (Math.abs(dx) > 24 && speed > FLICK_SPEED))
    if (away && reducedMotion()) {
      onTimeout?.()
      return
    }
    setSliding(true)
    setOffset(away ? Math.sign(dx) * width * 1.2 : 0)
    if (away) window.setTimeout(() => onTimeout?.(), SLIDE_MS)
    else setPaused(false)
  }

  return (
    // Hover and focus only pause the timer (WCAG 2.2.1); the Undo button is the interaction.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/prefer-tag-over-role
    <div role="status"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      style={offset || sliding ? { transform: `translateX(${offset}px)`, transition: sliding ? `transform ${SLIDE_MS}ms ease-out` : 'none' } : undefined}
      className={cx(
        'overflow-hidden rounded-lg border bg-muted shadow-2xl animate-rise motion-reduce:animate-fade-in',
        action ? 'border-input' : 'touch-pan-y border-border',
        className,
      )}
    >
      <div className={cx('flex items-center gap-3 py-2 pl-4', action ? 'pr-2' : 'pr-4')}>
        {icon ? <Icon name={icon} size={20} className="shrink-0 text-info" /> : null}
        <p className="m-0 min-w-0 flex-1 py-2 text-body">
          {message}
          {detail ? <span className="block text-muted-foreground">{detail}</span> : null}
        </p>
        {action ? (
          <button
            type="button"
            onClick={action.onClick}
            className="h-11 shrink-0 press-sm rounded-full border border-input px-4 text-body font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {action.label}
          </button>
        ) : null}
      </div>
      {action ? (
        <div aria-hidden="true" className="h-0.5 bg-secondary">
          <div
            className="h-full origin-left animate-drain bg-info motion-reduce:hidden"
            style={{ animationDuration: `${duration}ms`, animationPlayState: paused ? 'paused' : 'running' }}
          />
        </div>
      ) : null}
    </div>
  )
}
