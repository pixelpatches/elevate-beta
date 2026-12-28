// Insights' words, from the signed-off mocks (round 3). Numbers come from the
// API ready to show; this file only picks words and formats.

import type { DepositPeriod, Insights } from '@/lib/api'
import { dayRange, monthAbbr, monthDay, monthName, monthOf } from '@/lib/dates'
import { formatCents, formatDollars } from '@/lib/money'
import { coverWords, fundedMonths, paceCovered, paceNeeded } from '@/lib/words'

export const AUTOMATIC = 'auto'
export const ALL = 'all'

export const copy = {
  title: 'Insights',
  back: 'Back',
  loading: 'Loading Insights',
  offline: { title: 'You’re offline.', body: (time: string) => `Showing Insights as of ${time}. Changing it needs a connection.` },
  offlineEmpty: 'Insights loads once you’re back online.',
  offlineToast: (what: string) => `${what} needs a connection. We’ll be ready when you’re back online.`,
  loadFailed: 'Insights didn’t load.',
  loadFailedBody: 'Your money is fine. Try again in a moment.',
  retry: 'Try again',
  monthFailed: 'The month didn’t change. Try again.',
  through: 'Through',
  forecast: {
    title: 'Forecast',
    accounts: 'Accounts',
    accountsFoot: 'Turning one off leaves out its money that isn’t in a target. Its bills still count.',
    noDeposits: 'Log a deposit to see whether your pace gets you there.',
    addFunds: 'Add funds',
    funded: 'Nothing left to cover',
    free: 'Not in a target yet',
    missing: 'Missing from accounts',
    expected: 'Expected income',
    estimate: 'Estimate',
    have: 'Money you have now',
    runsOut: 'Today’s money runs out',
    spare: 'To spare',
    short: 'Short',
  },
  deposits: {
    title: 'Your deposits',
    show: 'Show',
    showFoot: 'Your pace above always uses the last 4 weeks.',
    source: 'Source',
    all: 'All sources',
    noSource: 'No source',
    empty: 'Nothing came in during this time.',
  },
}

/** "Feb 1", or "today". */
const dayWords = (on: string, today: string) => (on === today ? 'today' : monthDay(on))

export function monthMenu(i: Insights) {
  return {
    display: monthName(i.month),
    selected: i.picked ? i.month : AUTOMATIC,
    options: [
      { value: AUTOMATIC, label: 'Automatic', meta: 'The next month that needs money' },
      ...i.months.map((m) => ({
        value: m.month,
        label: monthName(m.month),
        meta: m.to_go_cents === 0 ? 'Fully funded' : `${formatDollars(m.dollars.to_go)} to go · ${formatDollars(m.dollars.needed_per_day)}/day`,
      })),
    ],
    foot: i.automatic_on ? `Goes back to Automatic on ${monthDay(i.automatic_on)}.` : undefined,
  }
}

export function paceWords(i: Insights) {
  const covered = i.pace.needed_per_day_cents === 0
  return {
    actual: 'Your pace, last 4 weeks',
    actualWords: i.has_deposits ? undefined : 'Log a deposit to see it',
    needed: paceNeeded(i.month),
    neededWords: covered ? paceCovered : undefined,
    note: covered ? fundedMonths(i.funded_months) : undefined,
    /** Nothing to compare before the first deposit, or once nothing is needed. */
    hasBar: !covered && i.has_deposits,
    bar: `${formatDollars(i.pace.dollars.actual_per_day)} a day; ${formatDollars(i.pace.dollars.needed_per_day)} needed`,
  }
}

/** Home's offer, plus what it does here: "Pace needed drops to $31.", or that nothing is left. */
export function coverRow(i: Insights) {
  if (!i.cover) return undefined
  const words = coverWords(i.cover)
  const after = i.cover_pace_dollars
  if (after === null) return words
  return { ...words, meta: `${words.meta} ${after === 0 ? `That funds everything through ${monthName(i.month)}.` : `Pace needed drops to ${formatDollars(after)}.`}` }
}

export function accountsMenu(i: Insights) {
  const all = i.forecast.accounts
  const on = all.filter((a) => a.counted)
  return {
    display: on.length === all.length ? 'All' : on.length === 0 ? 'None' : on.length === 1 ? (on[0]?.name ?? '') : `${on.length} of ${all.length}`,
    selected: on.map((a) => a.account_id),
    options: all.map((a) => ({ value: a.account_id, label: a.name, meta: a.free_cents === 0 ? 'Nothing spare' : `${formatCents(a.free_cents)} not in a target` })),
  }
}

