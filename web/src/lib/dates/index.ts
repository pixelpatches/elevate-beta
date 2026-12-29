// Dates as the API sends them ("2026-12-20", household-local calendar days).
// Only wording here; the API decides what's due, late or this week.

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' })

/** "Sun" for "2026-12-20". The date is a calendar day, so it's read as UTC to avoid shifting. */
export function weekdayOf(date: string): string {
  return weekday.format(new Date(`${date}T00:00:00Z`))
}

/**
 * The short due line on target rows: "due today", "due tomorrow",
 * "due Sun" (this week), "due in 9 days", "2 days late".
 */
export function dueLabel(dueOn: string, daysLeft: number, thisWeek: boolean): string {
  if (daysLeft < 0) return `${-daysLeft} ${daysLeft === -1 ? 'day' : 'days'} late`
  if (daysLeft === 0) return 'due today'
  if (daysLeft === 1) return 'due tomorrow'
  if (thisWeek) return `due ${weekdayOf(dueOn)}`
  return `due in ${daysLeft} days`
}

/** "by today", "by tomorrow", "by Sun" (within a week), else "by Dec 28". */
export function byLabel(dueOn: string, daysLeft: number): string {
  if (daysLeft === 0) return 'by today'
  if (daysLeft === 1) return 'by tomorrow'
  if (daysLeft > 1 && daysLeft < 7) return `by ${weekdayOf(dueOn)}`
  return `by ${monthDay(dueOn)}`
}

const weekdayLong = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' })
const monthDayFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

/** "Friday" for "2026-12-25". */
export function weekdayNameOf(date: string): string {
  return weekdayLong.format(new Date(`${date}T00:00:00Z`))
}

/** "Dec 20" for "2026-12-20". */
export function monthDay(date: string): string {
  return monthDayFmt.format(new Date(`${date}T00:00:00Z`))
}

/** "Thu, Dec 31" for "2026-12-31", or "Thu, Dec 31, 2026" with the year (yearly bills). */
export function weekdayMonthDay(date: string, withYear = false): string {
  return `${weekdayOf(date)}, ${monthDay(date)}${withYear ? `, ${date.slice(0, 4)}` : ''}`
}

/** The calendar day n days after date: addDays("2026-12-26", 21) = "2027-01-16". */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** How many days from one calendar day to another: daysBetween("2026-12-28", "2027-02-01") = 35. */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)

/** "Dec 1–7", or "Nov 30 – Dec 6" across months. */
export const dayRange = (from: string, to: string) =>
  from === to ? monthDay(from) : monthOf(from) === monthOf(to) ? `${monthDay(from)}–${dayOfMonth(to)}` : `${monthDay(from)} – ${monthDay(to)}`

// Whole months, as the API sends them: "2027-01".

const monthLong = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' })
const monthYear = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const monthShort = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })
const firstDay = (month: string) => new Date(`${month}-01T00:00:00Z`)

/** The month a date falls in: "2027-01" for "2027-01-13". */
export const monthOf = (date: string) => date.slice(0, 7)

/** "January" for "2027-01". */
export const monthName = (month: string) => monthLong.format(firstDay(month))

/** "January 2027" for "2027-01". */
export const monthTitle = (month: string) => monthYear.format(firstDay(month))

/** "Jan" for "2027-01". */
export const monthAbbr = (month: string) => monthShort.format(firstDay(month))

/** The month n months after: addMonths("2026-12", 1) = "2027-01". */
export function addMonths(month: string, n: number): string {
  const d = firstDay(month)
  d.setUTCMonth(d.getUTCMonth() + n)
  return d.toISOString().slice(0, 7)
}

/** The day of the month without a leading zero: "5" for "2027-01-05". */
export const dayOfMonth = (date: string) => String(Number(date.slice(8, 10)))

/** Today as YYYY-MM-DD in the household's time zone. */
export function todayIn(timeZone: string | undefined) {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || undefined }).format(new Date())
}
