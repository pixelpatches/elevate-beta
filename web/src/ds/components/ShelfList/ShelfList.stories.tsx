import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { ShelfList } from './ShelfList'

const funded = {
  label: '4 more funded for later',
  items: [
    { id: 'netflix', title: 'Netflix', detail: '$23 funded', goalCents: 2299, dueIn: '11 days' },
    { id: 'gym', title: 'Gym', detail: '$45 funded', goalCents: 4500, dueIn: '14 days' },
    { id: 'phone', title: 'Phone plan', detail: '$70 funded', goalCents: 7000, dueIn: '19 days' },
    { id: 'insurance', title: 'Renters insurance', detail: '$180 funded', goalCents: 18000, dueIn: '32 days' },
  ],
}

const meta = {
  title: 'Components/ShelfList',
  component: ShelfList,
  tags: ['beta'],
  args: {
    title: 'On the shelf',
    onOpen: fn(),
    items: [
      { id: 'geico', title: 'Geico', saved: '$120', goal: '$194', savedCents: 12000, goalCents: 19400, dueIn: '13 days' },
      { id: 'water', title: 'Water', saved: '$0', goal: '$62', savedCents: 0, goalCents: 6200, dueIn: '18 days' },
      { id: 'mortgage-2', title: 'Mortgage · slice 2', saved: '$0', goal: '$786', savedCents: 0, goalCents: 78575, dueIn: '12 days' },
    ],
  },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof ShelfList>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3HomeNormal. Swipe a row left to peek at its days left (board RunwayShelfPeekRow). */
export const Default: Story = {}

/** A tap anywhere on a row opens Target details. */
export const OpensDetails: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Geico, due in 13 days' }))
    await expect(args.onOpen).toHaveBeenCalledWith('geico')
  },
}

/** Quiet week (board P3QuietRunway): the same list under "Later". */
export const Later: Story = { args: { title: 'Later' } }

/** Board P3ShelfFundedClosed. Funded targets fold into one line at the end. Tap it. */
export const FundedClosed: Story = { args: { funded } }

/** Board P3ShelfFundedOpen. The story taps the line for you; tap again to close. */
export const FundedOpen: Story = {
  args: { funded },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const line = canvas.getByRole('button', { name: '4 more funded for later' })
    await expect(line).toHaveAttribute('aria-expanded', 'false')
    await expect(canvas.queryByText('Netflix')).not.toBeVisible()
    await userEvent.click(line)
    await expect(line).toHaveAttribute('aria-expanded', 'true')
    // The rows fade in, so wait for them.
    await waitFor(() => expect(canvas.getByText('Netflix')).toBeVisible())
  },
}

/** Everything due later is funded: the heading and the line, nothing else. */
export const OnlyFunded: Story = { args: { items: [], funded } }
