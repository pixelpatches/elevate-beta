import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { Celebration } from './Celebration'

const meta = {
  title: 'Components/Celebration',
  component: Celebration,
  tags: ['beta'],
  args: {
    eyebrow: 'Your first funded target',
    title: 'Harmony is handled.',
    body: '$205, three days early. Every funded target lands in See your wins.',
    actionLabel: 'Back to Home',
    onAction: fn(),
  },
  parameters: { layout: 'fullscreen' },
  decorators: [(Story) => <div className="h-dvh">{Story()}</div>],
} satisfies Meta<typeof Celebration>

export default meta
type Story = StoryObj<typeof meta>

/** Phase 3 board “First win takeover”. Shows once ever per household. */
export const FirstWin: Story = {}
