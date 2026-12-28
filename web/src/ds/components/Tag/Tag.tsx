import type { ReactNode } from 'react'
import { cx } from '../../utils/cx'

export type TagProps = {
  /** One word: "Estimate". */
  children: ReactNode
  className?: string
}

/** A small filled label beside a number that isn't certain yet: "Estimate". Not tappable. */
export function Tag({ children, className }: TagProps) {
  return <span className={cx('inline-flex rounded-xs bg-muted px-2 text-meta font-normal text-soft-foreground', className)}>{children}</span>
}
