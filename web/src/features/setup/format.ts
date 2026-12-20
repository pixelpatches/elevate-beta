import type { NewBill } from '@/lib/api'

// Dates from the API are YYYY-MM-DD days. Format them as UTC midnights so a
// time zone never shifts the day.
const at = (iso: string) => new Date(`${iso}T00:00:00Z`)
const dueLong = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
const dueShort = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

/** "Due Fri, Jan 15" */
export const dueOn = (iso: string) => `Due ${dueLong.format(at(iso))}`
/** "due Jan 15" (inside a meta line) */
export const dueShortOn = (iso: string) => `due ${dueShort.format(at(iso))}`

/** Today as YYYY-MM-DD in the household's time zone. */
export function todayIn(timeZone: string | undefined) {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || undefined }).format(new Date())
}

/** The browser's time zone, for the household (D106). */
export const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York'

export type RepeatsChoice = 'once' | 'weekly' | 'monthly' | 'quarterly' | 'yearly'

export const repeatsChoices: { value: RepeatsChoice; label: string }[] = [
  { value: 'once', label: 'Just once' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
]

/** The API's repeats for a choice. Quarterly is every 3 months; Just once sends none. */
export function repeatsFor(choice: RepeatsChoice): NewBill['repeats'] {
  switch (choice) {
    case 'weekly':
      return { unit: 'week', every: 1 }
    case 'monthly':
      return { unit: 'month', every: 1 }
    case 'quarterly':
      return { unit: 'month', every: 3 }
    case 'yearly':
      return { unit: 'year', every: 1 }
    default:
      return undefined
  }
}

export const repeatsLabel = (choice: RepeatsChoice) => repeatsChoices.find((c) => c.value === choice)?.label ?? ''

/** "1 day late", "2 days late" */
export const daysLate = (daysLeft: number) => `${-daysLeft} ${daysLeft === -1 ? 'day' : 'days'} late`
