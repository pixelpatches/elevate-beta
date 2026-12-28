// Words for Deduct, from the signed-off boards (P4Deduct*, P4UndoDeduct).
// Lines marked NEW weren't on a board; they're listed in the PR for Valmé.
import type { AccountDetails, PreviewTarget } from '@/lib/api'
import { formatCents, formatDollars } from '@/lib/money'
import { namesList, paceNeeded, shortName } from '@/lib/words'

export const copy = {
  flow: 'Deduct',
  steps: 3,
  amount: {
    title: 'How much went out?',
    label: 'Amount',
    hint: 'Unexpected spend happens. We will rebalance the plan.',
    noteLabel: 'What was it for?',
    next: 'Next: which targets to deduct from',
    blocked: 'Type an amount first', // NEW (same as Add funds)
  },
  pick: {
    title: 'Deduct from where?',
    accounts: 'Spent from',
    allAccounts: 'All',
    suggest: 'Suggest',
    suggested: 'Suggested',
    suggestedNote: 'Suggest takes from what’s due last.',
    clear: 'Clear',
    verb: 'Deducted',
    filtered: (account: string) => `Showing targets in ${account} that have money saved`,
    left: (c: number) => `${formatCents(c)} left to deduct`,
    over: (c: number) => `${formatCents(c)} more than went out`, // NEW
    cap: (name: string, saved: number, rest: number) =>
      `${name} has ${formatCents(saved)} saved. Pick another target for the other ${formatCents(rest)}.`,
    unfunds: (t: Pick<PreviewTarget, 'name' | 'slice_number' | 'slice_count'>) =>
      `${shortName(t)} won’t be funded anymore. Its win stays in your history.`,
    empty: { title: 'Nothing to deduct from', body: 'No target has money saved yet.' }, // NEW
    emptyFiltered: (account: string) => `No target in ${account} has money saved.`, // NEW
    loadFailed: "Couldn't load your targets.", // NEW (same as Add funds)
  },
  preview: {
    title: 'Here is the new plan',
    saved: 'Still saved',
    deducted: 'Deducted',
    toGo: (dollars: string) => `${dollars} to go`,
    catchUpTitle: (slice: number, by: string) => `If slice ${slice} isn’t topped up ${by}`,
    catchUpBody: (c: number) => `The ${formatCents(c)} spreads over the next slices, like any catch-up.`,
    slice: (n: number) => `Slice ${n}`,
    perDay: '/day',
    for: 'For',
    spentFrom: 'Spent from',
    reassure: 'Life happens. The plan adjusts.',
    back: 'Back',
    deduct: (c: number) => `Deduct ${formatCents(c)}`,
    deducting: (c: number) => `Deducting ${formatCents(c)}…`, // NEW
    failed: "That didn't save. Nothing changed.", // NEW (same as Add funds)
    loadFailed: "Couldn't load the preview.", // NEW (same as Add funds)
  },
  /** Taking an account adjustment off its targets (P5AlignPick). */
  linked: {
    amount: (c: number, account: string) => `${formatCents(c)} from ${account}`,
    stays: (account: string, balance: number) => `${account} stays at ${formatCents(balance, { cents: 'always' })}.`,
  },
  offline: {
    title: 'You’re offline.',
    body: 'What you typed is still here. Deducting needs a connection.', // NEW
    save: 'Deducting needs a connection', // NEW
    suggest: 'Suggest needs a connection', // NEW
  },
  retry: 'Try again',
}

/** Undo toast words after a deduct (signed off: P4DeductToast, P4UndoDeduct). */
export function toastWords(amountCents: number, p: { targets: PreviewTarget[]; pace_through?: string; pace: { before: PaceLike; after: PaceLike } }) {
  const names = namesList(p.targets.map((t) => t.name))
  const one = p.targets.length === 1 ? p.targets[0] : undefined
  const after = p.pace.after.dollars?.needed_per_day
  const before = p.pace.before.dollars?.needed_per_day
  const label = paceNeeded(p.pace_through)
  return {
    message: `Deducted ${formatCents(amountCents)} from ${names}.`,
    detail: after !== undefined && p.pace_through ? `${label}: ${formatDollars(after)}/day.` : undefined,
    undone: {
      message: one
        ? `Undone. ${one.name} is back to ${formatDollars(one.before.dollars.saved)}.`
        : `Undone. ${names} are back to where they were.`, // NEW (the boards show one target)
      detail: before !== undefined && p.pace_through ? `${label}: back to ${formatDollars(before)}/day.` : undefined,
    },
  }
}

/** Toast words when the deduct settled an account's adjustment (P5AlignDone). */
export function linkedToastWords(amountCents: number, account: AccountDetails, p: { targets: PreviewTarget[] }) {
  const exact = (c: number) => formatCents(c, { cents: 'always' })
  const names = namesList(p.targets.map((t) => t.name))
  return {
    message: `Deducted ${exact(amountCents)} from ${names}.`,
    detail: `${account.name} still shows ${exact(account.balance_cents)}.`,
    undone: { message: `Undone. ${exact(amountCents)} is back on ${names}.`, detail: `${account.name} still shows ${exact(account.balance_cents)}.` },
  }
}

type PaceLike = { dollars?: { needed_per_day: number } }
