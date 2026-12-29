// Words for an account's page, Adjust and Mark paid, from the signed-off
// boards (P5Acct*, P5Adjust*, P5Align*, P5Paid*). Lines marked NEW weren't on
// a board; they're listed in the PR for Valmé. Exact cents everywhere here.

import type { AccountDetails, AccountGap, AccountRow, AccountTarget } from '@/lib/api'
import { dueLabel, monthDay, weekdayMonthDay } from '@/lib/dates'
import { formatCents } from '@/lib/money'
import { namesList, sentence } from '@/lib/words'

export const exact = (cents: number) => formatCents(cents, { cents: 'always' })
export const signed = (cents: number) => formatCents(cents, { cents: 'always', signed: true })

const count = (n: number) => `${n} ${n === 1 ? 'target' : 'targets'}`

const balances = (n: number) => `${n} ${n === 1 ? 'balance' : 'balances'}`

export const copy = {
  back: 'Back',
  retry: 'Try again',
  adjust: 'Adjust',
  inTargets: 'In targets',
  adjustedBy: 'Adjusted by',
  loadFailed: 'We couldn’t load this account.', // NEW
  loadFailedBody: 'Your money is safe; this is just the connection.',
  notFound: { title: 'That account isn’t here', body: 'It may have been removed on the other phone.', action: 'Back to Home' }, // NEW
  offline: { title: 'You’re offline.', body: 'Showing what we last loaded. Reconnect to adjust it.' }, // NEW
  offlineEmpty: 'We haven’t loaded this one yet. Reconnect to see it.',
  offlineToast: (what: string) => `You’re offline. Reconnect to ${what}.`,
  list: {
    title: 'Accounts',
    edit: 'Edit balances',
    add: 'Add account',
    empty: 'No accounts yet.', // NEW
    loading: 'Loading your accounts', // NEW
    loadFailed: 'We couldn’t load your accounts.', // NEW
    offline: 'Showing what we last loaded.', // NEW
    offlineEmpty: 'We haven’t loaded these yet. Reconnect to see them.', // NEW
  },
  editAll: {
    close: 'Close',
    title: 'What do they really hold?',
    body: 'Each change is saved as an adjustment.',
    field: (name: string) => `${name} holds`,
    same: 'No change',
    change: (by: number, from: number) => `${signed(by)} from ${exact(from)}`,
    from: (cents: number) => `From ${exact(cents)}`, // NEW: until the API answers
    hint: 'Your targets stay the same.',
    save: (n: number) => `Save ${balances(n)}`,
    nothing: 'Nothing changed yet', // NEW
    empty: 'Enter an amount',
    offline: 'Reconnect to save',
  },
  add: {
    title: 'Add an account',
    name: 'Account nickname',
    placeholder: 'Like Checking or Cash box',
    suggestions: ['Checking', 'Savings', 'Cash box', 'Joint'],
    balance: 'In the account today (optional)',
    cta: (name: string) => `Add ${name}`,
    adding: 'Adding…', // NEW
    empty: 'Type a nickname first',
    offline: 'Reconnect to add',
  },
  targets: {
    title: 'Targets here',
    count,
    empty: 'No targets here yet.', // NEW
    add: 'Add a target here',
  },
  history: {
    title: 'History',
    order: 'Latest first',
    empty: 'Nothing here yet. Money you add or adjust shows up here.', // NEW
    all: (n: number) => `See all ${n}`,
  },
  form: {
    eyebrow: (name: string) => `Adjust ${name}`,
    title: 'What does it really hold?',
    label: 'In the account today',
    has: 'Elevate has',
    hasNow: (cents: number) => `Elevate has ${exact(cents)}.`,
    adjustment: 'Adjustment',
    willShow: (name: string) => `${name} will show`,
    note: 'What happened?',
    notePlaceholder: 'A few words',
    short: (cents: number) => `${exact(cents)} less than your targets here count on. You can fix that next.`,
    empty: 'Enter an amount',
    same: 'Already matches',
    save: (cents: number) => `Adjust to ${exact(cents)}`,
    saving: 'Adjusting…', // NEW
    failed: 'That didn’t save. Nothing changed.', // NEW
    previewFailed: 'Couldn’t load the preview.', // NEW
    offline: 'Reconnect to adjust', // NEW
  },
  ask: {
    shows: (name: string) => `${name} now shows`,
    undo: 'Undo',
    undoing: 'Undoing…',
    notNow: 'Not now',
    notYet: 'Not yet',
    deduct: 'Deduct from targets',
    add: 'Add to targets',
    markPaid: (name: string) => `Mark ${name} paid`,
    marking: 'Marking paid…', // NEW
    failed: 'That didn’t save. Nothing changed.', // NEW
  },
  alreadyOut: {
    eyebrow: (name: string) => `Mark ${name} paid`,
    title: 'Was it already out when you adjusted?',
    body: (account: string, on: string) => `You set ${account}’s balance on ${monthDay(on)}, after this was due.`, // NEW
    yes: 'Yes, keep the balance', // NEW
    no: 'No, take it out now', // NEW
  },
  row: {
    wouldShow: (account: string) => `${account} would show`,
    removeAdjustment: 'Remove adjustment',
    removePaid: 'Mark not paid', // NEW
    removing: 'Removing…',
    failed: 'Couldn’t remove it. Nothing changed.', // NEW
    loadFailed: 'Couldn’t load this.', // NEW
    loading: 'Loading', // NEW
    gone: 'It’s already gone. It may have been removed on the other phone.', // NEW
    offline: 'Reconnect to remove',
  },
}

