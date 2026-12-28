import type { EntryPreview } from '@/lib/api'
import { formatDollars } from '@/lib/money'

const clock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })

/** "5:31 PM" */
export const time = (at: Date) => clock.format(at)

/** "$385 of $385" */
export const weekLine = (w: EntryPreview['week']['after']) => `${formatDollars(w.dollars.made)} of ${formatDollars(w.dollars.needed)}`
