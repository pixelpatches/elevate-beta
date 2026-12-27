import { useRef, type PointerEvent, type ReactNode } from 'react'
import { BlockBar, Button, DatedList, EmptyState, Gauge, InlineMessage, MonthSwitcher, PaceCard, TargetCard, useDelayedFlag, type DatedListItem } from '@/ds'
import type { Month, MonthItem } from '@/lib/api'
import { addMonths, dayOfMonth, monthAbbr, monthName, monthOf, monthTitle, weekdayMonthDay, weekdayOf } from '@/lib/dates'
import { formatDollars } from '@/lib/money'
import type { MonthState } from '../hooks/useMonth'
import { cardWords, emptyWords, laterBillLine, listTitle, monthGauge, monthHeadline, monthStatus, offlineEmpty, paceLabels, plannedNote, rowAmount, rowDetail } from '../monthCopy'
import { HomeFailed } from './HomeFailed'
import { MonthSkeleton } from './MonthSkeleton'

export type OpenTarget = (targetId: string, wholeBill?: boolean) => void

export type MonthViewProps = {
  month: MonthState
  offline: ReactNode
  onOpen: OpenTarget
  /** Shows another month ("2027-02"); without one, this month. */
  onShow: (month?: string) => void
}

/** How far a finger moves sideways before the gauge changes the month. */
const SWIPE_PX = 48

/**
 * Home's Month view (Phase 7 boards): one calendar month with the same gauge
 * and pace as the week. This month shows what still needs money; a past month
 * is a look back; a future one is a plan. The month name and arrows never wait
 * for the numbers.
 */
export function MonthView({ month, offline, onOpen, onShow }: MonthViewProps) {
  const { data, shown, thisMonth, previous, next } = month
  const waiting = !data && !month.isError && !month.isPaused
  const showBones = useDelayedFlag(waiting)
  const start = useRef<{ x: number; y: number } | null>(null)
  const show = (m: string) => onShow(m === thisMonth ? undefined : m)

  const onUp = (e: PointerEvent) => {
    const from = start.current
    start.current = null
    if (!from) return
    const dx = e.clientX - from.x
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(e.clientY - from.y)) return
    const to = dx < 0 ? next : previous
    if (to) show(to)
  }

  const switcher = shown ? (
    <MonthSwitcher month={monthTitle(shown)} onPrevious={previous ? () => show(previous) : undefined} onNext={next ? () => show(next) : undefined} />
  ) : null

  if (!data) {
    if (month.isPaused) {
      return (
        <div className="flex flex-col gap-5">
          {switcher}
          <InlineMessage tone="offline" layout="banner" title="You’re offline.">
            {offlineEmpty}
          </InlineMessage>
        </div>
      )
    }
    if (month.isError) {
      return (
        <div className="flex flex-col gap-5">
          {switcher}
          <HomeFailed what="this month" heading="Still to come" onRetry={() => void month.refetch()} retrying={month.isFetching} />
        </div>
      )
    }
    return <MonthSkeleton label={shown ? `Loading ${monthName(shown)}` : 'Loading your month'} switcher={switcher} bones={showBones} />
  }

  const status = monthStatus(data)
  const gauge = monthGauge(data)
  const labels = paceLabels(data)
  const empty = data.items.length === 0
  const words = emptyWords(data)

  return (
    <div className="flex flex-col gap-5">
      <h1 className="m-0 font-display text-page font-semibold tracking-tight">{monthHeadline(data)}</h1>
      {offline}
      {switcher}
      {empty ? (
        <EmptyState title={words.title} className="mt-6">
          {words.body}
        </EmptyState>
      ) : (
        <>
          <section
            aria-label={`${monthName(data.month)}’s progress`}
            className="flex touch-pan-y flex-col items-center gap-2 select-none"
            onPointerDown={(e) => {
              start.current = { x: e.clientX, y: e.clientY }
            }}
            onPointerUp={onUp}
            onPointerCancel={() => {
              start.current = null
            }}
          >
            <Gauge
              madeCents={data.made_cents}
              neededCents={data.needed_cents}
              markCents={data.when === 'current' && !data.all_funded ? data.ideal_today_cents : undefined}
              funded={data.all_funded}
              {...gauge}
            />
            <p className="m-0 text-center text-meta text-balance text-muted-foreground">
              {status.lead ? <span className="text-body font-semibold text-foreground">{status.lead}</span> : null} {status.rest}
            </p>
          </section>
          <PaceCard
            className="mt-1"
            actual={formatDollars(data.pace.dollars?.actual_per_day ?? 0)}
            needed={formatDollars(data.pace.dollars?.needed_per_day ?? 0)}
            actualLabel={labels.actual}
            neededLabel={labels.needed}
            neededWords={labels.neededWords}
          />
          {data.when === 'current' ? <ThisMonth m={data} onOpen={onOpen} /> : <Listed title={listTitle(data)} items={data.items} m={data} onOpen={onOpen} />}
          {data.when === 'future' && data.items.some((it) => it.slices.some((s) => s.planned)) ? <PlannedNote /> : null}
        </>
      )}

      {data.planned.length > 0 ? (
        <>
          <Listed title="Repeats later this month" items={data.planned} m={data} onOpen={onOpen} />
          <PlannedNote />
        </>
      ) : null}
      {data.peek.length > 0 && next ? (
        <Listed
          title={`First week of ${monthName(next)}`}
          items={data.peek}
          m={data}
          onOpen={onOpen}
          action={
            <Button variant="text" className="shrink-0" onClick={() => show(addMonths(data.month, 1))}>
              See {monthName(next)}
            </Button>
          }
        />
      ) : null}
    </div>
  )
}

