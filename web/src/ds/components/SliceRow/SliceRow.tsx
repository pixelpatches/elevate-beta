import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'
import { ProgressBar } from '../ProgressBar/ProgressBar'

export type SliceRowProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'title'> & {
  /** "Slice 2", or "Slice 1 · Sun Dec 27" when `aside` says something else. */
  title: string
  /** On the right: the date, "Up next", a FundedMark or "Rolled over". */
  aside: ReactNode
  /** The slice money goes to next: a brighter outline and a lighter fill. */
  current?: boolean
  /** Both in integer cents, straight from the API. */
  savedCents: number
  goalCents: number
  /** Funded: the bar in the funded color. */
  funded?: boolean
  /** Formatted: "$450.00 / $785.75". */
  amounts: string
}

/** One weekly slice of a split bill, on the bill's details page. Opens that slice. */
export function SliceRow({ title, aside, current = false, savedCents, goalCents, funded = false, amounts, className, type = 'button', ...rest }: SliceRowProps) {
  return (
    <button
      type={type}
      className={cx(
        'flex w-full scroll-mb-32 flex-col gap-2 rounded-md border px-4 py-3 text-left press-sm',
        'hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        current ? 'border-primary bg-muted' : 'border-input bg-card',
        className,
      )}
      {...rest}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="text-small font-semibold text-foreground">{title}</span>
        <span className={cx('text-meta whitespace-nowrap', current ? 'font-semibold text-foreground' : 'text-muted-foreground')}>{aside}</span>
      </span>
      {/* The amounts below say the same in words, so the button's name isn't read twice. */}
      <span aria-hidden="true" className="flex w-full">
        <ProgressBar
          size="sm"
          totalCents={goalCents}
          segments={[{ kind: funded ? 'funded' : 'progress', cents: savedCents }]}
          label={title}
          valueText={amounts}
        />
      </span>
      <span className="flex w-full items-center justify-between gap-2 text-meta text-muted-foreground">
        <span>{amounts}</span>
        <span aria-hidden="true" className="flex items-center gap-1">
          Details
          <span className="text-foreground">
            <Icon name="chevron" size={16} />
          </span>
        </span>
      </span>
    </button>
  )
}
