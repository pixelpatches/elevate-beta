import type { Meta, StoryObj } from '@storybook/react-vite'
import { Card } from '../Card/Card'
import { BarChart } from './BarChart'

const weeks = [
  { id: '1', label: 'Dec 1–7', amount: 2000, value: '$20' },
  { id: '2', label: 'Dec 8–14', amount: 3000, value: '$30' },
  { id: '3', label: 'Dec 15–21', amount: 3300, value: '$33' },
  { id: '4', label: 'Dec 22–28', amount: 4500, value: '$45' },
]
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const meta = {
  title: 'Components/BarChart',
  component: BarChart,
  tags: ['beta'],
  args: { label: 'Deposits per day, by week', bars: weeks, line: { amount: 3700, label: '$37 needed' } },
  decorators: [(Story) => <Card className="w-88">{Story()}</Card>],
} satisfies Meta<typeof BarChart>

export default meta
type Story = StoryObj<typeof meta>

/** Insights: which weeks met the pace needed. */
export const Weeks: Story = {}

/** Well ahead: the first bars pass the line, so its words move above them. */
export const Ahead: Story = { args: { line: { amount: 900, label: '$9 needed' } } }

/** Nothing to compare with. */
export const NoLine: Story = { args: { line: undefined } }

/** More than six bars scroll sideways, with the newest in view. */
export const Year: Story = {
  args: { label: 'Deposits per day, by month', bars: months.map((m, i) => ({ id: m, label: m, amount: 2000 + i * 200, value: `$${20 + i * 2}` })) },
}

/** A week without a deposit keeps its place. */
export const EmptyWeek: Story = { args: { bars: weeks.map((w, i) => (i === 1 ? { ...w, amount: 0, value: '$0' } : w)) } }
