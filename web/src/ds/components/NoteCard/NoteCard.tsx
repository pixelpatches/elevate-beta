import type { ReactNode } from 'react'
import { cx } from '../../utils/cx'

export type NoteCardProps = {
  /** A short bold line: "Nothing yet?" */
  title: string
  /** One or two lines of help. */
  children: ReactNode
  className?: string
}

/**
 * A calm card of extra help in the page ("Nothing yet? It can take a
 * minute…"). Not a status: no icon, no live region. For failures and
 * heads-ups use InlineMessage.
 */
export function NoteCard({ title, children, className }: NoteCardProps) {
  return (
    <div className={cx('flex flex-col gap-2 rounded-md border border-border bg-card px-4 py-3 text-small', className)}>
      <span className="font-semibold text-foreground">{title}</span>
      <span className="text-soft-foreground">{children}</span>
    </div>
  )
}
