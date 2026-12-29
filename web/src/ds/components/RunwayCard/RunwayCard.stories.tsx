import type { Meta, StoryObj } from '@storybook/react-vite'
import { RunwayCard } from './RunwayCard'

const meta = {
  title: 'Components/RunwayCard',
  component: RunwayCard,
  tags: ['beta'],
  args: {
    title: 'Nothing due this week',
    description: 'Here’s what’s coming. A head start now means a calmer week later.',
    items: [
      { id: 'geico', title: 'Geico', saved: '$120', goal: '$194', savedCents: 12000, goalCents: 19400, daysLeft: 13 },
      { id: 'xfinity', title: 'Xfinity', saved: '$95', goal: '$315', savedCents: 9500, goalCents: 31500, daysLeft: 19 },
      { id: 'gng', title: 'GNG', saved: '$80', goal: '$116', savedCents: 8000, goalCents: 11600, daysLeft: 26 },
    ],
  },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof RunwayCard>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3QuietRunway (quiet week, option D). */
export const Default: Story = {}

/** Only one thing coming up: no connecting line. */
export const One: Story = { args: { items: [{ id: 'geico', title: 'Geico', saved: '$0', goal: '$194', savedCents: 0, goalCents: 19400, daysLeft: 9 }] } }
