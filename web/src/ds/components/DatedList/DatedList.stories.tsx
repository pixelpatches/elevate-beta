import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { DatedList } from './DatedList'

const open = fn()

const meta = {
  title: 'Components/DatedList',
  component: DatedList,
  tags: ['beta'],
  args: {
    label: 'What December held',
    items: [
      { id: 'rent', day: '1', weekday: 'Tue', date: 'Tue, Dec 1', title: 'Rent', detail: '5 slices · on time', amount: '$1,450', done: true, onOpen: open },
      { id: 'gym', day: '5', weekday: 'Sat', date: 'Sat, Dec 5', title: 'Gym', detail: 'Funded 2 days late', amount: '$45', done: true, onOpen: open },
      { id: 'car', day: '26', weekday: 'Sat', date: 'Sat, Dec 26', title: 'Car insurance', detail: '$85 moved to January', amount: '$136 / $221', onOpen: open },
    ],
  },
  decorators: [(Story) => <div className="w-88 max-w-full">{Story()}</div>],
} satisfies Meta<typeof DatedList>

export default meta
type Story = StoryObj<typeof meta>

/** Board P7MonthPastShort: a month that's over. */
export const Default: Story = {}

/** Board P7MonthNext: repeats that haven't started don't open, so no chevron. */
export const Planned: Story = {
  args: {
    label: 'What’s coming',
    items: [
      { id: 'rent', day: '1', weekday: 'Mon', date: 'Mon, Feb 1', title: 'Rent', detail: '4 slices · Feb 1, 8, 15, 22', amount: '$1,160' },
      { id: 'gym', day: '5', weekday: 'Fri', date: 'Fri, Feb 5', title: 'Gym', detail: 'Repeats monthly', amount: '$45' },
    ],
  },
}

/** Board P7MonthNow: funded targets fold into one line. The story taps it open. */
export const Folded: Story = {
  args: {
    label: 'Funded in January',
    fold: { label: '2 funded', detail: 'Rent, Gym', amount: '$1,495' },
    items: [
      { id: 'rent', day: '1', weekday: 'Fri', date: 'Fri, Jan 1', title: 'Rent', amount: '$1,450', done: true, onOpen: open },
      { id: 'gym', day: '5', weekday: 'Tue', date: 'Tue, Jan 5', title: 'Gym', amount: '$45', done: true, onOpen: open },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const line = canvas.getByRole('button', { name: /2 funded/ })
    await expect(line).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(line)
    await expect(line).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(canvas.getByRole('button', { name: 'Gym, Tue, Jan 5' }))
    await expect(open).toHaveBeenCalled()
  },
}
