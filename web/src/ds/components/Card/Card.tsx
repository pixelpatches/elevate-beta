import type { HTMLAttributes, ReactNode } from 'react'
import { cx } from '../../utils/cx'

export type CardProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode
  /** Sunken = the page color inside another card or sheet ("Where it lands"). */
  tone?: 'raised' | 'sunken'
}

/**
 * A plain surface that groups related content: the preview card in Setup.
 * Just the box: 20px corners, border, 16px padding, 16px between children.
 * Not tappable; for a tappable row use ActionRow.
 */
export function Card({ children, tone = 'raised', className, ...rest }: CardProps) {
  return (
    <div
      className={cx(
        'flex flex-col gap-4 border border-border p-4',
        tone === 'raised' ? 'rounded-lg bg-card' : 'rounded-md bg-background',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}
