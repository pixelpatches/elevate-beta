// Words for editing a target or one slice, from the signed-off boards
// (P5EditTarget, P5EditAmountSheet, P5EditTargetChanged, P5EditPreview,
// P5EditSlice, P5EditLastSlice). Lines marked NEW weren't on a board; they're
// listed in the PR for Valmé.

import type { EditPreview, EditSide, Slice, TargetChange } from '@/lib/api'
import { weekdayMonthDay } from '@/lib/dates'
import { formatCents } from '@/lib/money'
import { choiceFor, repeatsChoices } from '@/lib/repeats'
import { repeatsWords, sentence } from '@/lib/words'
import { exact, sliceDate } from './copy'

export type Field = 'name' | 'amount' | 'due' | 'repeats' | 'account'

export const fieldNames: Record<Field, string> = { name: 'Name', amount: 'Amount', due: 'Due date', repeats: 'Repeats', account: 'Account' }

const list = (n: number[]) => (n.length <= 1 ? `slice ${n[0]}` : `slices ${n.slice(0, -1).join(', ')} and ${n.at(-1)}`)

export const editCopy = {
  target: 'Edit target',
  slice: 'Edit slice',
  close: 'Close without saving',
  back: 'Back',
  was: (value: string) => `was ${value}`,
  slicesLiveHere: (n: number) => `All ${n} slices live here`,
  weekly: {
    label: 'Weekly slices',
    value: (n: number, each: string) => `${n} slices of ${each}`,
    count: (n: number) => `${n} slices, not all the same`, // NEW: one was changed on its own
    why: (threshold: number) => `Set by the ${formatCents(threshold)} rule. To change one slice, open it from Target details.`,
  },
  none: 'No changes yet',
  review: 'Review changes',
  beforeSaving: 'You’ll see what changes before anything saves.',
  done: 'Done',
  offline: 'Reconnect to save',
  offlineBanner: { title: 'You’re offline.', body: 'Your changes are still here. Reconnect to save them.' }, // NEW
  loadFailed: 'We couldn’t load this target.',
  previewFailed: 'We couldn’t work out the new plan.', // NEW
  retry: 'Try again',
  checking: 'Checking the numbers…',
  paid: { title: 'That bill is already paid', body: 'Its numbers can’t change anymore.' }, // NEW
  sheet: {
    was: (value: string) => `Was ${value}.`,
    name: 'Type a name first',
    amount: 'Type the amount',
    dueSplit: 'The slices count back from the new date.', // NEW
    repeats: 'The new schedule starts after this one.', // NEW
    account: (slices: number) => (slices > 1 ? `All ${slices} slices go along.` : 'What’s saved for it counts there from now on.'), // NEW
  },
  plan: {
    title: 'Here is the new plan',
    eyebrow: (name: string) => `Edit · ${name}`,
    nextTime: 'The new schedule starts after this one.', // NEW
    undo: 'Undo shows for a few seconds after saving.',
    save: 'Save changes',
    saving: 'Saving…',
    failed: 'That didn’t save. Nothing changed.',
  },
  one: {
    field: 'Amount for this slice',
    lands: 'How the slices land',
    dates: 'Dates stay weekly. To change the total, edit the target.',
    save: (n: number) => `Save slice ${n}`,
    lastBlocked: 'Last slice can’t shrink on its own',
    instead: 'Edit the target instead',
    last: (cents: number) => `There’s no slice after this one to take the other ${exact(cents)}. To pay less overall, edit the target’s amount.`,
    belowSaved: (cents: number) => `${exact(cents)} is already saved on it.`, // NEW
    min: (cents: number) => `Can’t go below ${exact(cents)}`, // NEW
    tooBig: (cents: number) => `The other slices can’t give that much. This one can go up to ${exact(cents)}.`, // NEW
    max: (cents: number) => `Can’t go above ${exact(cents)}`, // NEW
    passed: 'This slice’s day already passed', // NEW
  },
}

export const repeatsValue = (r: TargetChange['repeats']) => {
  const choice = choiceFor(r)
  return choice ? (repeatsChoices.find((c) => c.value === choice)?.label ?? '') : repeatsWords(r).replace('Repeats ', '').replace(/^./, (c) => c.toUpperCase())
}

export const dueValue = (c: Pick<TargetChange, 'due_on' | 'repeats'>) => (c.due_on ? weekdayMonthDay(c.due_on, c.repeats?.unit === 'year') : '')

