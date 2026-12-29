import type { Meta, StoryObj } from '@storybook/react-vite'
import { ActionRow } from './ActionRow'

const meta = {
  title: 'Components/ActionRow',
  component: ActionRow,
  tags: ['beta'],
  args: { title: 'Already set some aside?', meta: 'Optional. Counts toward the first slices.', value: '$0', valueIsEmpty: true },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof ActionRow>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3SetupSplit. */
export const Empty: Story = {}

/** Board P3SetAsideAfter. */
export const WithValue: Story = { args: { meta: 'Slice 1 is covered, $114 toward slice 2.', value: '$900', valueIsEmpty: false } }

/** Edit target: one row per field. A long value wraps instead of pushing the title out. */
export const LongValue: Story = { args: { title: 'Name', meta: 'was Internet', value: 'Internet and the television package', valueIsEmpty: false } }

/** Edit target: a changed row says what it was, in amber until it's saved. */
export const Changed: Story = {
  args: { title: 'Amount', meta: <span className="text-attention">was $3,200.00</span>, value: '$3,500.00', valueIsEmpty: false },
}

/** Home when the week is all funded: opens Add funds (signed off 2026-12-22). */
export const Suggestion: Story = {
  args: {
    title: 'Want a head start?',
    meta: 'Next week’s slices are first in line: Mortgage slice 2, $786 due Jan 1. Add funds will suggest it.',
    value: undefined,
  },
}

/** Board P5AdjustDone: a reminder on the account's page after “Not now”. */
export const Reminder: Story = {
  args: { icon: 'alert', title: 'Targets count on $15.00 more', meta: 'Deduct it when you’re ready', value: undefined },
}
