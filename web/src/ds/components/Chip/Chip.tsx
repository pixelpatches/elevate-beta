import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type ChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  /** The chip's text, e.g. "Paycheck" or "$100". */
  children: ReactNode
  /** Selected chips show a filled check (never a money color). Sets aria-pressed. */
  selected?: boolean
  /** Quieter text before the label, e.g. "Last added" before "$420". */
  prefix?: string
}

/**
 * A pill you tap to pick a value: saved sources, quick amounts.
 * 44px tall. Selected = light outline + filled check, so it never relies on color alone.
 */
export function Chip({ children, selected = false, prefix, className, type = 'button', ...rest }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cx(
        'inline-flex h-11 items-center gap-2 rounded-full border text-body font-semibold text-foreground transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        selected ? 'border-primary bg-muted pr-4 pl-2' : 'border-input bg-card px-4',
        className,
      )}
      {...rest}
    >
      {selected ? (
        <span className="flex size-6 animate-pop-in items-center justify-center rounded-full bg-primary text-primary-foreground motion-reduce:animate-fade-in">
          <Icon name="check" size={16} strokeWidth={3} />
        </span>
      ) : null}
      {prefix ? <span className="font-medium text-muted-foreground">{prefix}</span> : null}
      {children}
    </button>
  )
}
