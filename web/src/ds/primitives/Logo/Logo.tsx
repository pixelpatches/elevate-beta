import { cx } from '../../utils/cx'

export type LogoProps = {
  /** mark = the four bars only; full = bars + the word Elevate. */
  variant?: 'mark' | 'full'
  className?: string
}

/** Elevate's mark: three grey bars rising to one spearmint bar (progress). */
export function Logo({ variant = 'full', className }: LogoProps) {
  // Beside the word it's small, so the page's heading stays the headline.
  const size = variant === 'mark' ? 40 : 28
  const mark = (
    <svg
      role={variant === 'mark' ? 'img' : undefined}
      aria-label={variant === 'mark' ? 'Elevate' : undefined}
      aria-hidden={variant === 'full' ? true : undefined}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      className="shrink-0"
    >
      <rect x="2" y="26" width="8" height="12" rx="3" className="fill-soft-foreground" />
      <rect x="12" y="18" width="8" height="20" rx="3" className="fill-soft-foreground" />
      <rect x="22" y="10" width="8" height="28" rx="3" className="fill-soft-foreground" />
      <rect x="32" y="2" width="6" height="36" rx="3" className="fill-progress" />
    </svg>
  )
  if (variant === 'mark') return <span className={className}>{mark}</span>
  return (
    <span className={cx('inline-flex items-center gap-2', className)}>
      {mark}
      <span className="font-display text-title-sm font-semibold text-soft-foreground">Elevate</span>
    </span>
  )
}
