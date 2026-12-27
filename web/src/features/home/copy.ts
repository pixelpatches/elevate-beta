// Home's words. Rules: headline D111, line under the gauge D112, the rest
// from the signed-off Phase 3 Home boards. Numbers come from the API already
// rounded (`dollars`); this file only picks words and formats.

import type { CoverOffer, Home, HomeCard, PaidQuestion } from '@/lib/api'
import { monthDay, monthName, weekdayNameOf } from '@/lib/dates'
import { formatCents, formatDollars } from '@/lib/money'
import { fullNamesList, paceCovered, paceNeeded, paceThrough } from '@/lib/words'

export type HomeMode = 'empty' | 'quiet' | 'week'

/** Which layout Home uses: no targets at all, nothing due this week, or a normal week. */
export function homeMode(home: Home): HomeMode {
  const comingUp = home.coming_up ?? []
  if (comingUp.length === 0 && (home.shelf ?? []).length === 0 && (home.next_week ?? []).length === 0 && (home.funded_later ?? []).length === 0 && (home.paid_questions ?? []).length === 0) return 'empty'
  if (!comingUp.some((c) => c.priority !== 'flagged')) return 'quiet'
  return 'week'
}

/** Nothing logged yet: only setup's starting amounts so far. */
export const isFresh = (home: Home) => home.last_add_cents === null || home.last_add_cents === undefined

/** D111, first match wins. */
export function headline(home: Home, firstWin: boolean): string {
  const mode = homeMode(home)
  if (mode === 'empty') return 'A clean slate'
  if (isFresh(home)) return 'Fresh start. Let’s fill some blocks.'
  if (firstWin) return 'First one down!'
  if (home.all_funded) return 'You’re clear this week'
  if (mode === 'quiet') return 'Quiet week. Nice.'
  if (home.week?.standing === 'behind') return 'A little behind. Totally catchable.'
  return 'Runway looks clear-ish'
}

export const weekLabel = (home: Home) => `Week of ${monthDay(home.week?.starts_on ?? home.today ?? '')}`

/** The last due day this week, for "by Friday". */
function lastDueDay(home: Home): string | null {
  const due = (home.coming_up ?? []).filter((c) => c.priority !== 'flagged' && c.due_on).map((c) => c.due_on as string)
  if (due.length === 0) return null
  return weekdayNameOf(due.sort().at(-1) as string)
}

/** The line under the gauge (D112), plus the signed-off fresh and all-funded lines. What's left comes first, so it can stand out. */
export function statusWords(home: Home): { toGo?: string; rest: string } {
  const w = home.week
  const d = w?.dollars
  if (home.all_funded) return { rest: 'Nothing left due this week. Go touch some grass.' }
  const toGo = formatDollars(d?.remaining ?? 0)
  if (isFresh(home)) {
    const by = lastDueDay(home)
    const lead =
      w?.standing === 'behind'
        ? `${formatDollars(d?.to_todays_mark ?? 0)} to today’s mark, ${toGo} ${by ? `by ${by}` : 'this week'}.`
        : `${toGo} to go ${by ? `by ${by}` : 'this week'}.`
    return { toGo: lead, rest: 'Nothing logged yet, and that’s fine.' }
  }
  return { toGo: `${toGo} to go this week.`, rest: standingPhrase(home) }
}

function standingPhrase(home: Home): string {
  switch (home.week?.standing) {
    case 'ahead':
      return 'Way ahead of today’s mark.'
    case 'behind':
      return `${formatDollars(home.week?.dollars?.to_todays_mark ?? 0)} to today’s mark.`
    default:
      return 'Right on pace.'
  }
}

/**
 * The pace card on Home. The week comes first, like the gauge above it, with
 * the month's pace as a note; once the week is funded the month is the main
 * number. The API says which (D164, D165).
 */
