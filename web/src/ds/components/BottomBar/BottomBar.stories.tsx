import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { BottomBar } from './BottomBar'

const meta = {
  title: 'Components/BottomBar',
  component: BottomBar,
  tags: ['beta'],
  args: { onMenu: fn(), onDeduct: fn(), onAdd: fn() },
  parameters: { layout: 'fullscreen' },
  decorators: [(Story) => <div className="h-72">{Story()}</div>],
} satisfies Meta<typeof BottomBar>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3HomeNormal: Menu on the left, Deduct and Add funds on the right. */
export const Default: Story = {}

/** Offline: dimmed but still tappable, so a tap can explain why. */
export const Offline: Story = { args: { dimmed: true } }
