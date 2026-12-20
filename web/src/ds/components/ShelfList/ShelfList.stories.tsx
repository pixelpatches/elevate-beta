import type { Meta, StoryObj } from '@storybook/react-vite'
import { ShelfList } from './ShelfList'

const meta = {
  title: 'Components/ShelfList',
  component: ShelfList,
  tags: ['beta'],
  args: {
    title: 'On the shelf',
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

/** Quiet week (board P3QuietRunway): the same list under "Later". */
export const Later: Story = { args: { title: 'Later' } }