/** The forecast in words. "Covered" is only ever about money that's already there (D122). */
export function verdict(i: Insights): { title: string; body: string } {
  const f = i.forecast
  const month = monthName(i.month)
  if (f.status === 'funded') {
    const next = i.months.find((m) => m.month > i.month)
    return { title: copy.forecast.funded, body: `Every bill through ${monthDay(f.ends_on)} has its money.${next ? ` Pick ${monthName(next.month)} to look further.` : ''}` }
  }
  if (f.status === 'covered') return { title: `Covered through ${month}`, body: 'The money you have now is enough.' }
  const title = `${formatDollars(f.short_dollars)} short for ${month}`
  const w = f.with_income
  if (!w) return { title, body: copy.forecast.noDeposits }
  const day = dayWords(w.on, i.today)
  const pace = `At ${formatDollars(i.pace.dollars.actual_per_day)}/day, you’d`
  return { title, body: w.in_time ? `${pace} have it in time.` : `${pace} still be ${formatDollars(w.short_dollars)} short ${day === 'today' ? day : `on ${day}`}.` }
}

/** The date to look at: still short with income, else where today's money runs out, else the end. */
export function chartMark(i: Insights) {
  const f = i.forecast
  const w = f.with_income
  const on = w && !w.in_time ? w.on : (f.runs_out_on ?? f.ends_on)
  const short = f.status === 'short'
  return {
    on,
    // On the step it can't reach when short, on the money when not.
    cents: short ? (f.points.find((p) => p.on === on)?.due_cents ?? f.bills_cents) : f.have_cents,
    short: w ? !w.in_time : short,
    label: !short ? `${formatDollars(f.spare_dollars)} to spare` : w && !w.in_time ? `Short ${formatDollars(w.short_dollars)}` : copy.forecast.runsOut,
    date: on === i.today ? 'Today' : monthDay(on),
  }
}

export const keepUp = (i: Insights) => `If you keep up ${formatDollars(i.pace.dollars.actual_per_day)}/day`
/** "To spare on Feb 28", "Short today". */
export const resultOn = (cents: number, on: string, today: string) =>
  `${cents < 0 ? copy.forecast.short : copy.forecast.spare} ${on === today ? 'today' : `on ${monthDay(on)}`}`
export const billsBy = (on: string) => `Bills due by ${monthDay(on)}`

const periods: Record<DepositPeriod, { display: string; label: string; meta: string }> = {
  '4w': { display: '4 weeks', label: 'Last 4 weeks', meta: 'By week' },
  '3m': { display: '3 months', label: 'Last 3 months', meta: 'By month' },
  '6m': { display: '6 months', label: 'Last 6 months', meta: 'By month' },
  year: { display: 'This year', label: 'This year', meta: 'By month' },
}

export const periodName = (p: DepositPeriod) => periods[p].display
export const periodOptions = Object.entries(periods).map(([value, p]) => ({ value, label: p.label, meta: p.meta }))
export const isPeriod = (v: string): v is DepositPeriod => v in periods

export function sourcesMenu(d: Insights['deposits']) {
  const name = (s: { name: string }) => s.name || copy.deposits.noSource
  const shown = d.sources.find((s) => s.id === d.source)
  return {
    display: shown ? name(shown) : 'All',
    selected: shown?.id ?? ALL,
    options: [{ value: ALL, label: copy.deposits.all, meta: formatCents(d.all_sources_cents) }, ...d.sources.map((s) => ({ value: s.id, label: name(s), meta: formatCents(s.total_cents) }))],
  }
}

export function depositWords(d: Insights['deposits']) {
  const by = d.show === '4w' ? 'by week' : 'by month'
  return {
    total: `${formatCents(d.total_cents)} deposited.`,
    per: `Per day, ${by}:`,
    chart: `Deposits per day, ${by}`,
    bars: d.bars.map((b) => ({
      id: b.from,
      label: d.show === '4w' ? dayRange(b.from, b.to) : monthAbbr(monthOf(b.from)),
      amount: b.per_day_cents,
      value: formatDollars(b.per_day_dollars),
    })),
  }
}

export const neededLine = (i: Insights) => ({ amount: i.pace.needed_per_day_cents, label: `${formatDollars(i.pace.dollars.needed_per_day)} needed` })
