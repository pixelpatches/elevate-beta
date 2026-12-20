import type { Meta, StoryObj } from '@storybook/react-vite'
import { PaceCard } from './PaceCard'

const meta = {
  title: 'Components/PaceCard',
  component: PaceCard,
  tags: ['beta'],
  args: { actual: '$131', needed: '$124' },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof PaceCard>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3HomeNormal: ahead of the pace you need. */
export const Ahead: Story = {}

/** Behind: same layout, the numbers tell the story. No red, ever. */
export const Behind: Story = { args: { actual: '$48', needed: '$124' } }
