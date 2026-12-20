import { Icon, type IconName } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type IntroListItem = {
  icon: IconName
  /** A short bold line: "Name where the money lives". */
  title: string
  /** One or two lines that explain it. */
  body: string
}

export type IntroListProps = {
  /** Three items reads best. */
  items: IntroListItem[]
  className?: string
}

const delays = ['', 'animation-delay-90', 'animation-delay-180', 'animation-delay-270'] as const

/**
 * "Here's what's coming" rows on a welcome screen: icon tile, title, one line
 * of help. Rows rise in one after another; under Reduce Motion they just show.
 */
export function IntroList({ items, className }: IntroListProps) {
  return (
    <ul className={cx('flex flex-col gap-6', className)}>
      {items.map((item, i) => (
        <li
          key={item.title}
          className={cx('flex items-start gap-4 animate-rise motion-reduce:animate-none', delays[Math.min(i, delays.length - 1)])}
        >
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-sm border border-border bg-card text-soft-foreground"
          >
            <Icon name={item.icon} size={20} strokeWidth={2} />
          </span>
          <span className="flex flex-col gap-1 pt-0.5">
            <span className="text-control font-semibold text-foreground">{item.title}</span>
            <span className="text-small text-soft-foreground">{item.body}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
