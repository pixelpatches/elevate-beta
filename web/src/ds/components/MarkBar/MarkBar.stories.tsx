import type { Meta, StoryObj } from '@storybook/react-vite'
import { MarkBar } from './MarkBar'

const meta = {
  title: 'Components/MarkBar',
  component: MarkBar,
  tags: ['beta'],
  args: {
    goalCents: 19346,
    savedCents: 12000,
    markCents: 12652,
    label: 'Geico',
    valueText: '$120.00 of $193.46 saved, $7 to today’s mark',
  },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof MarkBar>

export default meta
type Story = StoryObj<typeof meta>

/** Board P5TargetDetails: a little behind, so stripes fill the gap to the mark. */
export const Behind: Story = {}

/** Board P5TargetSplit: past the mark, so the tick sits on the saved part. */
export const Ahead: Story = {
  args: { goalCents: 314302, savedCents: 45000, markCents: 42000, label: 'Mortgage', valueText: '$450.00 of $3,143.02 saved, $30 past today’s mark' },
}

/** Nothing saved yet: only the gap shows. */
export const Empty: Story = { args: { savedCents: 0, markCents: 4000, valueText: '$0.00 of $193.46 saved, $40 to today’s mark' } }

/** No mark: the due day passed, or this slice rolled over. */
export const NoMark: Story = { args: { markCents: undefined, valueText: '$120.00 of $193.46 saved' } }

/** Board P5TargetFunded. */
export const Funded: Story = { args: { goalCents: 20500, savedCents: 20500, markCents: undefined, funded: true, label: 'Harmony', valueText: '$205.00 funded' } }
