import { useLayoutEffect, useRef } from 'react'
import { cx } from '../../utils/cx'

export type BarChartProps = {
  /** What the bars show, for screen readers: "Deposits per day, by week". */
  label: string
  /** Oldest first. `amount` only sets the height; `value` is what people read. */
  bars: Array<{ id: string; label: string; amount: number; value: string }>
  /** A line across the bars to compare with: "$37 needed". Same unit as `amount`. */
  line?: { amount: number; label: string }
  className?: string
}

const FITS = 6 // more bars than this scroll sideways, newest in view

/** A few bars with their numbers under them, and one line to measure them by. */
export function BarChart({ label, bars, line, className }: BarChartProps) {
  const scroller = useRef<HTMLDivElement>(null)
  const scrolls = bars.length > FITS
  // A quarter of headroom, so the line's words fit over the tallest bar.
  const top = Math.max(1, line?.amount ?? 0, ...bars.map((b) => b.amount)) * 1.25
  // The line's words sit on it at the left, unless a bar there is in the way:
  // then they move up, above every bar.
  const clear = !scrolls && line !== undefined && bars.slice(0, Math.ceil(bars.length / 3)).every((b) => b.amount <= line.amount)
  const height = (amount: number) => `${Math.max(0, (amount / top) * 100)}%`

  useLayoutEffect(() => {
    if (scrolls && scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth
  }, [scrolls, bars.length])

  return (
    <figure aria-label={label} className={cx('relative m-0', className)}>
      {line ? (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-32">
          <span aria-hidden="true" style={{ bottom: height(line.amount) }} className="absolute inset-x-0 border-t-2 border-needed" />
          <span style={clear ? { bottom: height(line.amount) } : undefined} className={cx('absolute left-0 flex items-center gap-2 text-meta text-soft-foreground', clear ? 'mb-1' : 'top-0')}>
            {clear ? null : <span aria-hidden="true" className="w-5 border-t-2 border-needed" />}
            {line.label}
          </span>
        </div>
      ) : null}
      <div
        ref={scroller}
        {...(scrolls ? { tabIndex: 0, role: 'region', 'aria-label': `${label}, scrolls sideways` } : {})}
        className={cx(scrolls && 'overflow-x-auto rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring')}
      >
        <ul className="m-0 flex list-none p-0">
          {bars.map((b) => (
            <li key={b.id} className={cx('flex flex-1 flex-col', scrolls ? 'min-w-14' : 'min-w-0')}>
              <span aria-hidden="true" className="flex h-32 items-end justify-center border-b border-border">
                <span style={{ height: height(b.amount) }} className="w-6 rounded-t-2xs bg-progress" />
              </span>
              <span className="mt-2 px-0.5 text-center text-meta text-balance text-muted-foreground">
                <span className="block font-semibold text-foreground">{b.value}</span> {b.label}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </figure>
  )
}
