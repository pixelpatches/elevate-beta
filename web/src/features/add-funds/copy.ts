// Words for Add funds, from the signed-off boards (P4Add*). Lines marked
// NEW weren't on a board; they're listed in the PR for Valmé to check.
import type { AccountDetails } from '@/lib/api'
import { formatCents } from '@/lib/money'
import { namesList } from '@/lib/words'

export { targetName } from '@/lib/words'

export const copy = {
  flow: 'Add funds',
  steps: 4,
  amount: {
    title: 'How much came in?',
    label: 'Amount',
    hint: 'Cents are fine. You will pick where it goes in step 3.',
    quick: [5000, 10000, 25000],
    lastAdded: 'Last added',
    next: 'Next: where it came from',
    blocked: 'Type an amount first', // NEW
  },
  source: {
    title: 'Where did it come from?',
    blocked: 'Pick a source to continue',
    newSource: 'New source',
    noteLabel: 'Note',
    sheetTitle: 'New source', // NEW
    sheetLabel: 'Name', // NEW
    sheetSave: 'Save source', // NEW
    sheetSaving: 'Saving…', // NEW
    sheetBlocked: 'Type a name first', // NEW
    loadFailed: "Couldn't load your sources.", // NEW
  },
  pick: {
    title: 'Where should it go?',
    suggest: 'Suggest a split',
    suggestHint: 'This week first, then soonest due',
    suggested: 'Suggested: this week first, then soonest due',
    clear: 'Clear',
    tapToChange: 'Tap any amount to change it',
    verb: 'Allocated',
    left: (c: number) => `${formatCents(c)} left to allocate`,
    over: (c: number) => `${formatCents(c)} more than came in`, // NEW
    empty: { title: 'Nothing to fill right now', body: 'Every target is funded. Add a target first, then come back.' }, // NEW
    loadFailed: "Couldn't load your targets.", // NEW
  },
  preview: {
    title: 'Here is what changes',
    saved: 'Already saved',
    adding: 'Adding now',
    from: 'From',
    weekAfter: 'This week after',
    allFunded: 'all funded',
    toGo: (dollars: string) => `${dollars} to go`,
    afterThis: 'after this',
    back: 'Back',
    add: (c: number) => `Add ${formatCents(c)}`,
    adding_: (c: number) => `Adding ${formatCents(c)}…`,
    failed: "That didn't save. Nothing changed.", // NEW
    loadFailed: "Couldn't load the preview.", // NEW
  },
  /** Giving an account's extra money to its targets (after P5AlignMore). */
  linked: {
    source: 'Adjustment',
    amount: (c: number, account: string) => `${formatCents(c)} in ${account}`,
    stays: (account: string, balance: number) => `${account} stays at ${formatCents(balance, { cents: 'always' })}.`, // NEW (same as Deduct)
  },
  offline: {
    title: 'You’re offline.',
    body: 'What you typed is still here. Adding needs a connection.', // NEW
    save: 'Adding needs a connection', // NEW
    suggest: 'Suggest needs a connection', // NEW
    source: 'Saving needs a connection', // NEW
  },
  retry: 'Try again',
}

/** Undo toast words after a save (signed off: P4AddHome, P4UndoAdd; shared patterns). */
export function toastWords(amountCents: number, targets: Array<{ name: string; slice_count: number; after: { status: string } }>) {
  const names = namesList(targets.map((t) => t.name))
  const funded = targets.filter((t) => t.after.status === 'funded')
  const fundedLine =
    funded.length === 1
      ? `${funded[0].name}${funded[0].slice_count > 1 ? ' slice' : ''} is funded.`
      : funded.length > 1
        ? `${namesList(funded.map((t) => t.name))} are funded.` // NEW (the boards show one)
        : undefined
  return {
    message: `Added ${formatCents(amountCents)} to ${names}.`,
    detail: fundedLine,
    undone: { message: `Undone. ${formatCents(amountCents)} is off ${names}.`, detail: 'Back to where you were.' },
  }
}

/** Toast words when the add settled an account's adjustment. NEW, mirrors P5AlignDone. */
export function linkedToastWords(amountCents: number, account: AccountDetails, targets: Array<{ name: string }>) {
  const exact = (c: number) => formatCents(c, { cents: 'always' })
  const names = namesList(targets.map((t) => t.name))
  return {
    message: `Added ${exact(amountCents)} to ${names}.`,
    detail: `${account.name} still shows ${exact(account.balance_cents)}.`,
    undone: { message: `Undone. ${exact(amountCents)} is off ${names}.`, detail: `${account.name} still shows ${exact(account.balance_cents)}.` },
  }
}
