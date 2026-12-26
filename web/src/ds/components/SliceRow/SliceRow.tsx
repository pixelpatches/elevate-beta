import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'
import { ProgressBar } from '../ProgressBar/ProgressBar'

export type SliceRowProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'title'> & {
  /** "Slice 2", "Phone" on an account's page, or "Slice 1 · Sun, Dec 27" when `aside` says something else. */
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
  /** words = "Details" and a chevron after the amounts; side = only a chevron, beside everything (an account's targets). */
  affordance?: 'words' | 'side'
}

/** One weekly slice on its bill's details page, or one target on its account's page. Opens it. */
export function SliceRow({ title, aside, current = false, savedCents, goalCents, funded = false, amounts, affordance = 'words', className, type = 'button', ...rest }: SliceRowProps) {
  const side = affordance === 'side'
  const content = (
    <>
      <span className="flex w-full items-center justify-between gap-2">
        <span className="min-w-0 text-body font-semibold text-foreground">{title}</span>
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
        {side ? null : (
          <span aria-hidden="true" className="flex items-center gap-1">
            Details
            <span className="text-foreground">
              <Icon name="chevron" size={16} />
            </span>
          </span>
        )}
      </span>
    </>
  )
  return (
    <button
      type={type}
      className={cx(
        'flex w-full scroll-mb-32 rounded-md border py-3 pl-4 text-left press-sm',
        side ? 'items-center gap-3 pr-3' : 'flex-col gap-2 pr-4',
        'hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        current ? 'border-primary bg-muted' : 'border-input bg-card',
        className,
      )}
      {...rest}
    >
      {side ? (
        <>
          <span className="flex min-w-0 flex-1 flex-col gap-2">{content}</span>
          <span aria-hidden="true" className="shrink-0 text-foreground">
            <Icon name="chevron" size={18} />
          </span>
        </>
      ) : (
        content
      )}
    </button>
  )
}
