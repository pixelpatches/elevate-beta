import { Icon } from '../../primitives/Icon/Icon'
import { IconButton } from '../../primitives/IconButton/IconButton'
import { cx } from '../../utils/cx'

export type BottomBarProps = {
  onMenu: () => void
  onDeduct: () => void
  onAdd: () => void
  /** Offline: Add and Deduct look dimmed but stay tappable (they explain with a toast). */
  dimmed?: boolean
  className?: string
}

/**
 * Home's fixed bar: Menu on the left; Deduct and Add funds on the right,
 * within thumb reach (Fitts). Sits over a fade so the last card clears it.
 * 48px buttons. Hidden in flows (screens just don't render it).
 */
export function BottomBar({ onMenu, onDeduct, onAdd, dimmed = false, className }: BottomBarProps) {
  return (
    <div className={cx('pointer-events-none fixed inset-x-0 bottom-0 z-20', className)}>
      <div aria-hidden="true" className="h-12 bg-linear-to-b from-transparent to-background" />
      <div className="pointer-events-auto flex items-end justify-between bg-background px-safe pb-safe">
        <IconButton icon="menu" label="Menu" size="lg" variant="outline" onClick={onMenu} />
        <nav aria-label="Quick actions" className={cx('flex gap-2 rounded-full border border-input bg-card p-1', dimmed && 'opacity-60')}>
          <button
            type="button"
            aria-label="Deduct"
            onClick={onDeduct}
            className="flex size-12 press-sm items-center justify-center rounded-full bg-secondary text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Icon name="minus" size={20} />
          </button>
          <button
            type="button"
            onClick={onAdd}
            className="flex h-12 press items-center gap-2 rounded-full bg-primary px-5 text-control font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Icon name="plus" size={20} />
            Add funds
          </button>
        </nav>
      </div>
    </div>
  )
}
