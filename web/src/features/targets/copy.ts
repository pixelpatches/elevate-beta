// Words for Target details, from the accepted Phase 5 boards (P5Target*,
// P5RemoveSheet, P5RemoveDone). Lines marked NEW weren't on a board; they're
// listed in the PR for Valmé. Exact cents everywhere on this page.

import type { EntryDetails, HistoryEntry, Slice, TargetDetails, TargetProgress } from '@/lib/api'
import { monthDay, weekdayMonthDay } from '@/lib/dates'
import { formatCents, formatDollars } from '@/lib/money'
import { fullNamesList, repeatsWords, sentence } from '@/lib/words'

export const exact = (cents: number) => formatCents(cents, { cents: 'always' })

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export const copy = {
  back: 'Back',
  openAccount: (account: string) => `Open ${account}`, // for screen readers
  deduct: 'Deduct',
  addFunds: 'Add funds',
  markPaid: 'Mark paid',
  markingPaid: 'Marking paid…', // NEW
  markPaidFailed: 'That didn’t save. Nothing changed.', // NEW
  retry: 'Try again',
  loadFailed: 'We couldn’t load this target.', // NEW
  loadFailedBody: 'Your money is safe; this is just the connection.',
  notFound: { title: 'That target isn’t here', body: 'It may have been removed on the other phone.', action: 'Back to Home' }, // NEW
  offline: { title: 'You’re offline.', body: 'Showing what we last loaded. Adding and deducting need a connection.' },
  offlineEmpty: 'We haven’t loaded this one yet. It’ll show up when you’re back online.', // NEW
  paidLeaves: (account: string) => `Its money leaves ${account}`,
  offlineToast: (what: string) => `${what} needs a connection. We’ll be ready when you’re back online.`,
  pace: { target: 'Your pace on this', bill: 'Your pace on this bill', needed: 'Pace to finish on time' },
  wholeBill: 'Whole bill', // NEW place: the way from one slice to its bill
  slices: { title: 'Slices', hint: 'Weekly, back from the due date', upNext: 'Up next', rolledOver: 'Rolled over' },
  rolledOver: 'This slice’s day passed. What was left moved to the slices after it.', // NEW
  history: {
    title: 'History',
    entries: (n: number) => count(n, 'entry', 'entries'),
    all: (n: number) => `See all ${n}`, // NEW
    empty: 'Nothing here yet. The first time you add funds, it shows up here.', // NEW
    carriedIn: (cents: number) => `Plus ${exact(cents)} extra from another slice.`, // NEW
  },
  sheet: {
    loading: 'This entry', // NEW
    hint: 'For entries that were a mistake. Spent money? Use Deduct.',
    failed: 'Couldn’t remove it. Nothing changed.', // NEW
    loadFailed: 'Couldn’t load this entry.', // NEW
    removing: 'Removing…',
    locked: 'Some of it was already deducted', // NEW
    lockedNote: 'Removing this would leave a target below $0. Remove the deduct that came after it first.', // NEW
    offline: 'Removing needs a connection', // NEW
  },
}

/** Beside the account name, slices first: "4 weekly slices · repeats monthly", "Slice 2 of 4 · repeats monthly", "Repeats monthly". Empty for a one-time bill in one piece. */
export function scheduleLine(t: TargetDetails): string {
  const repeats = repeatsWords(t.repeats)
  const slices = t.plan.slices?.length ?? 1
  if (slices <= 1) return repeats
  const split = t.view === 'bill' ? `${slices} weekly slices` : `Slice ${t.slice.slice_number} of ${slices}`
  return [split, repeats.toLowerCase()].filter(Boolean).join(' · ')
}

/**
 * "Due in 14 days (Sat, Jan 9)" in three parts, so the days can stand out.
 * Also "Due today (…)", "Due yesterday (…)" and "3 days late (…)". A yearly
 * bill's date has its year: "(Sat, Jan 9, 2027)".
 */
export function dueWords(t: Pick<TargetDetails, 'progress' | 'repeats' | 'paid'>): { lead: string; days: string; date: string } {
  const { due_on, days_left: d, status } = t.progress
  const day = weekdayMonthDay(due_on, t.repeats?.unit === 'year')
  const date = ` (${day})`
  if (status === 'rolled_over') return { lead: `Due ${day}`, days: '', date: '' }
  if (d > 1) return { lead: 'Due in ', days: count(d, 'day'), date }
  if (d >= 0) return { lead: 'Due ', days: d === 0 ? 'today' : 'tomorrow', date }
  if (status === 'late' && !t.paid) return { lead: '', days: `${count(-d, 'day')} late`, date }
  return { lead: 'Due ', days: d === -1 ? 'yesterday' : `${count(-d, 'day')} ago`, date }
}

/** The words next to the bar, in two parts so the amount can stand out. */
export function markWords(p: TargetProgress): { strong: string; rest: string } | null {
  if (p.status === 'funded' || p.status === 'rolled_over' || p.status === 'late') return null
  if (p.standing === 'on_pace') return { strong: 'Right on pace', rest: '' }
  if (p.standing === 'ahead') return { strong: `+${formatDollars(p.dollars.to_todays_mark)}`, rest: ' past today’s mark' }
  return { strong: formatDollars(p.dollars.to_todays_mark), rest: ' to today’s mark' }
}

