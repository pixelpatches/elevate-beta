import type { ReactNode } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type PaceCardProps = {
  /** Your pace, formatted dollars per day: "$131". */
  actual: string
  /** The pace that keeps you on track: "$124". */
  needed: string
  /** What the first number is about: "Your pace on this" on Target details. */
  actualLabel?: string
  /** What the second number is about: "Pace needed this week", "Pace to finish on time". */
  neededLabel?: string
  /** Words in place of the first number when there isn't one yet: "Log a deposit to see your pace". */
  actualWords?: string
  /** Words in place of the second number when nothing is needed: "Covered". */
  neededWords?: string
  /** One short line under both numbers, below a divider: "January is fully funded." Put a pace in it in `text-needed`. */
  note?: ReactNode
  /** A MarkBar under the numbers, to see how close they are (Insights). Home's gauge is its one big visual, so not there. */
  bar?: ReactNode
  /** Makes the whole card open something: it gets an outline and a chevron. */
  onOpen?: () => void
  /** Where onOpen goes, for screen readers: "Open Insights". */
  openLabel?: string
  className?: string
}

/**
 * Two pace numbers side by side: your actual pace first (progress
 * color), the pace to stay on track second (needed color). Signed off: "Your
 * pace" always comes first.
 */
export function PaceCard({
  actual,
  needed,
  actualLabel = 'Your actual pace',
  neededLabel = 'Pace to stay on track',
  actualWords,
  neededWords,
  note,
  bar,
  onOpen,
  openLabel,
  className,
}: PaceCardProps) {
  const body = (
    <>
      <span className={cx('flex gap-4', actualWords || neededWords ? 'items-start' : 'items-end')}>
        <PaceStat label={actualLabel} value={actual} words={actualWords} tone="text-progress" />
        <span aria-hidden="true" className="h-10 w-px self-center bg-border" />
        <PaceStat label={neededLabel} value={needed} words={neededWords} tone="text-needed" />
      </span>
      {bar}
      {note ? <span className={cx('text-meta text-muted-foreground', !bar && 'border-t border-border pt-3')}>{note}</span> : null}
    </>
  )
  if (!onOpen) {
    return (
      <section aria-label="Pace" className={cx('flex flex-col gap-3 rounded-lg bg-card p-4', className)}>
        {body}
      </section>
    )
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cx(
        'flex w-full items-center gap-3 rounded-lg border border-input bg-card py-4 pr-3 pl-4 text-left press-sm',
        'hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        className,
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-3">{body}</span>
      {openLabel ? <span className="sr-only">{openLabel}</span> : null}
      <span aria-hidden="true" className="shrink-0 text-foreground">
        <Icon name="chevron" size={18} />
      </span>
    </button>
  )
}

function PaceStat({ label, value, words, tone }: { label: string; value: string; words?: string; tone: string }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="text-meta text-muted-foreground">{label}</span>
      {words ? (
        <span className="text-body leading-5 font-medium text-balance text-foreground">{words}</span>
      ) : (
        <span className={cx('font-display text-title-sm font-semibold', tone)}>
          {value}
          <span className="font-sans text-meta font-normal text-muted-foreground">/day</span>
        </span>
      )}
    </span>
  )
}