const PlannedNote = () => <p className="m-0 -mt-2 text-meta text-muted-foreground">{plannedNote}</p>

const itemKey = (it: MonthItem) => `${it.target_id ?? it.bill_id ?? it.name}-${it.due_on}`

/** Several slices open the whole bill; one opens just itself. A repeat that hasn't started has nothing to open. */
const opener = (it: MonthItem, onOpen: OpenTarget) => (it.target_id ? () => onOpen(it.target_id as string, it.slices.length > 1) : undefined)

type SectionProps = { title: string; items: MonthItem[]; m: Month; onOpen: OpenTarget; action?: ReactNode }

const toRow = (it: MonthItem, m: Month, onOpen: OpenTarget): DatedListItem => ({
  id: itemKey(it),
  day: dayOfMonth(it.due_on),
  weekday: weekdayOf(it.due_on),
  date: weekdayMonthDay(it.due_on),
  title: it.name,
  detail: rowDetail(it, m),
  amount: rowAmount(it),
  done: it.status === 'funded',
  onOpen: opener(it, onOpen),
})

function Listed({ title, items, m, onOpen, action }: SectionProps) {
  return (
    <section aria-label={title} className="mt-3 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-1">
        <h2 className="m-0 font-display text-title-sm font-semibold">{title}</h2>
        {action}
      </div>
      <DatedList label={title} items={items.map((it) => toRow(it, m, onOpen))} />
    </section>
  )
}

/** This month: a card for each name that still needs money, then the funded ones in one line. */
function ThisMonth({ m, onOpen }: { m: Month; onOpen: OpenTarget }) {
  const open = m.items.filter((it) => it.status !== 'funded')
  const funded = m.items.filter((it) => it.status === 'funded')
  if (open.length === 0) return <Listed title={listTitle(m)} items={funded} m={m} onOpen={onOpen} />
  return (
    <section aria-labelledby="still-to-come" className="mt-3 flex flex-col gap-4">
      <h2 id="still-to-come" className="m-0 font-display text-title-sm font-semibold">
        Still to come
      </h2>
      {open.map((it) => (
        <MonthCard key={itemKey(it)} it={it} month={m.month} onOpen={onOpen} />
      ))}
      {funded.length > 0 ? (
        <DatedList
          label={`Funded in ${monthName(m.month)}`}
          fold={{ label: `${funded.length} funded`, detail: funded.map((it) => it.name).join(', '), amount: formatDollars(m.funded_dollars) }}
          items={funded.map((it) => toRow(it, m, onOpen))}
        />
      ) : null}
    </section>
  )
}

function MonthCard({ it, month, onOpen }: { it: MonthItem; month: string; onOpen: OpenTarget }) {
  const saved = formatDollars(it.dollars.saved)
  const goal = formatDollars(it.dollars.goal)
  const later = laterBillLine(it)
  const many = it.slices.length > 1
  // Late from an earlier month: the month says more than the weekday.
  const label = monthOf(it.due_on) === month ? weekdayOf(it.due_on) : monthAbbr(monthOf(it.due_on))
  return (
    <TargetCard
      title={it.name}
      saved={saved}
      goal={goal}
      daysLeft={it.status === 'moved' ? undefined : it.days_left}
      date={{ day: dayOfMonth(it.due_on), label }}
      onOpen={opener(it, onOpen)}
      bar={
        <BlockBar
          blocks={it.blocks}
          slices={many ? it.slices.map((s) => ({ goalCents: s.goal_cents, creditedCents: s.credited_cents, funded: s.funded })) : undefined}
          goalCents={it.goal_cents}
          creditedCents={it.credited_cents}
          label={it.name}
          valueText={`${saved} of ${goal} saved`}
        />
      }
      {...cardWords(it)}
    >
      {later ? <p className="m-0 border-t border-border pt-3 text-meta text-soft-foreground">{later}</p> : null}
    </TargetCard>
  )
}
