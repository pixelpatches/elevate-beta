import type { ReactNode } from 'react'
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
  className,
}: PaceCardProps) {
  return (
    <section aria-label="Pace" className={cx('flex flex-col gap-3 rounded-lg bg-card p-4', className)}>
      <div className={cx('flex gap-4', actualWords || neededWords ? 'items-start' : 'items-end')}>
        <PaceStat label={actualLabel} value={actual} words={actualWords} tone="text-progress" />
        <span aria-hidden="true" className="h-10 w-px self-center bg-border" />
        <PaceStat label={neededLabel} value={needed} words={neededWords} tone="text-needed" />
      </div>
      {note ? <p className="m-0 border-t border-border pt-3 text-meta text-muted-foreground">{note}</p> : null}
    </section>
  )
}

function PaceStat({ label, value, words, tone }: { label: string; value: string; words?: string; tone: string }) {
  return (
    <p className="m-0 flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="text-meta text-muted-foreground">{label}</span>
      {words ? (
        <span className="text-body font-medium text-balance text-foreground">{words}</span>
      ) : (
        <span className={cx('font-display text-title-sm font-semibold', tone)}>
          {value}
          <span className="font-sans text-meta font-normal text-muted-foreground">/day</span>
        </span>
      )}
    </p>
  )
}
