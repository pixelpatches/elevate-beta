import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from 'react'
import { cx } from '../../utils/cx'
import { useMinDuration } from '../../utils/useMinDuration'
import { haptic } from '../../utils/haptics'
import { Icon, type IconName } from '../Icon/Icon'
import { Spinner } from '../Spinner/Spinner'

export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> & {
  /** primary = the one main action on a screen; secondary = everything else; text = a quiet link-like action; attention = takes something away ("Remove $420 entry"), amber words on the secondary fill, never red. */
  variant?: 'primary' | 'secondary' | 'text' | 'attention'
  /** md = 52px, 17px label (CTA footers, forms); sm = 44px, 16px label (inside rows, messages, sheets). A text button is 44px and 16px, and grows when a long label wraps. */
  size?: 'md' | 'sm'
  /** What the button does, e.g. "Add $420". */
  children: ReactNode
  /** Optional icon before the label. */
  icon?: IconName
  /** Stretch to the container's width (CTA footers). */
  fullWidth?: boolean
  /** The button's own request is running. Shows a spinner + `pendingLabel`, blocks repeat taps, sets aria-busy. Shown for at least 400ms. */
  pending?: boolean
  /** Label while pending, a verb in progress: "Adding $420…". Defaults to the normal label. */
  pendingLabel?: string
  /** Why the action can't happen yet, shown INSIDE the dimmed button ("$234 left to allocate"). Stays focusable (aria-disabled). */
  blockedReason?: string
  /** Success: the label morphs into a check. Pair it with a Toast or a status line that says what happened. */
  done?: boolean
}

const base =
  'inline-flex items-center justify-center gap-2 rounded-full select-none ' +
  'press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

const variants = {
  primary: 'bg-primary text-primary-foreground active:brightness-90',
  secondary: 'bg-secondary text-secondary-foreground active:brightness-125',
  attention: 'bg-secondary text-attention active:brightness-125',
  text: 'bg-transparent text-soft-foreground underline underline-offset-4 px-2',
} as const

const sizes = { md: 'h-13 px-6 text-control font-semibold', sm: 'h-11 px-4 text-body font-semibold' } as const

/**
 * Buttons. One primary per screen; pills, 52px tall (44px small).
 * The button that starts an action shows its own pending state; a button that
 * can't act yet says why inside itself (the CTA footer rule).
 */
export function Button({
  variant = 'primary',
  size = 'md',
  children,
  icon,
  fullWidth,
  pending = false,
  pendingLabel,
  blockedReason,
  done = false,
  className,
  onClick,
  type = 'button',
  ...rest
}: ButtonProps) {
  const showPending = useMinDuration(pending, 400)
  const blocked = Boolean(blockedReason) && !showPending && !done
  const inert = showPending || blocked || done

  function handleClick(e: MouseEvent<HTMLButtonElement>) {
    if (inert) {
      e.preventDefault()
      return
    }
    if (variant === 'primary') haptic('tick')
    onClick?.(e)
  }

  let content: ReactNode
  if (done) {
    content = (
      <span className="flex size-6 animate-pop-in items-center justify-center rounded-full border-2 border-current motion-reduce:animate-fade-in">
        <Icon name="check" size={16} strokeWidth={3} />
        <span className="sr-only">Done</span>
      </span>
    )
  } else if (showPending) {
    content = (
      <>
        <Spinner size={size === 'sm' ? 16 : 18} />
        <span>{pendingLabel ?? children}</span>
      </>
    )
  } else if (blocked) {
    content = <span>{blockedReason}</span>
  } else {
    content = (
      <>
        {icon ? <Icon name={icon} size={18} className="shrink-0" /> : null}
        <span>{children}</span>
      </>
    )
  }

  return (
    <button
      type={type}
      aria-disabled={inert || undefined}
      aria-busy={showPending || undefined}
      className={cx(
        base,
        variant !== 'text' && sizes[size],
        variant === 'text' && 'min-h-11 py-2 text-body font-medium',
        blocked ? 'bg-muted text-muted-foreground' : variants[variant],
        blocked && 'cursor-not-allowed',
        fullWidth && 'w-full',
        className,
      )}
      onClick={handleClick}
      {...rest}
    >
      {content}
    </button>
  )
}
