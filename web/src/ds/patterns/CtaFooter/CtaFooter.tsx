import type { ReactNode } from 'react'
import { cx } from '../../utils/cx'

export type CtaFooterProps = {
  /** A note ABOVE the button: context, reassurance or an InlineMessage (the footer rule). */
  note?: ReactNode
  /** A step hint above the button, e.g. "Next: where it came from". */
  hint?: string
  /** The primary button (give it fullWidth). */
  children: ReactNode
  /** Optional secondary button on the left (usually Back); it takes a third of the row. */
  secondary?: ReactNode
  className?: string
}

/**
 * The bottom of every flow step. Notes sit above the button; a blocking
 * reason goes inside the dimmed button (Button's blockedReason). Pads for the
 * home indicator.
 */
export function CtaFooter({ note, hint, children, secondary, className }: CtaFooterProps) {
  return (
    <div className={cx('flex flex-col gap-3 pt-4', className)}>
      {note}
      {hint ? <span className="text-center text-meta text-muted-foreground">{hint}</span> : null}
      {secondary ? (
        <div className="grid grid-cols-3 gap-3">
          <div className="flex">{secondary}</div>
          <div className="col-span-2 flex">{children}</div>
        </div>
      ) : (
        <div className="flex">{children}</div>
      )}
    </div>
  )
}
