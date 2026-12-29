import { cx } from '../../utils/cx'

export type BlockBarSlice = { goalCents: number; creditedCents: number; funded: boolean }

export type BlockBarProps = {
  /** How many even blocks the goal is cut into (from the API, 1 to 12). Not used with `slices`. */
  blocks?: number
  /** One block per weekly slice instead (Home's Month view): funded ones in the funded color. */
  slices?: BlockBarSlice[]
  /** The goal in cents, from the API. */
  goalCents: number
  /** Saved so far in cents, from the API. */
  creditedCents: number
  /** What it is, for screen readers: "T-Mobile". */
  label: string
  /** The numbers in words: "$150 of $264 saved". */
  valueText: string
  /** funded: the blocks merge into one solid funded bar (a win card, board P3HomeFirstWin). */
  funded?: boolean
  className?: string
}

/**
 * A target's progress as a row of even blocks that fill one by one: the
 * quick-win bar on Home's cards. Blocks only turn the API's cents into
 * fill widths; "$X to the next block" comes from the API.
 */
export function BlockBar({ blocks = 1, slices, goalCents, creditedCents, label, valueText, funded = false, className }: BlockBarProps) {
  const n = Math.max(1, Math.min(12, Math.round(blocks)))
  const share = (saved: number, goal: number) => (goal > 0 ? Math.min(1, Math.max(0, saved / goal)) : 0)
  const filled = share(creditedCents, goalCents) * n
  const cells = slices
    ? slices.map((s) => ({ fill: s.funded ? 1 : share(s.creditedCents, s.goalCents), funded: s.funded }))
    : Array.from({ length: n }, (_, i) => ({ fill: Math.min(1, Math.max(0, filled - i)), funded: false }))
  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- blocks, not one native bar
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.max(goalCents, 0)}
      aria-valuenow={Math.min(Math.max(creditedCents, 0), Math.max(goalCents, 0))}
      aria-valuetext={valueText}
      className={cx('flex w-full gap-1', className)}
    >
      {funded ? <span className="block h-4 w-full animate-fade-in rounded-full bg-funded motion-reduce:animate-none" /> : null}
      {funded ? null : cells.map((c, i) => (
        <span key={i} className="block h-4 flex-1 overflow-hidden rounded-2xs bg-secondary">
          <span
            className={cx('block h-full transition-all duration-500 ease-pop motion-reduce:transition-none', c.funded ? 'bg-funded' : 'bg-progress')}
            style={{ width: `${c.fill * 100}%` }}
          />
        </span>
      ))}
    </div>
  )
}
