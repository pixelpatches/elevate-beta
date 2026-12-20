import type { ReactNode } from 'react'
import { Button } from '../../primitives/Button/Button'
import { Icon, type IconName } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type InlineMessageProps = {
  /** attention = something failed or needs a fix (amber, never red); info = a neutral heads-up; funded = rare quiet good news; offline = no connection. */
  tone?: 'attention' | 'info' | 'funded' | 'offline'
  /** Bold first line: what happened, in plain words. */
  title: string
  /** Second line: what to do about it. */
  children?: ReactNode
  /** An optional action inside the message, usually "Try again". */
  action?: { label: string; onClick: () => void; icon?: IconName; pending?: boolean }
  /** card = in the content or above a CTA (default); banner = a page-wide strip under the heading. */
  layout?: 'card' | 'banner'
  /** Use "assertive" (role=alert) only for a failure the person just caused by tapping. */
  live?: 'polite' | 'assertive'
  className?: string
  id?: string
}

const tones: Record<NonNullable<InlineMessageProps['tone']>, { icon: IconName; color: string; stripe: string }> = {
  attention: { icon: 'alert', color: 'text-attention', stripe: 'border-l-attention' },
  info: { icon: 'info', color: 'text-info', stripe: 'border-l-info' },
  funded: { icon: 'check', color: 'text-funded-soft', stripe: 'border-l-funded-soft' },
  offline: { icon: 'offline', color: 'text-info', stripe: 'border-l-info' },
}

/**
 * A short, calm message next to what it's about. Icon + words, so it never
 * relies on color. Stays until the problem is fixed (unlike a Toast).
 */
export function InlineMessage({
  tone = 'attention',
  title,
  children,
  action,
  layout = 'card',
  live = 'polite',
  className,
  id,
}: InlineMessageProps) {
  const t = tones[tone]
  const banner = layout === 'banner'
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a live region, not form output
    <div role={live === 'assertive' ? 'alert' : 'status'}
      id={id}
      className={cx(
        'flex animate-rise items-start gap-3 border border-border bg-card motion-reduce:animate-fade-in',
        banner ? 'rounded-md px-4 py-3 text-meta' : cx('rounded-md border-l-3 p-4 text-small', t.stripe),
        className,
      )}
    >
      <span className={cx('mt-0.5 shrink-0', t.color)}>
        <Icon name={t.icon} size={banner ? 18 : 20} strokeWidth={2.2} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold text-foreground">{title}</span>
        {children ? <span className="text-soft-foreground">{children}</span> : null}
      </span>
      {action ? (
        <Button
          variant="secondary"
          size="sm"
          icon={action.icon}
          pending={action.pending}
          onClick={action.onClick}
          className="shrink-0 self-center"
        >
          {action.label}
        </Button>
      ) : null}
    </div>
  )
}