/** Next to the check once funded: "Funded Dec 22", "Funded Dec 22 · Paid Dec 24". */
export function fundedLabel(t: TargetDetails): string {
  const funded = t.funded_on ? `Funded ${monthDay(t.funded_on)}` : 'Funded'
  return t.paid ? `${funded} · Paid ${monthDay(t.paid.on)}` : funded
}

/** Paid before it was fully funded: "Paid, $40 short". */
export const paidShort = (shortCents: number) => `Paid, ${formatCents(shortCents)} short`

/** "Done with a week to spare." */
export function doneLine(days: number): string {
  if (days < 0) return 'Done. A little late still counts.' // NEW
  if (days === 0) return 'Done right on time.' // NEW
  if (days === 1) return 'Done with a day to spare.'
  if (days === 7) return 'Done with a week to spare.'
  if (days % 7 === 0) return `Done with ${days / 7} weeks to spare.`
  return `Done with ${days} days to spare.`
}

export const sliceDate = (s: Slice) => weekdayMonthDay(s.due_on ?? '')

const slicesWords = (n: number[]) => (n.length === 0 ? '' : n.length === 1 ? `slice ${n[0]}` : `slices ${n.slice(0, -1).join(', ')} and ${n.at(-1)}`)

/** What a history row says: title, then "Dec 12 · part of $420 · slice 1". */
export function historyWords(e: HistoryEntry, t: TargetDetails) {
  const slices = t.view === 'bill' ? slicesWords(e.slice_numbers) : ''
  const date = monthDay(e.on)
  const amount = formatCents(e.change_cents, { cents: 'always', signed: true })
  const funded = e.funded_it ? 'funded it' : ''
  const line = (...parts: string[]) => parts.filter(Boolean).join(' · ')
  if (e.kind === 'paid') return { icon: 'banknote' as const, title: 'Paid', meta: `${date} · left ${t.account_name}`, amount }
  if (e.starting) return { icon: 'target' as const, title: 'Starting amount', meta: line(date, 'when you set it up', slices, funded), amount }
  if (e.kind === 'deduct') return { icon: 'minus' as const, title: e.note ? sentence(e.note) : 'Deduct', meta: line(date, t.account_name, slices), amount }
  const part = e.amount_cents !== e.change_cents ? `part of ${formatCents(e.amount_cents)}` : ''
  return { icon: 'plus' as const, title: e.source || (e.from_account ? `From ${e.from_account}` : e.from_adjustment ? 'Adjustment' : 'Added funds'), meta: line(date, part, slices, funded), amount }
}

type EntryLike = Pick<EntryDetails, 'kind' | 'starting' | 'source' | 'note' | 'on' | 'amount_cents' | 'from_account'>

/** The entry sheet's small line: "Added Sat, Dec 12 · Paycheck". */
export function entryEyebrow(e: Omit<EntryLike, 'amount_cents'>): string {
  const day = weekdayMonthDay(e.on)
  if (e.starting) return `Set aside ${day} · Starting amount` // NEW
  if (e.kind === 'deduct') return `Deducted ${day}` // NEW
  return [`Added ${day}`, e.source ?? (e.from_account ? `From ${e.from_account}` : undefined)].filter(Boolean).join(' · ')
}

/** "Removing it takes it off all 3 targets:" */
export function removeIntro(e: EntryLike, targets: number): string {
  if (e.kind === 'deduct') return targets === 1 ? 'Removing it puts the money back:' : `Removing it puts the money back on all ${targets} targets:` // NEW
  if (targets === 1) return 'Removing it takes it off this target:' // NEW
  return targets === 2 ? 'Removing it takes it off both targets:' : `Removing it takes it off all ${targets} targets:`
}

export const removeLabel = (e: EntryLike) => `Remove ${formatCents(e.amount_cents)} entry`

/** Setup's source chips read as plain words; a name someone typed keeps its own capitals. */
const COMMON_SOURCES = new Set(['Paycheck', 'Side gig', 'Refund', 'Gift', 'Bonus'])

function entryNoun(e: EntryLike): string {
  if (e.starting) return 'starting amount'
  if (e.kind === 'deduct') return 'deduct'
  if (!e.source) return 'entry'
  return COMMON_SOURCES.has(e.source) ? e.source.toLowerCase() : `${e.source} entry`
}

/** "Removed the $420 paycheck." / "Off Mortgage, Geico and Xfinity." and what Undo says. */
export function removedToast(e: EntryLike, targets: string[]) {
  const what = `the ${formatCents(e.amount_cents)} ${entryNoun(e)}`
  const names = fullNamesList([...new Set(targets)])
  return {
    message: `Removed ${what}.`,
    detail: e.kind === 'deduct' ? `Back on ${names}.` : `Off ${names}.`,
    undone: { message: `Undone. ${what[0].toUpperCase()}${what.slice(1)} is back.`, detail: 'Back to where you were.' }, // NEW
  }
}
