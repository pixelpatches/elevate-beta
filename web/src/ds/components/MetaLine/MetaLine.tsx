import { Icon, type IconName } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type MetaLineProps = {
  /** The facts, in order: ["$205.00", "Due Wed, Dec 23", "Monthly", "Cash box"]. Empty items are skipped. */
  items: (string | null | undefined | false)[]
  /** A small icon in front, for what the line is about ("wallet" before an account). */
  icon?: IconName
  className?: string
}

/** A quiet dot-separated line of supporting facts under a heading. Wraps between items, never inside one. */
export function MetaLine({ items, icon, className }: MetaLineProps) {
  const shown = items.filter((i): i is string => Boolean(i))
  return (
    <p className={cx('m-0 flex flex-wrap items-center gap-x-1 gap-y-1 text-meta text-muted-foreground', className)}>
      {icon ? <Icon name={icon} size={16} strokeWidth={2} className="mr-1" /> : null}
      {shown.map((item, i) =>
        i === 0 ? (
          <span key={`${i}-${item}`}>{item}</span>
        ) : (
          // The dot stays with the fact after it, so a wrapped line never ends in a dot.
          <span key={`${i}-${item}`} className="inline-flex gap-1">
            <span aria-hidden="true">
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
