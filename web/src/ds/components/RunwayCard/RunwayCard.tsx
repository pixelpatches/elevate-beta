import { ProgressBar } from '../ProgressBar/ProgressBar'
import { cx } from '../../utils/cx'

export type RunwayItem = {
  id: string
  /** "Geico" */
  title: string
  /** "$120" */
  saved: string
  /** "$194" */
  goal: string
  savedCents: number
  goalCents: number
  /** Days until it's due. */
  daysLeft: number
}

export type RunwayCardProps = {
  /** "Nothing due this week" */
  title: string
  /** "Here's what's coming. A head start now means a calmer week later." */
  description: string
  /** What's due in the next few weeks, soonest first. */
  items: RunwayItem[]
  className?: string
}

/**
 * Home on a quiet week (signed off: option D, short runway): nothing is due,
 * so the gauge steps aside for a short timeline of what's coming, each with
 * its day count.
 */
export function RunwayCard({ title, description, items, className }: RunwayCardProps) {
  return (
    <section aria-labelledby="runway-title" className={cx('flex flex-col gap-4 rounded-lg bg-card px-4 py-4', className)}>
      <div className="flex flex-col gap-1">
        <h2 id="runway-title" className="m-0 font-display text-title-sm font-semibold">
          {title}
        </h2>
        <p className="m-0 text-body text-soft-foreground">{description}</p>
      </div>
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {items.map((item, i) => {
          const days = `${Math.max(item.daysLeft, 0)} ${Math.max(item.daysLeft, 0) === 1 ? 'day' : 'days'}`
          return (
            <li key={item.id} className="relative flex items-start gap-3">
              {i < items.length - 1 ? <span aria-hidden="true" className="absolute top-11 -bottom-4 left-5 w-0.5 bg-secondary" /> : null}
              <span aria-hidden="true" className="flex w-11 shrink-0 flex-col items-center pt-0.5">
                <span className="font-display text-title-sm font-semibold">{Math.max(item.daysLeft, 0)}</span>
                <span className="text-meta text-muted-foreground">{days.split(' ')[1]}</span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
                <span className="flex justify-between gap-2 text-body">
                  <span className="font-semibold">
                    {item.title}
                    <span className="sr-only">, due in {days}</span>
                  </span>
                  <span className="font-medium whitespace-nowrap text-foreground tabular-nums">
                    {item.saved} <span className="font-normal text-muted-foreground">/ {item.goal}</span>
                  </span>
                </span>
                <ProgressBar size="sm" totalCents={item.goalCents} segments={[{ kind: 'progress', cents: item.savedCents }]} label={item.title} valueText={`${item.saved} of ${item.goal}`} />
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
