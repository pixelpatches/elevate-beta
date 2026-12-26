import { IconButton } from '../../primitives/IconButton/IconButton'
import { cx } from '../../utils/cx'

export type MonthSwitcherProps = {
  /** The month on screen: "January 2027". */
  month: string
  /** Leave out at the first month: the arrow dims. */
  onPrevious?: () => void
  /** Leave out at the last month: the arrow dims. */
  onNext?: () => void
  className?: string
}

/**
 * The month on screen with an arrow on each side. Stays put while a month
 * loads, and reads the new month out loud.
 */
export function MonthSwitcher({ month, onPrevious, onNext, className }: MonthSwitcherProps) {
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- arrows around a heading, not form fields
    <div role="group" aria-label="Month" className={cx('flex items-center justify-between gap-2', className)}>
      <IconButton icon="back" label="Previous month" unavailable={!onPrevious} onClick={onPrevious} />
      <h2 aria-live="polite" className="m-0 font-display text-title-sm font-semibold">
        {month}
      </h2>
      <IconButton icon="chevron" label="Next month" unavailable={!onNext} onClick={onNext} />
    </div>
  )
}
