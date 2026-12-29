import type { ReactNode } from 'react'
import { cx } from '../../utils/cx'

export type PageHeadingProps = {
  /** Small line above: where you are ("Reset password", "Setup · Target 1"). */
  eyebrow?: string
  /** The page's one h1, as a plain question or statement. */
  title: string
  /** One or two lines under the heading. */
  description?: ReactNode
  className?: string
}

/** The heading block of a standalone page or flow step: eyebrow, h1, description. */
export function PageHeading({ eyebrow, title, description, className }: PageHeadingProps) {
  return (
    <header className={cx('flex flex-col gap-2', className)}>
      {eyebrow ? <span className="text-meta text-muted-foreground">{eyebrow}</span> : null}
      <h1 className="m-0 font-display text-page font-semibold tracking-tight">{title}</h1>
      {description ? <p className="m-0 text-body text-pretty text-soft-foreground">{description}</p> : null}
    </header>
  )
}
