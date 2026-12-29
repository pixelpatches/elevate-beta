import type { ReactNode } from 'react'
import { cx } from '../../utils/cx'
import { useKeyboardInset } from '../../utils/useKeyboardInset'

export type ScreenProps = {
  /** Top-left of the 44px top bar, usually an IconButton (Back). Leave out for an empty spot. */
  topLeft?: ReactNode
  /** Top-right of the top bar, usually an IconButton (Close, Cancel). */
  topRight?: ReactNode
  /** The page content: PageHeading, fields, cards. It grows, pushing the footer down. */
  children: ReactNode
  /** The CtaFooter. */
  footer?: ReactNode
  /** Keeps the footer at the bottom while a long page scrolls behind it (Target details). */
  stickyFooter?: boolean
  className?: string
}

/**
 * A standalone full-height page outside a flow (Sign in, Check your inbox).
 * Safe-area padding and min-h-dvh live here, so screens never add their own.
 * Flows with steps use PagedForm instead.
 */
export function Screen({ topLeft, topRight, children, footer, stickyFooter = false, className }: ScreenProps) {
  useKeyboardInset()
  return (
    <div
      className={cx(
        'flex min-h-dvh flex-col bg-background px-safe pt-safe text-foreground',
        // A sticky footer carries the safe area itself, so nothing shows below it.
        !(stickyFooter && footer) && 'pb-safe',
        // Keyboard open: fit the visible area, footer pinned just above the keyboard.
        'keyboard-open:min-h-visible keyboard-open:pb-0',
        className,
      )}
    >
      <div className="flex items-center justify-between pt-3">
        {topLeft ?? <span aria-hidden="true" className="size-11" />}
        {topRight ?? <span aria-hidden="true" className="size-11" />}
      </div>
      <main className="flex flex-1 flex-col">{children}</main>
      {footer ? (
        stickyFooter ? (
          <div className="pointer-events-none sticky bottom-0 z-20 -mx-1 px-1">
            <div aria-hidden="true" className="h-8 bg-linear-to-b from-transparent to-background" />
            <div className="pointer-events-auto bg-background pb-safe">{footer}</div>
          </div>
        ) : (
          <div className="bg-background keyboard-open:sticky keyboard-open:bottom-keyboard keyboard-open:pb-3">{footer}</div>
        )
      ) : null}
    </div>
  )
}
