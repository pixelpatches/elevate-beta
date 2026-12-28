import type { ReactNode } from 'react'
import { Button, Card, cx, Dropdown, ForecastChart, Icon, Tag } from '@/ds'
import type { Insights } from '@/lib/api'
import { daysBetween, monthDay } from '@/lib/dates'
import { formatCents } from '@/lib/money'
import { accountsMenu, addsUp, billsBy, chartMark, copy, verdict } from '../copy'

type ForecastSectionProps = {
  data: Insights
  /** Accounts left out right now, so a check box answers before the numbers do. */
  without: string[]
  /** New numbers are on their way. */
  busy: boolean
  onToggleAccount: (id: string) => void
  onAddFunds: () => void
}

/** Will the money be there by every due date through the month? */
export function ForecastSection({ data, without, busy, onToggleAccount, onAddFunds }: ForecastSectionProps) {
  const f = data.forecast
  const menu = accountsMenu({ ...data, forecast: { ...f, accounts: f.accounts.map((a) => ({ ...a, counted: !without.includes(a.account_id) })) } })
  const open = f.status === 'covered' || f.status === 'short'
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
      {f.status === 'funded' ? <Funded data={data} /> : f.status === 'no_deposits' ? <NoForecast data={data} onAddFunds={onAddFunds} /> : <Forecast data={data} busy={busy} />}
    </section>
  )
}

function Forecast({ data, busy }: { data: Insights; busy: boolean }) {
  const f = data.forecast
  const c = f.closest
  const words = verdict(data)
  const mark = chartMark(data)
  const short = f.status === 'short'
  if (!c || !mark) return null
  return (
    <Card aria-busy={busy || undefined} className={cx(busy && 'opacity-60')}>
      <div aria-live="polite" className="flex flex-col gap-1">
        <p className={cx('m-0 flex items-center gap-2 text-body font-semibold', short ? 'text-attention' : 'text-funded-soft')}>
          <Icon name={short ? 'alert' : 'check'} size={18} strokeWidth={2.5} />
          {words.title}
        </p>
        <p className="m-0 text-meta text-muted-foreground">{words.body}</p>
      </div>
      <ForecastChart
        days={daysBetween(data.today, f.ends_on)}
        haveCents={[f.free_cents - f.missing_cents, f.have_at_end_cents]}
        due={f.points.map((p) => ({ day: daysBetween(data.today, p.on), cents: p.due_cents }))}
        mark={{ ...mark, day: daysBetween(data.today, c.on) }}
        endLabel={monthDay(f.ends_on)}
        label={`${words.title}. ${mark.label}, ${mark.date}.`}
      />
      <div className="border-t border-border pt-4">
        <h3 className="m-0 text-meta font-normal text-muted-foreground">{addsUp(c.on, data.today)}</h3>
        <dl className="m-0 mt-2 flex flex-col gap-2">
          <Row label={copy.forecast.free} value={formatCents(f.free_cents)} />
          {f.missing_cents > 0 ? <Row label={copy.forecast.missing} value={formatCents(-f.missing_cents)} /> : null}
          <Row label={copy.forecast.expected} tag={<Tag>{copy.forecast.estimate}</Tag>} value={formatCents(c.expected_cents, { signed: true })} />
          <Row label={copy.forecast.due} value={formatCents(-c.due_cents)} />
          <Row total label={short ? copy.forecast.short : copy.forecast.spare} value={formatCents(Math.abs(c.spare_cents))} />
        </dl>
      </div>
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

function NoForecast({ data, onAddFunds }: { data: Insights; onAddFunds: () => void }) {
  const { title, body, action } = copy.forecast.none
  return (
    <Card>
      <div className="flex flex-col gap-1">
        <p className="m-0 text-body font-semibold">{title}</p>
        <p className="m-0 text-meta text-muted-foreground">{body}</p>
      </div>
      <dl className="m-0 flex flex-col gap-2 border-t border-border pt-4">
        <Row label={billsBy(data.forecast.ends_on)} value={formatCents(data.forecast.bills_cents)} />
        <Row label={copy.forecast.free} value={formatCents(data.forecast.free_cents)} />
      </dl>
      <Button variant="secondary" onClick={onAddFunds}>
        {action}
      </Button>
    </Card>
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
