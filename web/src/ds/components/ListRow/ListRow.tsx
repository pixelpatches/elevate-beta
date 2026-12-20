import type { ReactNode } from 'react'
import { Icon, type IconName } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type ListRowProps = {
  /** Small icon on the left tile: wallet for accounts, target for targets. */
  icon: IconName
  /** The row's name: "Checking A", "Mortgage". */
  title: string
  /** One quiet line under the title: "Just added", "4 weekly slices · due Jan 15 · Checking A". */
  meta?: ReactNode
  /** Optional trailing control, usually a ghost IconButton (the pencil). Leave it out when there's nothing to do. */
  action?: ReactNode
  /** Rises in when it first appears (a row just added). Still under Reduce Motion. */
  fresh?: boolean
  className?: string
}

/**
 * A card-styled row in a short list: Setup's accounts and targets.
 * The row itself isn't tappable; an action, if any, is its own 44px button.
 */
export function ListRow({ icon, title, meta, action, fresh = false, className }: ListRowProps) {
  return (
    <div
      className={cx(
        'flex items-center gap-3 rounded-md border border-border bg-card py-3 pr-2 pl-4',
        fresh && 'animate-rise motion-reduce:animate-none',
        className,
      )}
    >
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-muted text-soft-foreground">
        <Icon name={icon} size={20} strokeWidth={2} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-body font-semibold break-words text-foreground">{title}</span>
        {meta ? <span className="text-meta break-words text-muted-foreground">{meta}</span> : null}
      </span>
      {action ? <span className="shrink-0">{action}</span> : null}
    </div>
  )
}