export function paceWords(home: Home) {
  const month = home.month_pace
  const forWeek = home.pace_for === 'week'
  const funded = month?.funded_months ?? []
  return {
    actual: 'Your pace, last 4 weeks',
    actualWords: isFresh(home) ? 'Log a deposit to see your pace' : undefined, // NEW
    needed: forWeek ? 'Pace needed this week' : paceNeeded(month?.through),
    neededWords: !forWeek && !month?.through ? paceCovered : undefined,
    /** "Through January: $45/day" */
    monthNote: forWeek && month?.through ? { through: paceThrough(month.through), pace: formatDollars(month.dollars.needed_per_day) } : undefined,
    /** "January is fully funded." Several months NEW. */
    fundedNote: !forWeek && month?.through && funded.length > 0 ? `${fullNamesList(funded.map(monthName))} ${funded.length === 1 ? 'is' : 'are'} fully funded.` : undefined,
  }
}

/** "$1,400 isn't in a target" / "Put $1,125 of it on January?" (D165). */
export const coverWords = (c: CoverOffer) => ({
  title: `${formatCents(c.free_cents)} isn’t in a target`,
  meta: `Put ${c.amount_cents < c.free_cents ? `${formatCents(c.amount_cents)} of it` : 'it'} on ${monthName(c.month)}?`,
})

/** The gauge as one sentence for screen readers. */
export function gaugeLabel(home: Home): string {
  const d = home.week?.dollars
  if (home.all_funded) return `All ${formatDollars(d?.needed ?? 0)} due this week is funded.`
  return `${formatDollars(d?.made ?? 0)} of ${formatDollars(d?.needed ?? 0)} set aside this week. ${standingPhrase(home)}`
}

/** "Mortgage · slice 1 of 4", or just the name. */
export const cardTitle = (c: HomeCard) => ((c.slice_count ?? 1) > 1 ? `${c.name} · slice ${c.slice_number} of ${c.slice_count}` : (c.name ?? ''))

/** "Mortgage slice 2" (shorter, for sentences). */
export const shortTitle = (c: HomeCard) => ((c.slice_count ?? 1) > 1 ? `${c.name} slice ${c.slice_number}` : (c.name ?? ''))

/** "Did Phone get paid?" and "Due yesterday · $260 in Checking" (D150). */
export function paidQuestionWords(q: PaidQuestion) {
  const when = q.days_late === 1 ? 'Due yesterday' : `Due ${q.days_late} days ago`
  const saved = q.funded ? formatCents(q.saved_cents) : `${formatCents(q.saved_cents)} of ${formatCents(q.total_cents)}`
  return { title: `Did ${q.name} get paid?`, detail: `${when} · ${saved} in ${q.account_name}` }
}

/** The line that folds away targets funded ahead of time (D130). */
export const fundedLaterLabel = (count: number) => `${count} more funded for later`

/** The line under a card's blocks, in two parts so what's left can stand out. */
export const cardFootnote = (c: HomeCard) => ({
  footnote: `${formatDollars(c.dollars?.to_next_block ?? 0)} to the next block`,
  toGo: `${formatDollars(c.dollars?.remaining ?? 0)} to go`,
})

/** "Next week's slices are first in line: Mortgage slice 2, $786 due Jan 1. Add funds will suggest it." */
export function headStartLine(next: HomeCard[]): string {
  const items = next.slice(0, 2).map((c) => `${shortTitle(c)}, ${formatDollars(c.dollars?.goal ?? 0)} due ${monthDay(c.due_on ?? '')}`)
  const more = next.length > 2 ? `, and ${next.length - 2} more` : ''
  return `Next week’s slices are first in line: ${items.join('; ')}${more}. Add funds will suggest it.`
}

const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']

/** "$205, three days early. Every funded target lands in See your wins." */
export function firstWinBody(c: HomeCard): string {
  const days = c.days_left ?? 0
  const when = days <= 0 ? 'right on time' : `${words[days] ?? days} ${days === 1 ? 'day' : 'days'} early`
  return `${formatDollars(c.dollars?.goal ?? 0)}, ${when}. Every funded target lands in See your wins.`
}
