import type { ReactNode } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type SliceTimelineItem = {
  /** Stable key, e.g. the slice number. */
  id: string | number
  /** "Slice 1 of 4" */
  title: string
  /** "Due Fri, Dec 25" */
  due: string
  /** A quiet italic note after the date: "2 days late". Never red. */
  late?: string
  /** The slice's amount, formatted: "$785.75". */
  amount: string
  /**
   * open: empty ring (still to fill).
   * current: filled dot (the slice that's up first).
   * covered: ring with a check (a head start covers it).
   */
  mark?: 'open' | 'current' | 'covered'
  /** Optional bar under the date, usually a sm ProgressBar. */
  progress?: ReactNode
}

export type SliceTimelineProps = {
  /** What the list is, read out before it: "Weekly slices". */
  label: string
  items: SliceTimelineItem[]
  className?: string
}

const markLabel = { open: '', current: ' (up first)', covered: ' (covered)' } as const

/**
 * A split bill's weekly slices as a short vertical timeline: a mark, the
 * slice name and due date, and its amount. A line joins each mark to the next.
 */
export function SliceTimeline({ label, items, className }: SliceTimelineProps) {
  return (
    <ol aria-label={label} className={cx('flex flex-col gap-4', className)}>
      {items.map((item, i) => {
        const mark = item.mark ?? 'open'
        const last = i === items.length - 1
        return (
          <li key={item.id} className="relative flex min-h-11 items-start gap-4">
            {last ? null : <span aria-hidden="true" className="absolute top-7 -bottom-4 left-3 w-0.5 -translate-x-1/2 bg-border" />}
            <SliceMark mark={mark} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-body font-semibold text-foreground">
                  {item.title}
                  <span className="sr-only">{markLabel[mark]}</span>
                </span>
                <span className="font-display text-control font-semibold text-foreground">{item.amount}</span>
              </span>
              <span className="text-meta text-muted-foreground">
                {item.due}
                {item.late ? (
                  <>
                    {' · '}
                    <span className="font-semibold italic">{item.late}</span>
                  </>
                ) : null}
              </span>
              {item.progress ? <span className="mt-2 block">{item.progress}</span> : null}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function SliceMark({ mark }: { mark: 'open' | 'current' | 'covered' }) {
  if (mark === 'current') {
    return <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center"><span className="size-3 rounded-full bg-primary" /></span>
  }
  if (mark === 'covered') {
    return (
      <span
        aria-hidden="true"
        className="flex size-6 shrink-0 items-center justify-center text-soft-foreground"
      >
        <Icon name="check" size={16} strokeWidth={3} />
      </span>
    )
  }
  return <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center"><span className="size-2 rounded-full bg-info" /></span>
}
