import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'
import { haptic } from '../../utils/haptics'

export type ChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  /** The chip's text, e.g. "Paycheck" or "$100". */
  children: ReactNode
  /** Selected chips show a filled check (never a money color). Sets aria-pressed. */
  selected?: boolean
  /** Quieter text before the label, e.g. "Last added" before "$420". */
  prefix?: string
  /** An "add one more" chip at the end of a list ("New source"): dashed, with a plus. It opens something, so it's never selected. */
  add?: boolean
}

/**
 * A pill you tap to pick a value: saved sources, quick amounts.
 * At least 44px tall; long labels wrap and the chip grows. Selected = light outline + filled check, so it never relies on color alone.
 */
export function Chip({ children, selected = false, prefix, add = false, className, type = 'button', onClick, ...rest }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={add ? undefined : selected}
      className={cx(
        // min-h, not h: a long label wraps onto a second line and the chip grows
        // (never clips). rounded-xl looks like a pill at one line, a soft card at two.
        'inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl border py-2 text-left text-body font-semibold text-foreground press-sm',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        selected ? 'border-primary bg-muted pr-4 pl-2' : add ? 'border-dashed border-input bg-transparent px-4' : 'border-input bg-card px-4',
        className,
      )}
      onClick={(e) => {
        haptic('tick')
        onClick?.(e)
      }}
      {...rest}
    >
      {add ? <Icon name="plus" size={18} className="shrink-0" /> : null}
      {selected ? (
        <span className="flex size-6 shrink-0 animate-pop-in items-center justify-center rounded-full bg-primary text-primary-foreground motion-reduce:animate-fade-in">
          <Icon name="check" size={16} strokeWidth={3} />
        </span>
      ) : null}
      {prefix ? <span className="shrink-0 font-medium text-muted-foreground">{prefix}</span> : null}
      <span className="min-w-0 break-words">{children}</span>
    </button>
  )
}
