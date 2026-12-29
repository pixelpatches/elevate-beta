import { weekdayMonthDay } from '@/lib/dates'
import type { RepeatsChoice } from '@/lib/repeats'

// Dates from the API are YYYY-MM-DD days. Format them as UTC midnights so a
// time zone never shifts the day.
const at = (iso: string) => new Date(`${iso}T00:00:00Z`)
const dueShort = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

/** "Due Fri, Jan 15", with the year for a yearly bill. */
export const dueOn = (iso: string, withYear = false) => `Due ${weekdayMonthDay(iso, withYear)}`
/** "due Jan 15" (inside a meta line) */
export const dueShortOn = (iso: string) => `due ${dueShort.format(at(iso))}`

/** The browser's time zone, for the household (D106). */
export const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York'

/** What the steps of a new target collect. */
export type TargetDraft = { name: string; amountText: string; dueOn: string | null; repeats: RepeatsChoice; accountId: string | null }
export const emptyDraft: TargetDraft = { name: '', amountText: '', dueOn: null, repeats: 'once', accountId: null }

/** "1 day late", "2 days late" */
export const daysLate = (daysLeft: number) => `${-daysLeft} ${daysLeft === -1 ? 'day' : 'days'} late`
