import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type DashedButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  /** "Add another account", "Add another target". */
  children: ReactNode
}

/**
 * A dashed, row-sized "add one more" button at the end of a list.
 * Looks like a slot waiting to be filled; quieter than the main button.
 */
export function DashedButton({ children, className, type = 'button', ...rest }: DashedButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'flex min-h-14 w-full items-center justify-center gap-2 rounded-md border border-dashed border-input px-4 py-2 text-body font-semibold text-foreground transition-colors',
        'hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        className,
      )}
      {...rest}
    >
      <Icon name="plus" size={18} />
      <span>{children}</span>
    </button>
  )
}
