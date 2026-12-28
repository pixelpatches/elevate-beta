import type { Meta, StoryObj } from '@storybook/react-vite'
import { Tag } from './Tag'

const meta = {
  title: 'Components/Tag',
  component: Tag,
  tags: ['beta'],
  args: { children: 'Estimate' },
} satisfies Meta<typeof Tag>

export default meta
type Story = StoryObj<typeof meta>

export const Estimate: Story = {}

/** Beside the words it's about, never beside the number. */
export const InARow: Story = {
  render: (args) => (
    <p className="m-0 flex w-88 items-center justify-between gap-2 text-body">
      <span className="flex items-center gap-2 text-muted-foreground">
        Expected income <Tag {...args} />
      </span>
      <span className="font-medium">+$1,120</span>
    </p>
  ),
}
