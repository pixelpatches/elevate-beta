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

/** "Thu Dec 31" for "2026-12-31". */
export function weekdayMonthDay(date: string): string {
  return `${weekdayOf(date)} ${monthDay(date)}`
}

/** The calendar day n days after date: addDays("2026-12-26", 21) = "2027-01-16". */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
