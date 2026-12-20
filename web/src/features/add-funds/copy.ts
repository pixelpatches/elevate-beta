// Words for Add funds, from the signed-off boards (P4Add*). Lines marked
// NEW weren't on a board; they're listed in the PR for Valmé to check.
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
    newSource: '+ New source',
    noteLabel: 'Note',
    noteOptional: '(optional)',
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
    toGo: (dollars: string) => `${dollars} to go after this`,
    back: 'Back',
    add: (c: number) => `Add ${formatCents(c)}`,
    adding_: (c: number) => `Adding ${formatCents(c)}…`,
    failed: "That didn't save. Nothing changed.", // NEW
    loadFailed: "Couldn't load the preview.", // NEW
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
