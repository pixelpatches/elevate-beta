import type { Meta, StoryObj } from '@storybook/react-vite'
import { MetaLine } from './MetaLine'

const meta = {
  title: 'Components/MetaLine',
  component: MetaLine,
  tags: ['beta'],
  args: { items: ['$3,143.02', 'Due Fri, Jan 15', 'Monthly', 'Checking A'] },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof MetaLine>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3SetupSplit. */
export const Default: Story = {}