/** "4 slices of $785.75"; leftover cents on the last one don't count. */
export function sliceSize(slices: Slice[]): string {
  const [first] = slices
  const even = slices.slice(0, -1).every((s) => s.original_goal_cents === first?.original_goal_cents) && Math.abs((slices.at(-1)?.original_goal_cents ?? 0) - (first?.original_goal_cents ?? 0)) < slices.length
  return even ? editCopy.weekly.value(slices.length, exact(first?.original_goal_cents ?? 0)) : editCopy.weekly.count(slices.length)
}

/** The same slices on the same days: only their amounts can differ. */
export const sameDays = (p: EditPreview) =>
  p.before.slices.length === p.after.slices.length && p.before.slices.every((s, i) => s.due_on === p.after.slices[i]?.due_on)

/** "Still 4 even slices", or what the plan turns into. Nothing for one target that stays one. */
export function planTitle(p: EditPreview): string | null {
  const [from, to] = [p.before.slices.length, p.after.slices.length]
  if (to === 1) return from === 1 ? null : 'One target now, no slices' // NEW
  if (from === 1) return `Splits into ${to} weekly slices` // NEW
  if (from !== to) return `${to} weekly slices now, was ${from}` // NEW
  const goals = p.after.slices.slice(0, -1).map((s) => s.goal_cents)
  return goals.every((g) => g === goals[0]) ? `Still ${to} even slices` : `Still ${to} weekly slices` // second one NEW
}

/** Where the money that's already saved ends up. */
export function savedWords(p: EditPreview): string | null {
  const { before, after } = p
  if (before.saved_cents === 0) return null
  if (after.surplus_cents > 0) return `That’s ${exact(after.surplus_cents)} less than what’s saved. The extra stays on this target.` // NEW
  const saved = before.slices.filter((s) => (s.credited_cents ?? 0) > 0)
  if (after.slices.length === 1) return before.slices.length === 1 ? null : `The ${formatCents(before.saved_cents)} already saved counts toward it.` // NEW
  if (!sameDays(p)) return `The ${formatCents(before.saved_cents)} already saved fills them from the first one.` // NEW
  return saved.length === 1 ? `The ${formatCents(before.saved_cents)} already on slice ${saved[0]?.slice_number} stays put.` : 'What’s already saved stays put.' // second one NEW
}

export const sliceLabel = (s: Slice) => `Slice ${s.slice_number} · ${sliceDate(s)}`

/** "$375.00 to go, up from $335.75" */
export function toGo(now: number, was: number | undefined): string {
  if (now === 0) return 'Funded' // NEW
  const left = `${exact(now)} to go`
  if (was === undefined || was === now) return left
  return `${left}, ${now > was ? 'up' : 'down'} from ${exact(was)}`
}

export const currentSlice = (side: EditSide) => side.slices.find((s) => s.slice_number === side.current_slice) ?? side.slices.at(-1)

/** "Slice 2 gets smaller, so slices 3 and 4 get bigger. The bill still adds up to $3,143.02." */
export function headsUp(n: number, smaller: boolean, others: number[], total: number): string {
  const many = others.length > 1
  const them = smaller ? (many ? 'get bigger' : 'gets bigger') : many ? 'get smaller' : 'gets smaller'
  return `Slice ${n} gets ${smaller ? 'smaller' : 'bigger'}, so ${list(others)} ${them}. The bill still adds up to ${exact(total)}.`
}

/** "The $185.75 is split evenly over the later slices." */
export function spreadWords(difference: number, smaller: boolean, others: number[]): string {
  if (!smaller) return `The ${exact(difference)} comes off ${list(others)}.` // NEW
  return others.length > 1 ? `The ${exact(difference)} is split evenly over the later slices.` : `The ${exact(difference)} goes on ${list(others)}.` // second one NEW
}

/** "Due Sun, Jan 3 · nothing saved yet", "Due Sun, Jan 17 · the last one" */
export function sliceLine(s: Slice, last: boolean): string {
  const saved = (s.credited_cents ?? 0) > 0 ? `${exact(s.credited_cents ?? 0)} saved` : last ? 'the last one' : 'nothing saved yet'
  return `Due ${sliceDate(s)} · ${saved}`
}

export const savedToast = (what: string) => ({
  message: `Saved the changes to ${what}.`, // NEW
  undone: { message: `Undone. ${sentence(what)} is back to before.` }, // NEW
})
