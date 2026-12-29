import type { ButtonHTMLAttributes } from 'react'
import { Icon, type IconName } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type HistoryRowProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'title'> & {
  /** plus = money added, minus = deducted, target = the starting amount, banknote = the bill was paid, adjust = the account was adjusted. */
  icon: Extract<IconName, 'plus' | 'minus' | 'target' | 'banknote' | 'adjust'>
  /** Where it came from or went: "Paycheck", "Pharmacy". */
  title: string
  /** "Dec 12 · part of $420" */
  meta: string
  /** Signed and formatted: "+$60.00", "−$20.00". */
  amount: string
}

/**
 * One entry in a target's or an account's history. Opens the entry's sheet. In a list of its
 * own kind it needs only a chevron, no outline (Foundations, Tappable or not).
 */
export function HistoryRow({ icon, title, meta, amount, className, type = 'button', ...rest }: HistoryRowProps) {
  return (
    <button
      type={type}
      className={cx(
        'flex min-h-14 w-full scroll-mb-32 items-center gap-3 rounded-md px-2 py-2 text-left press-sm',
        'hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
        className,
      )}
      {...rest}
    >
      <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-soft-foreground">
        <Icon name={icon} size={16} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-body font-medium text-foreground">{title}</span>
        <span className="text-meta text-muted-foreground">{meta}</span>
      </span>
      <span className={cx('text-body font-semibold whitespace-nowrap tabular-nums', amount.startsWith('−') ? 'text-soft-foreground' : 'text-foreground')}>{amount}</span>
      <span aria-hidden="true" className="shrink-0 text-foreground">
        <Icon name="chevron" size={18} />
      </span>
    </button>
  )
}
