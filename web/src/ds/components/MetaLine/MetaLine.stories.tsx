import type { Meta, StoryObj } from '@storybook/react-vite'
import { MetaLine } from './MetaLine'

const meta = {
  title: 'Components/MetaLine',
  component: MetaLine,
  tags: ['beta'],
  args: { items: ['Checking A', 'Monthly'], icon: 'wallet' },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof MetaLine>

export default meta
type Story = StoryObj<typeof meta>

/** Board TypeSetupSplitAfter: under the amount and due date. */
export const Default: Story = {}

export const NoIcon: Story = { args: { items: ['Slice 2 of 4', 'Repeats monthly', 'Checking A'], icon: undefined } }
