// Words for "Put it on January": money no target has goes to the first month
// that's short (D165). From the approved mock (pace-ux/offer-step-mock).
// Lines marked NEW weren't on it; they're listed in the PR for Valmé.

import type { CoverAccount, CoverPreview, CoverTarget } from '@/lib/api'
import { monthName } from '@/lib/dates'
import { formatCents, formatDollars } from '@/lib/money'
import { paceCovered, paceThrough } from '@/lib/words'

export const copy = {
  steps: 2,
  flow: (month: string) => `Finish ${monthName(month)}`,
  flowLoading: 'Finish the month', // NEW, while the month loads
  toGo: (cents: number) => `${formatCents(cents)} to go`,
  back: 'Back',
  next: 'Next',
  retry: 'Try again',
  home: 'Back to Home',
  offline: { title: 'You’re offline.', body: 'Moving money onto targets needs a connection.' }, // NEW
  account: {
    title: 'Which account should it come from?',
    description: 'This is money that isn’t in a target yet.',
    blocked: 'Pick an account first', // NEW
    loadFailed: 'Couldn’t load your accounts.', // NEW
    none: { title: 'Nothing left to do here', body: 'The month is covered, or the money is already in targets.' }, // NEW
  },
  review: {
    title: 'Here’s what changes',
    saved: 'Already saved',
    adding: 'Adding',
    pace: 'Pace needed',
    free: (account: string) => `${account}, not in a target`,
    loadFailed: 'Couldn’t load the preview.', // NEW
    failed: 'That didn’t save. Nothing changed.', // NEW
  },
}

/** "$1,200 free · covers all of January" */
export const accountMeta = (a: CoverAccount, month: string) => `${formatCents(a.free_cents)} free · covers ${a.covers_all ? 'all' : 'part'} of ${monthName(month)}`

/** "Property tax · whole bill" */
export const rowName = (t: CoverTarget) => (t.whole_bill ? `${t.name} · whole bill` : t.name)

export const putLabel = (p: CoverPreview) => `Put ${formatCents(p.amount_cents)} on ${monthName(p.month)}`
export const puttingLabel = (p: CoverPreview) => `Putting ${formatCents(p.amount_cents)} on ${monthName(p.month)}…` // NEW

/** "Through February: $52/day", or "Covered" when nothing needs money anymore. */
export const paceAfter = (p: CoverPreview) => (p.pace.through ? `${paceThrough(p.pace.through)}: ${formatDollars(p.pace.dollars.needed_per_day)}/day` : paceCovered)

/** What to do at the bank, when the bills are paid from another account. */
export function moveWords(p: CoverPreview): { title: string; body: string } | null {
  if (p.moves.length === 0) return null
  const list = p.moves.map((m) => `${formatCents(m.amount_cents)} to ${m.name}`)
  const title = `Move ${list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]} at your bank too`
  const cant = 'Elevate can’t move money for you.'
  if (p.moves.length > 1) return { title, body: `That’s where these bills are paid from. ${cant}` } // NEW
  const all = p.moves[0].amount_cents === p.amount_cents
  const which = p.targets.length === 1 ? 'This bill is' : all ? 'These bills are' : 'Some of these bills are' // "This", "Some of" NEW
  return { title, body: `${which} paid from ${p.moves[0].name}. ${cant}` }
}

/** "January is fully funded." / "$1,125 from Savings", and what Undo says. */
export function toastWords(p: CoverPreview) {
  const amount = formatCents(p.amount_cents)
  const undone = { message: `Undone. ${amount} isn’t in a target again.` } // NEW
  if (p.left_cents === 0) return { message: `${monthName(p.month)} is fully funded.`, detail: `${amount} from ${p.account_name}`, undone }
  return { message: `Put ${amount} on ${monthName(p.month)}.`, detail: `From ${p.account_name}. ${copy.toGo(p.left_cents)}.`, undone } // NEW
}
