import type { ButtonHTMLAttributes } from 'react'
import { cx } from '../../utils/cx'
import { useMinDuration } from '../../utils/useMinDuration'
import { Icon, type IconName } from '../Icon/Icon'
import { Spinner } from '../Spinner/Spinner'

export type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled' | 'children'> & {
  /** The icon to show. */
  icon: IconName
  /** Accessible name, required: what pressing it does ("Close", "Back"). */
  label: string
  /** md = 44px (top bars, sheets); lg = 48px (bottom bar). */
  size?: 'md' | 'lg'
  /** secondary = filled grey (default); outline = card fill with input border (Menu in the bottom bar); ghost = no fill, muted icon (inside a field, e.g. Show password). */
  variant?: 'secondary' | 'outline' | 'ghost'
  /** Working on its own request: spinner, aria-busy, no repeat taps. */
  pending?: boolean
  /** Can't be used right now (e.g. Back while money saves). Stays focusable via aria-disabled. */
  unavailable?: boolean
}

/** A round icon-only button with a 44px minimum hit area. */
export function IconButton({
  icon,
  label,
  size = 'md',
  variant = 'secondary',
  pending = false,
  unavailable = false,
  className,
  onClick,
  type = 'button',
  ...rest
}: IconButtonProps) {
  const showPending = useMinDuration(pending, 400)
  const inert = showPending || unavailable
  return (
    <button
      type={type}
      aria-label={label}
      aria-disabled={inert || undefined}
      aria-busy={showPending || undefined}
      onClick={(e) => (inert ? e.preventDefault() : onClick?.(e))}
      className={cx(
        'inline-flex shrink-0 items-center justify-center transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        size === 'md' ? 'size-11' : 'size-12',
        variant === 'secondary' && 'rounded-full bg-secondary text-foreground active:brightness-125',
        variant === 'outline' && 'rounded-full border border-input bg-card text-foreground',
        variant === 'ghost' && 'rounded-sm bg-transparent text-muted-foreground active:bg-secondary',
        unavailable && 'opacity-40',
        className,
      )}
      {...rest}
    >
      {showPending ? <Spinner size={20} /> : <Icon name={icon} strokeWidth={variant === 'ghost' ? 2 : undefined} />}
    </button>
  )
}
