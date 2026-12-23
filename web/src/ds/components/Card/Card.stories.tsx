import type { Meta, StoryObj } from '@storybook/react-vite'
import { Card } from './Card'

const meta = {
  title: 'Components/Card',
  component: Card,
  tags: ['beta'],
  args: {
    children: <p className="m-0 text-small text-soft-foreground">$400 or less stays one target. It shows up in Coming up the week it’s due.</p>,
  },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof Card>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3SetupSingle. */
export const Raised: Story = {}

/** Inside a sheet or another card ("Where it lands", board P3SetAsideSheet). */
export const Sunken: Story = { args: { tone: 'sunken' } }

/** Good news about a funded target (board P5TargetFunded). */
export const Funded: Story = { args: { tone: 'funded', children: <p className="m-0 text-body font-semibold">Done with a week to spare.</p> } }
