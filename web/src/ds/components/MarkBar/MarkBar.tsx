import { cx } from '../../utils/cx'

export type MarkBarProps = {
  /** The goal in integer cents, straight from the API. */
  goalCents: number
  /** Saved so far, in cents. */
  savedCents: number
  /** Today's mark in cents: where an even pace would be by now. Leave out when there's none to show (funded, late). */
  markCents?: number
  /** Funded: the whole bar in the funded color, no mark. Always say "funded" in words too. */
  funded?: boolean
  /** What the bar is, for screen readers: "Geico". */
  label: string
  /** The numbers in words, for screen readers: "$120.00 of $193.46 saved, $7 to today's mark". */
  valueText: string
  className?: string
}

/** A share of the bar as a CSS width. Drawing only; money stays in cents. */
function percent(cents: number, goal: number): number {
  if (goal <= 0) return 0
  return Math.min(100, Math.max(0, (cents / goal) * 100))
}

/**
 * The big bar on Target details: what's saved, and a tick where today's mark
 * is. When saved trails the mark, stripes fill the gap between them, the same
 * way Home's gauge shows it.
 */
export function MarkBar({ goalCents, savedCents, markCents, funded = false, label, valueText, className }: MarkBarProps) {
  const saved = percent(savedCents, goalCents)
  const mark = funded || markCents === undefined ? undefined : percent(markCents, goalCents)
  return (
    <div
      // A native <progress> can't draw the mark, so the role goes on a div.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.max(goalCents, 0)}
      aria-valuenow={Math.min(Math.max(savedCents, 0), Math.max(goalCents, 0))}
      aria-valuetext={valueText}
      className={cx('relative flex h-6 items-center', className)}
    >
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-secondary">
        <div
          style={{ width: `${funded ? 100 : saved}%` }}
          className={cx('transition-all duration-300 ease-calm motion-reduce:transition-none', funded ? 'bg-funded' : 'bg-progress')}
        />
        {mark !== undefined && mark > saved ? <div style={{ width: `${mark - saved}%` }} className="bg-stripes-needed" /> : null}
      </div>
      {mark !== undefined ? (
        // The tick: 4px of orchid with a page-colored ring, so it reads on any fill.
        <div aria-hidden="true" className="absolute inset-x-1 inset-y-0">
          <span style={{ left: `${mark}%` }} className="absolute inset-y-0 w-1 -translate-x-1/2 rounded-full bg-needed ring-2 ring-background" />
        </div>
      ) : null}
    </div>
  )
}
