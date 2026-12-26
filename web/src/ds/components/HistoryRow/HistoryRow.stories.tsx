import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { HistoryRow } from './HistoryRow'

const meta = {
  title: 'Components/HistoryRow',
  component: HistoryRow,
  tags: ['beta'],
  args: { icon: 'plus', title: 'Paycheck', meta: 'Dec 12 · part of $420', amount: '+$60.00', onClick: fn() },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof HistoryRow>

export default meta
type Story = StoryObj<typeof meta>

export const Added: Story = {}

export const Deducted: Story = { args: { icon: 'minus', title: 'Pharmacy', meta: 'Dec 16 · Checking A', amount: '−$20.00' } }

export const StartingAmount: Story = { args: { icon: 'target', title: 'Starting amount', meta: 'Dec 5 · when you set it up', amount: '+$80.00' } }

/** Board P5PaidTargetDone: its money left the account. */
export const Paid: Story = { args: { icon: 'banknote', title: 'Paid', meta: 'Dec 24 · left Checking', amount: '−$260.00' } }

/** Board P5AdjustDone, on an account's page. */
export const Adjustment: Story = { args: { icon: 'adjust', title: 'Adjustment', meta: 'Dec 23 · groceries I didn’t log', amount: '−$15.00' } }

/** A long name is cut short; the date and amount always show. */
export const LongName: Story = { args: { title: 'Farmers market stall, December weekends', meta: 'Dec 20 · part of $1,240 · slices 1 and 2' } }

/** Board P5TargetDetails: newest first. */
export const List: Story = {
  render: () => (
    <div className="-mx-2 flex flex-col gap-0.5">
      <HistoryRow icon="plus" title="Paycheck" meta="Dec 12 · part of $420" amount="+$60.00" onClick={fn()} />
      <HistoryRow icon="minus" title="Pharmacy" meta="Dec 16 · Checking A" amount="−$20.00" onClick={fn()} />
      <HistoryRow icon="target" title="Starting amount" meta="Dec 5 · when you set it up" amount="+$80.00" onClick={fn()} />
    </div>
  ),
}
