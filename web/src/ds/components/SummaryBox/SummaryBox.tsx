import type { ReactNode } from 'react'
import { cx } from '../../utils/cx'

export type SummaryBoxProps = {
  /** Label and value pairs: "From · Paycheck", "This week after · $1,255 of $1,255 · all funded". */
  rows: Array<{ label: string; value: ReactNode; /** The outcome: stronger, under a hairline. */ total?: boolean }>
  /** sunken = the page color, for a box inside a sheet. */
  tone?: 'raised' | 'sunken'
  className?: string
}

/** A quiet box of facts at the end of a preview step or in a sheet. */
export function SummaryBox({ rows, tone = 'raised', className }: SummaryBoxProps) {
  return (
    <dl className={cx('m-0 flex flex-col gap-2 rounded-md p-4 text-body', tone === 'raised' ? 'bg-card' : 'bg-background', className)}>
      {rows.map((r) => (
        <div key={r.label} className={cx('flex justify-between gap-2', r.total && 'border-t border-border pt-2 font-semibold')}>
          <dt className={r.total ? 'text-foreground' : 'shrink-0 text-muted-foreground'}>{r.label}</dt>
          <dd className={cx('m-0 text-right text-balance', r.total ? 'font-semibold' : 'font-medium')}>{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}
