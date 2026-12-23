import { FundedMark, SliceRow } from '@/ds'
import type { TargetDetails } from '@/lib/api'
import { copy, exact, sliceDate } from '../copy'

/** A split bill's weekly slices. Tap one for its own page. */
export function Slices({ details, onOpen }: { details: TargetDetails; onOpen: (sliceId: string) => void }) {
  const { slices = [], current_index } = details.plan
  return (
    <section aria-labelledby="slices" className="mt-8">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="slices" className="m-0 font-display text-title-sm font-semibold">
          {copy.slices.title}
        </h2>
        <span className="text-meta text-muted-foreground">{copy.slices.hint}</span>
      </div>
      <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
        {slices.map((s, i) => {
          const funded = s.status === 'funded'
          const current = i === current_index && !funded && s.status !== 'rolled_over'
          const plain = !funded && !current && s.status !== 'rolled_over'
          const name = `Slice ${s.slice_number}`
          return (
            <li key={s.id}>
              <SliceRow
                title={plain ? name : `${name} · ${sliceDate(s)}`}
                aside={funded ? <FundedMark /> : current ? copy.slices.upNext : plain ? sliceDate(s) : copy.slices.rolledOver}
                current={current}
                funded={funded}
                savedCents={s.credited_cents ?? 0}
                goalCents={s.goal_cents ?? 0}
                amounts={`${exact(s.credited_cents ?? 0)} / ${exact(s.goal_cents ?? 0)}`}
                onClick={() => s.id && onOpen(s.id)}
              />
            </li>
          )
        })}
      </ul>
    </section>
  )
}
