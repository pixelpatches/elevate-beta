import { Icon, type IconName } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type IconTileProps = {
  /** The icon in the tile: mail for "Check your inbox", lock for "That link has expired". */
  icon: IconName
  className?: string
}

/** A large, quiet icon on a card-colored tile, above a page heading. Decorative only. */
export function IconTile({ icon, className }: IconTileProps) {
  return (
    <div
      aria-hidden="true"
      className={cx('flex size-18 items-center justify-center rounded-lg border border-border bg-card text-soft-foreground', className)}
    >
      <Icon name={icon} size={32} strokeWidth={1.8} />
    </div>
  )
}
