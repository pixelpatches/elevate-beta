import { cx } from '../../utils/cx'

export type SpinnerProps = {
  /** Size in px. Matches the text it sits beside. */
  size?: 16 | 18 | 20
  className?: string
}

/**
 * A small circular spinner, only ever inside the control that is working
 * (never full-screen). Slows down under Reduce Motion instead of stopping,
 * so it still says "working".
 */
export function Spinner({ size = 18, className }: SpinnerProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={cx('animate-spin motion-reduce:animate-spin-slow', className)}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}
