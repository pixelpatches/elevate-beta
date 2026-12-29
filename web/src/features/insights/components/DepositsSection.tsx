import { BarChart, Card, cx, Dropdown } from '@/ds'
import type { DepositPeriod, Insights } from '@/lib/api'
import { ALL, copy, depositWords, isPeriod, neededLine, periodName, periodOptions, sourcesMenu } from '../copy'

type DepositsSectionProps = {
  data: Insights
  /** The period asked for, so the pill answers before the numbers do. */
  show: DepositPeriod
  busy: boolean
  onShow: (show: DepositPeriod) => void
  onSource: (source: string | undefined) => void
}

/** What came in, per day, against the pace needed. */
export function DepositsSection({ data, show, busy, onShow, onSource }: DepositsSectionProps) {
  const d = data.deposits
  const sources = sourcesMenu(d)
  const words = depositWords(d)
  // One source alone doesn't have to meet the whole pace.
  const line = d.source === '' && data.pace.needed_per_day_cents > 0 ? neededLine(data) : undefined
  return (
    <section aria-labelledby="deposits" className="mt-3 flex flex-col gap-3">
      <h2 id="deposits" className="m-0 font-display text-title-sm font-semibold">
        {copy.deposits.title}
      </h2>
      <div className="flex flex-wrap gap-2">
        <Dropdown name={copy.deposits.show} display={periodName(show)} options={periodOptions} selected={[show]} onSelect={(v) => (isPeriod(v) ? onShow(v) : undefined)} foot={copy.deposits.showFoot} />
        {d.sources.length > 0 ? (
          <Dropdown name={copy.deposits.source} display={sources.display} options={sources.options} selected={[sources.selected]} onSelect={(v) => onSource(v === ALL ? undefined : v)} />
        ) : null}
      </div>
      <Card aria-busy={busy || undefined} className={cx(busy && 'opacity-60')}>
        {d.total_cents === 0 ? (
          <p className="m-0 text-body text-muted-foreground">{copy.deposits.empty}</p>
        ) : (
          <>
            <p className="m-0 text-body">
              <span className="font-semibold">{words.total}</span> <span className="text-muted-foreground">{words.per}</span>
            </p>
            <BarChart label={words.chart} bars={words.bars} line={line} />
          </>
        )}
      </Card>
    </section>
  )
}
