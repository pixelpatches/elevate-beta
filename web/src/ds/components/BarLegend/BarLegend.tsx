import { cx } from '../../utils/cx'

export type BarLegendProps = {
  /** One swatch per bar segment kind shown on the screen, in bar order. */
  items: Array<{ kind: 'progress' | 'adding' | 'removed'; label: string }>
  className?: string
}

const swatch = {
  progress: 'h-2 bg-progress',
  adding: 'h-2 bg-stripes-adding',
  removed: 'h-1 border border-dashed border-info',
} as const

/** The key under preview bars: "Already saved · Adding now" (or "Still saved · Deducted"). */
export function BarLegend({ items, className }: BarLegendProps) {
  return (
    <ul className={cx('m-0 flex list-none flex-wrap items-center gap-x-4 gap-y-2 p-0 text-meta text-muted-foreground', className)}>
      {items.map((it) => (
        <li key={it.kind} className="flex items-center gap-2">
          <span aria-hidden="true" className={cx('w-5 rounded-xs', swatch[it.kind])} />
          {it.label}
        </li>
      ))}
    </ul>
  )
}
