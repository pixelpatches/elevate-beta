import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type ActionRowProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'title'> & {
  /** "Already set some aside?" */
  title: string
  /** One quiet line: "Optional. Counts toward this target." */
  meta?: ReactNode
  /** The current value on the right: "$0", "$900". */
  value?: string
  /** True when value is still the empty default ($0): it shows quieter. */
  valueIsEmpty?: boolean
}

/**
 * An outlined row that opens something: a bottom sheet to change one optional
 * value, or a flow ("Want a head start?"). The outline and chevron say it's
 * tappable (Foundations, Tappable or not).
 */
export function ActionRow({ title, meta, value, valueIsEmpty = false, className, type = 'button', ...rest }: ActionRowProps) {
  return (
    <button
      type={type}
      className={cx(
        'flex w-full items-center gap-3 rounded-md border border-input bg-card py-3 pr-3 pl-4 text-left press-sm',
        'hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        className,
      )}
      {...rest}
    >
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
