import type { ReactNode } from 'react'
import { cx } from '../../utils/cx'

export type SummaryBoxProps = {
  /** Label and value pairs: "From · Paycheck", "This week after · $1,255 of $1,255 · all funded". */
  rows: Array<{ label: string; value: ReactNode }>
  className?: string
}

/** A quiet dashed box of facts at the end of a preview step. */
export function SummaryBox({ rows, className }: SummaryBoxProps) {
  return (
    <dl className={cx('m-0 flex flex-col gap-2 rounded-md border border-dashed border-input p-4 text-small', className)}>
      {rows.map((r) => (
        <div key={r.label} className="flex justify-between gap-4">
          <dt className="text-muted-foreground">{r.label}</dt>
          <dd className="m-0 text-right">{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}
