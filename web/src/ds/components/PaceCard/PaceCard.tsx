import { cx } from '../../utils/cx'

export type PaceCardProps = {
  /** Your pace, formatted dollars per day: "$131". */
  actual: string
  /** The pace that keeps you on track: "$124". */
  needed: string
  className?: string
}

/**
 * Home's two pace numbers side by side: your actual pace first (progress
 * color), the pace to stay on track second (needed color). Signed off: "Your
 * pace" always comes first.
 */
export function PaceCard({ actual, needed, className }: PaceCardProps) {
  return (
    <section aria-label="Pace" className={cx('flex items-center gap-4 rounded-lg border border-border bg-card p-4', className)}>
      <PaceStat label="Your actual pace" value={actual} tone="text-progress" />
      <span aria-hidden="true" className="h-10 w-px bg-border" />
      <PaceStat label="Pace to stay on track" value={needed} tone="text-needed" />
    </section>
  )
}

function PaceStat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <p className="m-0 flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="text-caption text-muted-foreground">{label}</span>
      <span className={cx('font-display text-title font-semibold', tone)}>
        {value}
        <span className="text-small text-muted-foreground">/day</span>
      </span>
    </p>
  )
}
