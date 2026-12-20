import type { Meta, StoryObj } from '@storybook/react-vite'
import { ActionRow } from './ActionRow'

const meta = {
  title: 'Components/ActionRow',
  component: ActionRow,
  tags: ['beta'],
  args: { title: 'Already set some aside?', meta: 'Optional. Counts toward the first slices.', value: '$0', valueIsEmpty: true },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof ActionRow>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3SetupSplit. */
export const Empty: Story = {}

/** Board P3SetAsideAfter. */
export const WithValue: Story = { args: { meta: 'Slice 1 is covered, $114 toward slice 2.', value: '$900', valueIsEmpty: false } }
