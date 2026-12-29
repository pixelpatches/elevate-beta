import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type AllocationStatusProps = {
  /** "Allocated" (Add funds) or "Deducted" (Deduct). */
  verb: string
  /** How much is placed so far, formatted: "$186". */
  placed: string
  /** The entry's total, formatted: "$420". */
  total: string
  /** Everything is placed. The line slides left and an outlined check pops in. */
  done: boolean
  className?: string
}

/**
 * "Allocated $186 of $420", right-aligned above the target list, updating
 * as people type. A polite live region, so screen readers hear the total.
 * Outlined check = fully placed (filled checks mean "picked").
 */
export function AllocationStatus({ verb, placed, total, done, className }: AllocationStatusProps) {
  return (
    <output aria-live="polite" className={cx('flex min-h-10 items-center justify-end gap-2', className)}>
      <span className={cx('text-meta text-muted-foreground transition-transform duration-300 ease-calm motion-reduce:transition-none', done ? '-translate-x-1' : 'translate-x-0')}>
        {verb} <span className="font-display text-title-sm font-semibold text-foreground">{placed}</span>{' '}
        <span className="font-display text-title-sm font-medium text-soft-foreground">of {total}</span>
      </span>
      {done ? (
        <span className="flex size-6 animate-pop-in items-center justify-center rounded-full border-2 border-foreground text-foreground motion-reduce:animate-fade-in">
          <Icon name="check" size={16} strokeWidth={3} />
          <span className="sr-only">, all placed</span>
        </span>
      ) : null}
    </output>
  )
}
