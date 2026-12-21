import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cx } from '../../utils/cx'

export type ToastProps = {
  /** What just happened: "Added $420 to Mortgage and Property Tax." */
  message: ReactNode
  /** Optional quieter second line: "Mortgage slice is funded." */
  detail?: ReactNode
  /** The one action, usually Undo. */
  action?: { label: string; onClick: () => void }
  /** How long it stays, in ms. 6000 by default. Pauses while hovered or focused (WCAG 2.2.1). */
  duration?: number
  /** Called when the time runs out. */
  onTimeout?: () => void
  className?: string
}

/**
 * A short confirmation at the bottom of the screen, above the bottom bar,
 * with an optional Undo. A polite live region announces it. A thin bar
 * drains to show the time left; it pauses on hover and focus.
 */
export function Toast({ message, detail, action, duration = 6000, onTimeout, className }: ToastProps) {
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

  return (
    // Hover and focus only pause the timer (WCAG 2.2.1); the Undo button is the interaction.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/prefer-tag-over-role
    <div role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={cx(
        'overflow-hidden rounded-lg border border-input bg-muted shadow-2xl animate-rise motion-reduce:animate-fade-in',
        className,
      )}
    >
      <div className={cx('flex items-center gap-3 py-2 pl-4', action ? 'pr-2' : 'pr-4')}>
        <p className="m-0 min-w-0 flex-1 py-2 text-small">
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
      <div aria-hidden="true" className="h-0.5 bg-secondary">
        <div
          className="h-full origin-left animate-drain bg-info motion-reduce:hidden"
          style={{ animationDuration: `${duration}ms`, animationPlayState: paused ? 'paused' : 'running' }}
        />
      </div>
    </div>
  )
}
