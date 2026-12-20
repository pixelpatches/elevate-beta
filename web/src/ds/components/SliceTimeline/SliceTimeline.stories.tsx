import type { Meta, StoryObj } from '@storybook/react-vite'
import { SliceTimeline } from './SliceTimeline'

const meta = {
  title: 'Components/SliceTimeline',
  component: SliceTimeline,
  tags: ['beta'],
  args: {
    label: 'Weekly slices',
    items: [
      { id: 1, title: 'Slice 1 of 4', due: 'Due Fri, Dec 25', amount: '$785.75', mark: 'current' },
      { id: 2, title: 'Slice 2 of 4', due: 'Due Fri, Jan 1', amount: '$785.75' },
      { id: 3, title: 'Slice 3 of 4', due: 'Due Fri, Jan 8', amount: '$785.75' },
      { id: 4, title: 'Slice 4 of 4', due: 'Due Fri, Jan 15', amount: '$785.77' },
    ],
  },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof SliceTimeline>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3SetupSplit. */
export const Split: Story = {}

/** Board P3SetupSplitShort: slice 1's day already passed. */
export const LateSlice: Story = {
  args: {
    items: [
      { id: 1, title: 'Slice 1 of 2', due: 'Due Mon, Dec 21', late: '2 days late', amount: '$551.00', mark: 'current' },
      { id: 2, title: 'Slice 2 of 2', due: 'Due Mon, Dec 28', amount: '$551.00' },
    ],
  },
}

/** Board P3SetAsideAfter: a head start covers slice 1. The feature passes a sm ProgressBar in `progress`. */
export const Covered: Story = {
  args: {
    items: [
      { id: 1, title: 'Slice 1 of 4', due: 'Due Fri, Dec 25', amount: '$785.75', mark: 'covered' },
      { id: 2, title: 'Slice 2 of 4', due: 'Due Fri, Jan 1', amount: '$785.75' },
    ],
  },
}
