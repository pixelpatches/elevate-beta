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
    haveCents: [25000, 223400],
    due,
    mark: { day: 35, cents: 137000, label: '$60 to spare', date: 'Feb 1' },
    endLabel: 'Feb 28',
    label: 'Covered through February. The closest call is Feb 1, with $60 to spare.',
  },
  decorators: [(Story) => <Card className="w-88">{Story()}</Card>],
} satisfies Meta<typeof ForecastChart>

export default meta
type Story = StoryObj<typeof meta>

/** The dashed line stays above the steps, so every bill is covered. */
export const Covered: Story = {}

/** The steps climb over the dashed line on Feb 1. */
export const Short: Story = {
  args: {
    haveCents: [25000, 149000],
    mark: { day: 35, cents: 131000, label: 'Short $360', short: true, date: 'Feb 1' },
    label: 'Short $360 on Feb 1.',
  },
}

/** A tight date near an edge: its words move in, and that edge's own label steps aside. */
export const NearTheStart: Story = {
  args: { haveCents: [2000, 60000], due: [{ day: 3, cents: 9000 }, { day: 40, cents: 40000 }], mark: { day: 3, cents: 9000, label: 'Short $41', short: true, date: 'Dec 31' }, label: 'Short $41 on Dec 31.' },
}
