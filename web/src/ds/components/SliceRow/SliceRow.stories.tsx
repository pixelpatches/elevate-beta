import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { FundedMark } from '../TargetRow/TargetRow'
import { SliceRow } from './SliceRow'

const meta = {
  title: 'Components/SliceRow',
  component: SliceRow,
  tags: ['beta'],
  args: { title: 'Slice 2', aside: 'Sun, Jan 3', savedCents: 0, goalCents: 78575, amounts: '$0.00 / $785.75', onClick: fn() },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof SliceRow>

export default meta
type Story = StoryObj<typeof meta>

export const Later: Story = {}

/** The slice money goes to next. */
export const Current: Story = {
  args: { title: 'Slice 1 · Sun, Dec 27', aside: 'Up next', current: true, savedCents: 45000, amounts: '$450.00 / $785.75' },
}

export const Funded: Story = {
  args: { title: 'Slice 1 · Sun, Dec 27', aside: <FundedMark />, funded: true, savedCents: 78575, amounts: '$785.75 / $785.75' },
}

/** Its day passed; what was left moved to the slices after it. */
export const RolledOver: Story = {
  args: { title: 'Slice 1 · Sun, Dec 20', aside: 'Rolled over', savedCents: 45000, amounts: '$450.00 / $785.75' },
}

/** Board P5TargetSplit. */
export const List: Story = {
  render: () => (
    <div className="flex flex-col gap-2">
      <SliceRow title="Slice 1 · Sun, Dec 27" aside="Up next" current savedCents={45000} goalCents={78575} amounts="$450.00 / $785.75" onClick={fn()} />
      <SliceRow title="Slice 2" aside="Sun, Jan 3" savedCents={0} goalCents={78575} amounts="$0.00 / $785.75" onClick={fn()} />
      <SliceRow title="Slice 3" aside="Sun, Jan 10" savedCents={0} goalCents={78575} amounts="$0.00 / $785.75" onClick={fn()} />
    </div>
  ),
}

/** Board P5AcctDetails: the targets kept in one account. */
export const OnAnAccount: Story = {
  render: () => (
    <div className="flex flex-col gap-2">
      <SliceRow affordance="side" title="Phone" aside={<FundedMark />} funded savedCents={26000} goalCents={26000} amounts="$260.00 / $260.00" onClick={fn()} />
      <SliceRow affordance="side" title="Internet" aside="due Jan 9" savedCents={1750} goalCents={9000} amounts="$17.50 / $90.00" onClick={fn()} />
    </div>
  ),
}
