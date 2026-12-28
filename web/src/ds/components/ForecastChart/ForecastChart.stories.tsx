import type { Meta, StoryObj } from '@storybook/react-vite'
import { Card } from '../Card/Card'
import { ForecastChart } from './ForecastChart'

const due = [
  { day: 17, cents: 9000 },
  { day: 23, cents: 21000 },
  { day: 35, cents: 131000 },
  { day: 44, cents: 139000 },
  { day: 46, cents: 155000 },
  { day: 54, cents: 170000 },
]

const meta = {
  title: 'Components/ForecastChart',
  component: ForecastChart,
  tags: ['beta'],
  args: {
    days: 62,
    haveCents: 25000,
    withIncomeCents: 223400,
    due,
    mark: { day: 35, cents: 131000, label: 'Today’s money runs out', date: 'Feb 1' },
    endLabel: 'Feb 28',
    label: '$1,450 short for February. Today’s money runs out, Feb 1.',
  },
  decorators: [(Story) => <Card className="w-88">{Story()}</Card>],
} satisfies Meta<typeof ForecastChart>

export default meta
type Story = StoryObj<typeof meta>

/** Today's money runs out on Feb 1, and expected income keeps every bill covered. */
export const ShortForNow: Story = {}

/** The steps climb over the dashed line too, on Feb 1. */
export const StillShort: Story = {
  args: {
    withIncomeCents: 149000,
    mark: { day: 35, cents: 131000, label: 'Short $360', short: true, date: 'Feb 1' },
    label: '$1,450 short for February. Short $360, Feb 1.',
  },
}

/** Today's money is enough, so there's no estimate to draw. */
export const Covered: Story = {
  args: {
    haveCents: 185000,
    withIncomeCents: undefined,
    mark: { day: 62, cents: 185000, label: '$150 to spare', date: 'Feb 28' },
    label: 'Covered through February. $150 to spare, Feb 28.',
  },
}

/** A tight date near an edge: its words move in, and that edge's own label steps aside. */
export const NearTheStart: Story = {
  args: { haveCents: 2000, withIncomeCents: 60000, due: [{ day: 3, cents: 9000 }, { day: 40, cents: 40000 }], mark: { day: 3, cents: 9000, label: 'Short $41', short: true, date: 'Dec 31' }, label: 'Short $41 on Dec 31.' },
}
