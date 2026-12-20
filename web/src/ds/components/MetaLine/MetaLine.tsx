import { cx } from '../../utils/cx'

export type MetaLineProps = {
  /** The facts, in order: ["$205.00", "Due Wed, Dec 23", "Monthly", "Cash box"]. Empty items are skipped. */
  items: (string | null | undefined | false)[]
  className?: string
}

/** A dot-separated summary line under a heading. Wraps between items, never inside one. */
export function MetaLine({ items, className }: MetaLineProps) {
  const shown = items.filter((i): i is string => Boolean(i))
  return (
    <p className={cx('m-0 flex flex-wrap gap-x-3 gap-y-1 text-small text-soft-foreground', className)}>
      {shown.map((item, i) =>
        i === 0 ? (
          <span key={`${i}-${item}`}>{item}</span>
        ) : (
          // The dot stays with the fact after it, so a wrapped line never ends in a dot.
          <span key={`${i}-${item}`} className="inline-flex gap-3">
            <span aria-hidden="true" className="text-muted-foreground">
              ·
            </span>
            <span className="sr-only">, </span>
            {item}
          </span>
        ),
      )}
    </p>
  )
}
