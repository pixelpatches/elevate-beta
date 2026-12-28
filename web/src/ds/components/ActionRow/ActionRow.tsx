import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon, type IconName } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type ActionRowProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'title'> & {
  /** "Already set some aside?" */
  title: string
  /** Leads the row when it's a reminder: alert in amber for something to sort out, info for a heads-up. */
  icon?: Extract<IconName, 'alert' | 'info'>
  /** One quiet line: "Optional. Counts toward this target." */
  meta?: ReactNode
  /** The current value on the right: "$0", "$900". */
  value?: string
  /** True when value is still the empty default ($0): it shows quieter. */
  valueIsEmpty?: boolean
  /** No outline or fill, for a list where every row opens something (Menu). The chevron says it's tappable. */
  flat?: boolean
}

/**
 * An outlined row that opens something: a bottom sheet to change one optional
 * value, or a flow ("Want a head start?"). The outline and chevron say it's
 * tappable (Foundations, Tappable or not).
 */
export function ActionRow({ title, icon, meta, value, valueIsEmpty = false, flat = false, className, type = 'button', ...rest }: ActionRowProps) {
  return (
    <button
      type={type}
      className={cx(
        'flex w-full items-center gap-3 rounded-md py-3 text-left press-sm',
        flat ? 'min-h-12' : 'border border-input bg-card pr-3 pl-4',
        'hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        className,
      )}
      {...rest}
    >
      {icon ? (
        <span aria-hidden="true" className={cx('shrink-0', icon === 'alert' ? 'text-attention' : 'text-info')}>
          <Icon name={icon} strokeWidth={2.2} />
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-body font-semibold text-foreground">{title}</span>
        {meta ? <span className="text-meta text-muted-foreground">{meta}</span> : null}
      </span>
      {value ? (
        <span className={cx('text-body font-semibold', valueIsEmpty ? 'text-soft-foreground' : 'text-foreground')}>{value}</span>
      ) : null}
      <span aria-hidden="true" className="text-foreground">
        <Icon name="chevron" size={18} />
      </span>
    </button>
  )
}
