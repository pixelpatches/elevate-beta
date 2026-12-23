import type { HTMLAttributes, ReactNode } from 'react'
import { cx } from '../../utils/cx'

export type CardProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode
  /** sunken = the page color inside another card or sheet ("Where it lands"); funded = good news about a funded target. */
  tone?: 'raised' | 'sunken' | 'funded'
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
        'flex flex-col gap-4 p-4',
        tone === 'sunken' ? 'rounded-md bg-background' : tone === 'funded' ? 'rounded-lg bg-funded-tint' : 'rounded-lg bg-card',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}
