import { MarkBar, PaceCard } from '@/ds'
import type { Insights } from '@/lib/api'
import { formatDollars } from '@/lib/money'
import { paceWords } from '../copy'

/** Your pace against the pace needed, and which bill sets it. */
export function PaceSection({ data }: { data: Insights }) {
  const w = paceWords(data)
  const { actual_per_day_cents: actual, needed_per_day_cents: needed } = data.pace
  return (
    <PaceCard
      actual={formatDollars(data.pace.dollars.actual_per_day)}
      actualLabel={w.actual}
      actualWords={w.actualWords}
      needed={formatDollars(data.pace.dollars.needed_per_day)}
      neededLabel={w.needed}
      neededWords={w.neededWords}
      bar={
        w.gap ? (
          // The bar ends a fifth past the higher pace, so neither sits on its edge.
          <MarkBar goalCents={Math.round(Math.max(actual, needed) * 1.2)} savedCents={actual} markCents={needed} label="Your pace" valueText={w.bar} />
        ) : undefined
      }
      note={
        w.gap || w.note ? (
          <>
            {w.gap ? <span className="text-body font-semibold text-foreground">{w.gap}</span> : null} {w.note}
          </>
        ) : undefined
      }
    />
  )
}
