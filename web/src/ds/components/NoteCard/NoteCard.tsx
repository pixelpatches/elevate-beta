import type { ReactNode } from 'react'
import { Icon, type IconName } from '../../primitives/Icon/Icon'
import { IconButton } from '../../primitives/IconButton/IconButton'
import { cx } from '../../utils/cx'

export type NoteCardProps = {
  /** A short bold line: "Nothing yet?" */
  title: string
  /** One or two lines of help. */
  children: ReactNode
  /**
   * plain: quiet help inside a page. tip: a first-time hint with an icon
   * and a way to dismiss it ("Got paid? Start here."). offer: a dashed card
   * that suggests something optional ("Want a head start?").
   */
  variant?: 'plain' | 'tip' | 'offer'
  /** tip only: the icon on the left. */
  icon?: IconName
  /** tip only: shows a close button that hides the tip. */
  onDismiss?: () => void
  /** tip only: the close button's name. */
  dismissLabel?: string
  className?: string
}

/**
 * A calm card of extra help in the page ("Nothing yet? It can take a
 * minute…"). Not a status: no live region. For failures and heads-ups use
 * InlineMessage.
 */
export function NoteCard({ title, children, variant = 'plain', icon = 'plus', onDismiss, dismissLabel = 'Dismiss tip', className }: NoteCardProps) {
  if (variant === 'tip') {
    return (
      <div className={cx('flex animate-rise items-start gap-3 rounded-lg border border-input bg-card py-3 pr-2 pl-4 motion-reduce:animate-fade-in', className)}>
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-muted text-soft-foreground">
          <Icon name={icon} size={18} strokeWidth={2.5} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1 pt-0.5">
          <span className="text-body font-semibold text-foreground">{title}</span>
          <span className="text-small text-soft-foreground">{children}</span>
        </span>
        {onDismiss ? <IconButton icon="close" label={dismissLabel} variant="ghost" onClick={onDismiss} className="-mt-1" /> : null}
      </div>
    )
  }
  return (
    <div
      className={cx(
        'flex flex-col gap-1 rounded-md border bg-card px-4 py-3 text-small',
        variant === 'offer' ? 'border-dashed border-input' : 'gap-2 border-border',
        className,
      )}
    >
      <span className={cx('font-semibold text-foreground', variant === 'offer' && 'text-body')}>{title}</span>
      <span className="text-soft-foreground">{children}</span>
    </div>
  )
}
