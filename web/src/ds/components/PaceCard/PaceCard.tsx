import { cx } from '../../utils/cx'

export type PaceCardProps = {
  /** Your pace, formatted dollars per day: "$131". */
  actual: string
  /** The pace that keeps you on track: "$124". */
  needed: string
  /** What the first number is about: "Your pace on this" on Target details. */
  actualLabel?: string
  /** What the second number is about: "Pace to finish on time" on Target details. */
  neededLabel?: string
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
  className,
}: PaceCardProps) {
  return (
    <section aria-label="Pace" className={cx('flex items-end gap-4 rounded-lg bg-card p-4', className)}>
      <PaceStat label={actualLabel} value={actual} tone="text-progress" />
      <span aria-hidden="true" className="h-10 w-px self-center bg-border" />
      <PaceStat label={neededLabel} value={needed} tone="text-needed" />
    </section>
  )
}

function PaceStat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <p className="m-0 flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="text-meta text-muted-foreground">{label}</span>
      <span className={cx('font-display text-title-sm font-semibold', tone)}>
        {value}
        <span className="font-sans text-meta font-normal text-muted-foreground">/day</span>
      </span>
    </p>
  )
}
