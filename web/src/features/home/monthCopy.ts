// The Month view's words, from the Phase 7 boards (P7Month*). Lines marked NEW
// weren't on a board; they're listed in the PR for Valmé. Numbers come from
// the API already rounded.

import type { Month, MonthItem } from '@/lib/api'
import { byLabel, dayOfMonth, monthAbbr, monthDay, monthName, monthOf } from '@/lib/dates'
import { formatDollars } from '@/lib/money'
import { paceCovered, paceNeeded, repeatsWords } from '@/lib/words'

const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`
const daysUntil = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)

/** "18 days left" */
export function daysLeftWords(m: Month): string {
  const n = daysUntil(m.today, m.ends_on)
  return n === 0 ? `Last day of ${monthName(m.month)}` : `${count(n, 'day')} left` // "Last day" NEW
}

export function monthHeadline(m: Month): string {
  const name = monthName(m.month)
  if (m.items.length === 0) return m.when === 'past' ? `${name} was quiet` : `${name} is wide open` // "was quiet" NEW
  if (m.when === 'future') return `A peek at ${name}`
  if (m.all_funded) return `${name}, handled`
  if (m.when === 'past') return m.made_cents * 2 >= m.needed_cents ? `${name}, mostly handled` : `${name}, partly handled` // "partly" NEW
  return m.standing === 'behind' ? 'A little behind. Totally catchable.' : `${name} looks doable`
}

export function emptyWords(m: Month): { title: string; body: string } {
  const name = monthName(m.month)
  if (m.when === 'past') return { title: `Nothing was due in ${name}`, body: 'A free month. Those are nice.' } // NEW
  return { title: `Nothing due in ${name}`, body: 'A free month. Enjoy it.' }
}

/** The big number and the words around it. */
export function monthGauge(m: Month): { value: string; goal?: string; caption: string; label: string } {
  const name = monthName(m.month)
  const needed = formatDollars(m.dollars.needed)
  const made = formatDollars(m.dollars.made)
  if (m.all_funded) return { value: needed, caption: `all of ${name}, funded`, label: `All ${needed} due in ${name} is funded.` }
  if (m.when === 'future') return { value: needed, caption: `planned for ${name}`, label: `${needed} planned for ${name}.` }
  const status = monthStatus(m)
  return {
    value: made,
    goal: `of ${needed}`,
    caption: `due in ${name}`,
    label: `${made} of ${needed} set aside for ${name}. ${m.when === 'current' ? status.rest : ''}`.trim(),
  }
}

/** The line under the gauge. What's left comes first, so it can stand out. */
export function monthStatus(m: Month): { lead?: string; rest: string } {
  const tally = `${m.funded_count} of ${m.items.length} funded.`
  if (m.all_funded) return { lead: tally, rest: 'That’s a whole month handled.' }
  if (m.when === 'future') {
    const starts = `Starts in ${count(daysUntil(m.today, m.starts_on), 'day')}.`
    if (m.made_cents > 0) return { lead: `${formatDollars(m.dollars.made)} already set aside.`, rest: starts } // NEW
    return { rest: `${starts} No rush, just a look ahead.` }
  }
  if (m.when === 'past') {
    const left = `The last ${formatDollars(m.dollars.remaining)} moved on`
    return { lead: tally, rest: m.moved_to ? `${left} to ${monthName(m.moved_to)}.` : `${left}.` }
  }
  if (m.remaining_cents === 0) return { rest: 'Nothing left due this month.' } // NEW
  const toGo = `${formatDollars(m.dollars.remaining)} to go this month.`
  if (m.standing === 'ahead') return { lead: toGo, rest: 'Way ahead of today’s mark.' }
  if (m.standing === 'behind') return { lead: toGo, rest: `${formatDollars(m.dollars.to_todays_mark)} to today’s mark.` }
  return { lead: toGo, rest: 'Right on pace.' }
}

/** The needed pace names the month it covers, like Home's. A past month's is an average. */
export function paceLabels(m: Month): { actual: string; needed: string; neededWords?: string } {
  const name = monthName(m.month)
  if (m.when === 'past') return { actual: `Your pace in ${name}`, needed: 'Average it needed' } // NEW: "Average"
  return {
    actual: m.when === 'future' ? 'Your pace right now' : 'Your pace this month',
    needed: paceNeeded(m.pace_through),
    neededWords: m.pace_covered ? paceCovered : undefined,
  }
}

export function listTitle(m: Month): string {
  if (m.when === 'future') return 'What’s coming'
  return `What ${monthName(m.month)} held`
}

export const offlineEmpty = 'We haven’t loaded this month yet. It’ll show up when you’re back online.' // NEW

export const plannedNote = 'Repeating targets are planned at their last amount. Nothing to do yet.'

const daysWords = (days: number) => {
  if (days < 0) return `${count(-days, 'day')} late`
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  return `Due in ${days} days`
}

const movedWords = (it: MonthItem) => `${formatDollars(it.dollars.moved)} moved to ${it.moved_to ? monthName(it.moved_to) : 'later'}`

/** Under a card's bar, in two parts so what's left can stand out. */
export function cardWords(it: MonthItem): { footnote: string; toGo?: string } {
  if (it.status === 'moved') return { footnote: movedWords(it) }
  const [first] = it.slices
  if (it.slices.length > 1) {
    const when = it.days_left < 0 ? daysWords(it.days_left) : byLabel(it.due_on, it.days_left)
    return { footnote: `${it.slices_funded} of ${it.slices.length} slices funded`, toGo: `next ${formatDollars(it.dollars.next)} ${when}` }
  }
  const slice = first && first.slice_count > 1 ? `Slice ${first.slice_number} of ${first.slice_count}` : daysWords(it.days_left)
  return { footnote: slice, toGo: `${formatDollars(it.dollars.remaining)} to go` }
}

/** "The last 2 are a start on the Feb 15 bill." */
export function laterBillLine(it: MonthItem): string | null {
  const later = it.later_bill
  if (!later) return null
  const bill = `a start on the ${monthDay(later.due_on)} bill.`
  if (later.slices >= it.slices.length) return bill.replace('a start', 'A start') // NEW
  return later.slices === 1 ? `The last one is ${bill}` : `The last ${later.slices} are ${bill}`
}

/** A dated row's quiet line. */
export function rowDetail(it: MonthItem, m: Month): string | undefined {
  const [first] = it.slices
  const split = first !== undefined && first.slice_count > 1
  if (it.status === 'moved') return movedWords(it)
  if (m.when === 'past') {
    const late = it.days_late > 0 ? `funded ${count(it.days_late, 'day')} late` : 'on time'
    return capital(split ? `${count(it.slices.length, 'slice')} · ${late}` : late)
  }
  if (it.slices.length > 1) return `${it.slices.length} slices · ${dayList(it.slices.map((s) => s.due_on))}`
  if (split) return `Slice ${first.slice_number} of ${first.slice_count}`
  return it.repeats && m.when === 'future' ? repeatsWords(it.repeats) : undefined
}

/** "Feb 1, 8, 15, 22" */
const dayList = (dates: string[]) => `${monthAbbr(monthOf(dates[0]))} ${dates.map(dayOfMonth).join(', ')}`

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** "$205" once funded or not started, "$136 / $221" in between. */
export const rowAmount = (it: MonthItem) =>
  it.status === 'funded' || it.credited_cents === 0 ? (it.status === 'moved' ? `$0 / ${formatDollars(it.dollars.goal)}` : formatDollars(it.dollars.goal)) : `${formatDollars(it.dollars.saved)} / ${formatDollars(it.dollars.goal)}`
