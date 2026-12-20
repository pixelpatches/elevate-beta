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
