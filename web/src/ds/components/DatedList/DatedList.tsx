import { useId, useState } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type DatedListItem = {
  id: string
  /** Day of the month: "14". */
  day: string
  /** "Thu" */
  weekday: string
  /** The date in full, for screen readers: "Thu, Jan 14". */
  date: string
  /** "Mortgage" */
  title: string
  /** One quiet line: "5 slices · on time", "$85 moved to January". */
  detail?: string
  /** "$205", or "$136 / $221" when it came up short. */
  amount: string
  /** Funded: a check after the amount. */
  done?: boolean
  /** Opens its details. The row becomes tappable, with a chevron. */
  onOpen?: () => void
}

export type DatedListProps = {
  /** What the list is, for screen readers: "What December held". */
  label: string
  items: DatedListItem[]
  /** Folds the rows into one line until it's tapped: "3 funded". */
  fold?: {
    /** "3 funded" */
    label: string
    /** The names inside: "Geico, Harmony, Xfinity". Cut off if it's too long. */
    detail: string
    /** Their total: "$713". */
    amount: string
  }
  className?: string
}

/**
 * A calm list by date, for months: what one held, what's planned, or the first
 * week of the next. With `fold` it's one funded line that opens in place.
 */
export function DatedList({ label, items, fold, className }: DatedListProps) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const list = (
    <ul id={id} aria-label={label} hidden={Boolean(fold) && !open} className={cx('m-0 list-none p-0', fold && 'animate-fade-in border-t border-border')}>
      {items.map((item) => (
        <DatedRow key={item.id} {...item} />
      ))}
    </ul>
  )
  if (!fold) return <div className={cx('rounded-lg bg-card', className)}>{list}</div>
  return (
    <div className={cx('rounded-lg border border-input bg-card', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="flex min-h-16 w-full items-center gap-3 rounded-lg px-4 py-3 text-left press-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <DoneMark />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-body font-medium text-soft-foreground">{fold.label}</span>
          <span className="truncate text-meta text-muted-foreground">{fold.detail}</span>
        </span>
        <span className="text-body font-semibold text-soft-foreground tabular-nums">{fold.amount}</span>
        <span className={cx('text-foreground transition-transform duration-200 ease-calm motion-reduce:transition-none', open ? '-rotate-90' : 'rotate-90')}>
          <Icon name="chevron" size={18} />
        </span>
      </button>
      {list}
    </div>
  )
}

function DatedRow({ day, weekday, date, title, detail, amount, done = false, onOpen }: DatedListItem) {
  const name = (
    <>
      {title}
      <span className="sr-only">, {date}</span>
    </>
  )
  return (
    <li
      className={cx(
        'relative flex min-h-16 items-center gap-3 border-border px-4 py-2 not-first:border-t',
        onOpen &&
          'scroll-mb-32 press-sm has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring',
      )}
    >
      <span aria-hidden="true" className="flex w-8 shrink-0 flex-col items-center">
        <span className="font-display text-title-sm font-semibold text-primary">{day}</span>
        <span className="text-meta text-muted-foreground">{weekday}</span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {onOpen ? (
          // Stretched over the row, so a tap anywhere opens it.
          <button type="button" onClick={onOpen} className="text-left text-body font-medium after:absolute after:inset-0 focus-visible:outline-none">
            {name}
          </button>
        ) : (
          <span className="text-body font-medium">{name}</span>
        )}
        {detail ? <span className="text-meta text-muted-foreground">{detail}</span> : null}
      </span>
      <span className="text-body font-semibold whitespace-nowrap tabular-nums">{amount}</span>
      {done ? <DoneMark label="funded" /> : null}
      {onOpen ? (
        <span aria-hidden="true" className="shrink-0 text-foreground">
          <Icon name="chevron" size={18} />
        </span>
      ) : null}
    </li>
  )
}

function DoneMark({ label }: { label?: string }) {
  return (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-funded-tint text-funded-soft">
      <Icon name="check" size={16} strokeWidth={3} />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  )
}
