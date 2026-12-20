import type { Meta, StoryObj } from '@storybook/react-vite'
import { Gauge } from './Gauge'

const meta = {
  title: 'Components/Gauge',
  component: Gauge,
  tags: ['beta'],
  args: {
    madeCents: 80500,
    neededCents: 125500,
    markCents: 54000,
    value: '$805',
    caption: '+$265 past today’s mark',
    label: '$805 of $1,255 this week; today’s mark is $540',
  },
  decorators: [(Story) => <div className="w-88 pt-12">{Story()}</div>],
} satisfies Meta<typeof Gauge>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3GaugeFinal, ahead of today's mark. */
export const Ahead: Story = {}

/** Board P3GaugeFinal, behind: orchid stripes fill the gap to the tick. */
export const Behind: Story = {
  args: { madeCents: 38000, value: '$380', caption: '$160 to today’s mark', label: '$380 of $1,255 this week; today’s mark is $540' },
}

/** Nothing made yet (board P3HomeFresh). */
export const Empty: Story = {
  args: { madeCents: 0, markCents: 7800, value: '$0', caption: 'of $991 due this week', label: '$0 of $991 this week; today’s mark is $78' },
}

/** Everything due this week is funded (board P3HomeAllFunded). */
export const Full: Story = {
  args: { funded: true, madeCents: 125500, markCents: undefined, value: '$1,255', caption: 'all of this week, funded', label: 'All $1,255 of this week is funded' },
}
