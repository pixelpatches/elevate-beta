import type { Meta, StoryObj } from '@storybook/react-vite'
import { SummaryBox } from './SummaryBox'

const meta = {
  title: 'Components/SummaryBox',
  component: SummaryBox,
  tags: ['beta'],
  decorators: [(Story) => <div className="w-90">{Story()}</div>],
  args: {
    rows: [
      { label: 'From', value: 'Paycheck' },
      { label: 'This week after', value: '$1,255 of $1,255 · all funded' },
    ],
  },
} satisfies Meta<typeof SummaryBox>

export default meta
type Story = StoryObj<typeof meta>

export const AddFundsPreview: Story = {}

/** Board P5AdjustLess: in a sheet, with the outcome last. */
export const InASheet: Story = {
  args: {
    tone: 'sunken',
    rows: [
      { label: 'Elevate has', value: '$917.50' },
      { label: 'Adjustment', value: '−$15.00' },
      { label: 'Checking will show', value: '$902.50', total: true },
    ],
  },
  decorators: [(Story) => <div className="bg-card p-4">{Story()}</div>],
}