/** The first question after adjusting, or null when there's nothing to ask (D151). */
export function question(a: AccountDetails): { title: string; body: string } | null {
  const g = a.gap
  if (!g) return null
  if (g.paid_question) {
    const q = g.paid_question
    const due = q.days_late === 1 ? 'yesterday' : `${q.days_late} days ago`
    return {
      title: `Did ${q.name} get paid?`,
      body: g.paid_exact
        ? `It was due ${due}. Its ${exact(q.saved_cents)} is exactly what’s missing.`
        : `It was due ${due}, and your targets still count on its ${exact(q.saved_cents)}.`, // NEW
    }
  }
  if (g.kind === 'short') {
    return {
      title: `Take ${exact(g.assignable_cents)} off your targets?`,
      body: `They count on ${exact(a.in_targets_cents)}, but ${a.name} holds ${exact(a.balance_cents)}.`,
    }
  }
  return { title: `Add ${exact(g.assignable_cents)} to a target?`, body: `It’s in ${a.name}, but no target has it yet.` }
}

/** The row that stays on the page until the gap is sorted out, or null. */
export function reminder(g: AccountGap | undefined): { icon: 'alert' | 'info'; title: string; meta: string } | null {
  if (!g || g.assignable_cents === 0) return null
  return g.kind === 'short'
    ? { icon: 'alert', title: `Targets count on ${exact(g.amount_cents)} more`, meta: 'Deduct it when you’re ready' }
    : { icon: 'info', title: `${exact(g.amount_cents)} isn’t in a target yet`, meta: 'Add it when you’re ready' } // NEW
}

export const adjustedToast = (a: AccountDetails) => ({
  message: `${a.name} now shows ${exact(a.balance_cents)}.`,
  detail: 'Your targets didn’t change.',
})

export const editedToast = (n: number) => ({
  message: `${balances(n)} updated.`,
  detail: 'Your targets didn’t change.',
  undone: { message: n === 1 ? 'Undone. The balance is back to before.' : `Undone. All ${n} are back to before.` }, // NEW
})

export const undoneAdjustment = (name: string, before: number) => ({ message: `Undone. ${name} shows ${exact(before)} again.` }) // NEW

/** "due Jan 9", or "3 days late". */
export const dueWords = (t: AccountTarget) => (t.status === 'late' ? dueLabel(t.due_on, t.days_left, false) : `due ${monthDay(t.due_on)}`)

/** What a history row says: "Paycheck", "Dec 22 · 2 targets". */
export function rowWords(r: AccountRow) {
  const line = (...parts: Array<string | undefined>) => parts.filter(Boolean).join(' · ')
  const date = monthDay(r.on)
  const amount = signed(r.change_cents)
  const where = r.names.length === 1 ? r.names[0] : count(r.names.length)
  switch (r.kind) {
    case 'paid':
      return { icon: 'banknote' as const, title: `${r.names[0] ?? 'Bill'}, paid`, meta: date, amount }
    case 'adjustment':
      return { icon: 'adjust' as const, title: 'Adjustment', meta: line(date, r.note), amount }
    case 'deduct':
      return { icon: 'minus' as const, title: r.note ? sentence(r.note) : 'Deduct', meta: line(date, where), amount }
    case 'move': {
      const to = r.to_accounts ?? []
      return { icon: 'minus' as const, title: to.length === 1 ? `Moved to ${to[0]}` : `Moved to ${to.length} accounts`, meta: line(date, where), amount } // NEW
    }
    case 'rehome': // NEW: the target was edited to be kept in another account
      return r.from_account
        ? { icon: 'plus' as const, title: r.names[0] ?? '', meta: line(date, `now kept here, was in ${r.from_account}`), amount }
        : { icon: 'minus' as const, title: r.names[0] ?? '', meta: line(date, `now kept in ${r.to_accounts?.[0]}`), amount }
    default:
      if (r.starting) return { icon: 'target' as const, title: 'Starting amount', meta: line(date, where), amount }
      return { icon: 'plus' as const, title: r.source || (r.from_account ? `From ${r.from_account}` : r.from_adjustment ? 'Adjustment' : 'Added funds'), meta: line(date, where), amount }
  }
}

/** The sheet for a payment or an adjustment: "Adjusted Wed, Dec 23 · Checking". */
export const rowEyebrow = (r: AccountRow, account: string) =>
  r.kind === 'paid' ? `Paid ${weekdayMonthDay(r.on)} · ${namesList(r.names)}` : `Adjusted ${weekdayMonthDay(r.on)} · ${account}`

/** After taking it back: "Removed the adjustment." / "Checking shows $917.50." NEW */
export function removedToast(r: AccountRow, account: string) {
  const now = r.balance_without_cents === undefined ? undefined : `${account} shows ${exact(r.balance_without_cents)}.`
  return r.kind === 'paid'
    ? { message: `${r.names[0] ?? 'It'} isn’t marked paid anymore.`, detail: now, undone: { message: `Undone. ${r.names[0] ?? 'It'} is paid.` } }
    : { message: 'Removed the adjustment.', detail: now, undone: { message: 'Undone. The adjustment is back.' } }
}

