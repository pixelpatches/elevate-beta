import { cx } from '../../utils/cx'

export type ProgressSegment = {
  /**
   * progress: money already saved (spearmint).
   * adding: money this entry adds (pale spearmint stripes, after a 2px gap).
   * removed: money this entry takes out (dashed outline, after a 2px gap).
   * funded: the whole goal is saved (indigo). Always say "funded" in words too.
   */
  kind: 'progress' | 'adding' | 'removed' | 'funded'
  /** Integer cents, straight from the API. */
  cents: number
}

export type ProgressBarProps = {
  /** The goal in integer cents, straight from the API. Segments are drawn as a share of it. */
  totalCents: number
  /** Drawn left to right in this order. Shares only: the bar never adds money up. */
  segments: ProgressSegment[]
  /** md = 8px (cards, the selected picker row); sm = 6px (other picker rows, setup's slice timeline); xs = 4px (Home's shelf rows and Whole bill bar). */
  size?: 'md' | 'sm' | 'xs'
  /** What the bar is, for screen readers: "Mortgage, slice 1 of 4". */
  label: string
  /** The numbers in words, for screen readers: "$600 of $786 saved, adding $186". */
  valueText: string
  className?: string
}

/** A segment's share of the bar, as a CSS width. Drawing only; money stays in cents. */
function share(cents: number, total: number): string {
  if (total <= 0 || cents <= 0) return '0%'
  return `${Math.min(100, (cents / total) * 100)}%`
}

/**
 * A thin bar showing how much of a goal is saved, and what an entry is
 * about to add or take out. Numbers come from the API as cents; the bar
 * only turns them into widths.
 */
export function ProgressBar({ totalCents, segments, size = 'md', label, valueText, className }: ProgressBarProps) {
  const saved = segments.filter((s) => s.kind !== 'removed').reduce((sum, s) => sum + Math.max(s.cents, 0), 0)
  return (
    <div
      // A native <progress> can't draw several segments, so the role goes on a div.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.max(totalCents, 0)}
      aria-valuenow={Math.min(saved, Math.max(totalCents, 0))}
      aria-valuetext={valueText}
      className={cx('flex w-full items-center overflow-hidden rounded-full bg-secondary', size === 'md' ? 'h-2' : size === 'sm' ? 'h-bar-sm' : 'h-1', className)}
    >
      {segments.map((s, i) =>
        s.cents > 0 ? (
          <div
            key={`${s.kind}-${i}`}
            style={{ width: share(s.cents, totalCents) }}
            className={cx(
              'shrink-0 transition-all duration-300 ease-calm motion-reduce:transition-none',
              s.kind === 'progress' && 'h-full bg-progress',
              s.kind === 'funded' && 'h-full bg-funded',
              s.kind === 'adding' && 'h-full bg-stripes-adding',
              s.kind === 'removed' && 'h-1 rounded-xs border border-dashed border-info',
              i > 0 && s.kind !== 'progress' && 'ml-0.5',
            )}
          />
        ) : null,
      )}
    </div>
  )
}
