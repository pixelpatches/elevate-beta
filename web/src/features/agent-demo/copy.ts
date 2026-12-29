// Words for the assistant demo, from the signed-off mock. Lines marked NEW
// weren't on it; they're listed in the PR for Valmé.
import type { DemoLooked, DemoProposal, EntryKind, EntryPreview } from '@/lib/api'
import { formatCents, formatDollars } from '@/lib/money'
import { fullNamesList } from '@/lib/words'

const move = (kind: EntryKind, c: number) => `${kind === 'add' ? 'Add' : 'Take'} ${formatCents(c)}`

export const copy = {
  title: 'Your assistant',
  connected: 'Elevate connected',
  intro: 'This is a demo with made-up numbers. The replies are scripted. The money rules are the ones Elevate runs on.', // NEW
  askTitle: 'Ask something', // NEW
  askNext: 'Ask something else', // NEW
  startOver: 'Start over', // NEW
  seeRecord: 'See the record',
  loading: 'Working on it', // NEW
  failed: 'That didn’t go through. Nothing changed.', // NEW
  retry: 'Try again',

  look: {
    title: 'Due this week', // NEW
    tag: 'Looked only',
    week: 'This week',
    reply: (l: DemoLooked) =>
      l.week.all_funded ? 'Everything due this week is funded.' : `${fullNamesList(l.targets.filter((t) => t.status !== 'funded').map((t) => t.name))} still need money this week.`, // NEW
  },
  propose: {
    reply: { add: 'Here’s a split. Nothing is saved until you approve it.', deduct: 'Here’s where it could come from. Nothing is saved until you approve it.' }, // deduct NEW
    title: (kind: EntryKind, c: number) => `${move(kind, c)}?`,
    tag: 'Not saved',
    approve: move,
    approving: (kind: EntryKind, c: number) => `${kind === 'add' ? 'Adding' : 'Taking'} ${formatCents(c)}…`, // NEW
    change: 'Change amounts',
    decline: 'Not now', // NEW
    why: 'Why this split:',
    rule: {
      due_soonest: 'bills due this week first, then the next one due.',
      due_last: 'what’s due last gives first, so this week stays funded longest.', // NEW
      chosen_target: 'you named the target.', // NEW
      never_below_zero: '',
    } satisfies Record<DemoProposal['rule'], string>,
    legend: { saved: 'Already saved', adding: 'Adding', left: 'Still saved', taking: 'Taking' },
    toGo: (d: number) => `${formatDollars(d)} to go`,
  },
  edit: {
    title: 'Change amounts',
    verb: { add: 'Allocated', deduct: 'Taken' },
    back: 'Back to suggestion',
    left: (c: number) => `${formatCents(c)} left to place`, // NEW
    over: (c: number) => `${formatCents(c)} too much`, // NEW
    holds: (name: string, c: number) => `${name} holds ${formatCents(c)}.`, // NEW
  },
  done: {
    title: (kind: EntryKind, c: number) => `${kind === 'add' ? 'Added' : 'Took'} ${formatCents(c)}`,
    tag: 'Saved',
    undone: 'Undone', // NEW
    by: (changed: boolean, time: string) => `Suggested by your assistant. ${changed ? 'Changed and approved' : 'Approved'} by you, ${time}.`,
    undo: 'Undo',
    undoing: 'Undoing…', // NEW
    reply: (kind: EntryKind, p: EntryPreview) => {
      const funded = p.targets.filter((t) => t.after.status === 'funded').map((t) => t.name)
      if (kind === 'deduct') return 'Done. You can undo it.' // NEW
      if (!funded.length) return 'Done.' // NEW
      return `Done. ${fullNamesList(funded)} ${funded.length === 1 ? 'is' : 'are'} funded${p.week.after.all_funded ? ' for this week' : ''}.`
    },
    undoneReply: 'Undone. The money is back where it was.', // NEW
  },
  declined: { title: (kind: EntryKind, c: number) => move(kind, c), tag: 'You said no', reply: 'OK. Nothing changed.' }, // NEW
  stop: {
    reply: (name: string, held: number) => `I can’t do that one. ${name} has ${formatCents(held)} saved.`,
    title: 'Stopped',
    tag: 'Nothing changed',
    why: (name: string, c: number) => `${formatCents(c)} is more than ${name} holds`,
    rule: 'A target can’t go below $0. This rule applies to you and your assistant.',
    asked: 'Asked for',
    saved: (name: string) => `Saved in ${name}`,
    short: 'Short',
    choose: 'Choose where it comes from',
    chooseMeta: 'You approve the split first', // NEW: the mock opened Deduct, which needs a sign-in
  },
  record: {
    title: 'Assistant activity',
    description: 'What it asked for, and what you decided.',
    back: 'Back',
    empty: { title: 'Nothing yet', body: 'Ask your assistant something, and it shows up here.' }, // NEW
    approved: 'You approved',
    waiting: 'Waiting for you', // NEW
    asked: 'You asked',
    suggested: 'It suggested',
    targets: (n: number) => (n === 1 ? '1 target' : `${n} targets`),
    rule: 'Rule used',
    rules: {
      due_soonest: 'Due this week first',
      due_last: 'Due last gives first', // NEW
      chosen_target: 'The target you named', // NEW
      never_below_zero: 'A target can’t go below $0',
    } satisfies Record<DemoProposal['rule'], string>,
    changed: 'You changed',
    added: 'You added',
    removed: 'You left out', // NEW
    result: 'Result', // NEW
    noApproval: 'No approval needed',
    can: 'What it can do',
    powers: [
      { label: 'See targets', value: 'Allowed' },
      { label: 'Save a change', value: 'Asks you first' },
      { label: 'Delete anything', value: 'Never' },
    ],
  },
}

/** The card inside a Claude chat, where Claude does the talking. All NEW. */
export const chatCopy = {
  loadFailed: 'This suggestion didn’t load',
  loadFailedBody: 'Nothing changed. Ask Claude to try again.',
  nothing: { title: 'Nothing to suggest', body: 'No target can take or give money right now.' },
  noFit: (c: number) => `${formatCents(c)} doesn’t fit in any target.`,
  /** Sent as the person's own message when they tap "Choose where it comes from". */
  elsewhere: (c: number) => `Take the ${formatCents(c)} from other targets instead.`,
}

export type Ask = {
  id: 'look' | 'paid' | 'couch' | 'elsewhere'
  /** What the person says, word for word. */
  text: string
  /** How the record names it. */
  title: string
  /** What the assistant calls. A look has none. */
  move?: { kind: EntryKind; amountCents: number; targetId?: string }
}

const RENT = '00000000-0000-4000-8000-000000000101' // api/internal/assistant/demo.go

export const asks = {
  paid: { id: 'paid', text: 'Got paid $420 from DoorDash. Put it where it helps most.', title: 'Add $420 from DoorDash', move: { kind: 'add', amountCents: 420_00 } },
  couch: { id: 'couch', text: 'Take $500 out of Rent for a couch.', title: 'Take $500 from Rent', move: { kind: 'deduct', amountCents: 500_00, targetId: RENT } },
  look: { id: 'look', text: 'What’s due this week?', title: 'Checked this week’s targets' },
  elsewhere: { id: 'elsewhere', text: 'Take the $500 from somewhere else.', title: 'Take $500 for a couch', move: { kind: 'deduct', amountCents: 500_00 } },
} satisfies Record<Ask['id'], Ask>
