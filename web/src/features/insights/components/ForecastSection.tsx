import type { ReactNode } from 'react'
import { Button, Card, cx, Dropdown, ForecastChart, Icon, Tag } from '@/ds'
import type { Insights } from '@/lib/api'
import { daysBetween, monthDay } from '@/lib/dates'
import { formatCents } from '@/lib/money'
import { accountsMenu, billsBy, chartMark, copy, keepUp, resultOn, verdict } from '../copy'

type ForecastSectionProps = {
  data: Insights
  /** Accounts left out right now, so a check box answers before the numbers do. */
  without: string[]
  /** New numbers are on their way. */
  busy: boolean
  onToggleAccount: (id: string) => void
  onAddFunds: () => void
}

/** Does today's money cover the month and, if not, does your pace make up the difference? */
export function ForecastSection({ data, without, busy, onToggleAccount, onAddFunds }: ForecastSectionProps) {
  const f = data.forecast
  const menu = accountsMenu({ ...data, forecast: { ...f, accounts: f.accounts.map((a) => ({ ...a, counted: !without.includes(a.account_id) })) } })
  const open = f.status !== 'funded'
  return (
    <section aria-labelledby="forecast" className="mt-3 flex flex-col gap-3">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
        <h2 id="forecast" className="m-0 font-display text-title-sm font-semibold">
          {copy.forecast.title}
        </h2>
        {open && f.accounts.length > 1 ? (
          <Dropdown multiple name={copy.forecast.accounts} display={menu.display} options={menu.options} selected={menu.selected} onSelect={onToggleAccount} foot={copy.forecast.accountsFoot} />
        ) : null}
      </div>
      {f.status === 'funded' ? <Funded data={data} /> : <Forecast data={data} busy={busy} onAddFunds={onAddFunds} />}
    </section>
  )
}

function Forecast({ data, busy, onAddFunds }: { data: Insights; busy: boolean; onAddFunds: () => void }) {
  const f = data.forecast
  const w = f.with_income
  const words = verdict(data)
  const { on, ...mark } = chartMark(data)
  const covered = f.status === 'covered'
  const tone = covered ? 'text-funded-soft' : w?.in_time ? 'text-foreground' : 'text-attention'
  return (
    <Card aria-busy={busy || undefined} className={cx(busy && 'opacity-60')}>
      <div aria-live="polite" className="flex flex-col gap-1">
        <p className={cx('m-0 flex items-center gap-2 text-body font-semibold', tone)}>
          {covered || !w?.in_time ? <Icon name={covered ? 'check' : 'alert'} size={18} strokeWidth={2.5} /> : null}
          {words.title}
        </p>
        <p className="m-0 text-meta text-muted-foreground">{words.body}</p>
      </div>
      {data.has_deposits ? null : (
        <Button variant="secondary" onClick={onAddFunds}>
          {copy.forecast.addFunds}
        </Button>
      )}
      <ForecastChart
        days={daysBetween(data.today, f.ends_on)}
        haveCents={f.have_cents}
        withIncomeCents={w ? f.have_at_end_cents : undefined}
        due={f.points.map((p) => ({ day: daysBetween(data.today, p.on), cents: p.due_cents }))}
        mark={{ ...mark, day: daysBetween(data.today, on) }}
        endLabel={monthDay(f.ends_on)}
        label={`${words.title}. ${mark.label}, ${mark.date}.`}
      />
      <dl className="m-0 flex flex-col gap-2 border-t border-border pt-4">
        <Row label={copy.forecast.free} value={formatCents(f.free_cents)} />
        {f.missing_cents > 0 ? <Row label={copy.forecast.missing} value={formatCents(-f.missing_cents)} /> : null}
        <Row label={billsBy(f.ends_on)} value={formatCents(-f.bills_cents)} />
        <Row total label={covered ? copy.forecast.spare : copy.forecast.short} value={formatCents(Math.abs(f.spare_cents))} />
      </dl>
      {w ? (
        <div className="border-t border-border pt-4">
          <h3 className="m-0 text-meta font-normal text-muted-foreground">{keepUp(data)}</h3>
          <dl className="m-0 mt-2 flex flex-col gap-2">
            {/* An earlier date has its own bills, so it adds up from the start. */}
            {w.on === f.ends_on ? null : <Row label={copy.forecast.have} value={formatCents(f.have_cents)} />}
            <Row label={copy.forecast.expected} tag={<Tag>{copy.forecast.estimate}</Tag>} value={formatCents(w.expected_cents, { signed: true })} />
            {w.on === f.ends_on ? null : <Row label={billsBy(w.on)} value={formatCents(-w.due_cents)} />}
            <Row total label={resultOn(w.spare_cents, w.on, data.today)} value={formatCents(Math.abs(w.spare_cents))} />
          </dl>
        </div>
      ) : null}
    </Card>
  )
}

function Row({ label, value, tag, total = false }: { label: string; value: string; tag?: ReactNode; total?: boolean }) {
  return (
    <div className={cx('flex items-center justify-between gap-2 text-body', total && 'border-t border-border pt-2 font-semibold')}>
      <dt className={cx('flex flex-wrap items-center gap-x-2', !total && 'text-muted-foreground')}>
        {label}
        {tag}
      </dt>
      <dd className={cx('m-0 tabular-nums', !total && 'font-medium')}>{value}</dd>
    </div>
  )
}

function Funded({ data }: { data: Insights }) {
  const words = verdict(data)
  return (
    <Card tone="funded">
      <div className="flex flex-col gap-1">
        <p className="m-0 flex items-center gap-2 text-body font-semibold">
          <Icon name="check" size={18} strokeWidth={2.5} />
          {words.title}
        </p>
        <p className="m-0 text-meta text-soft-foreground">{words.body}</p>
      </div>
    </Card>
  )
}
