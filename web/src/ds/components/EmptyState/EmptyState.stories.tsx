import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { Button } from '../../primitives/Button/Button'
import { EmptyState } from './EmptyState'

const meta = {
  title: 'Components/EmptyState',
  component: EmptyState,
  tags: ['beta'],
  args: { title: 'No targets yet', children: 'Add your first bill or goal and Elevate will slice it into weekly bites.' },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof EmptyState>

export default meta
type Story = StoryObj<typeof meta>

export const FirstTime: Story = {
  args: { action: <Button icon="plus" fullWidth onClick={fn()}>Add a target</Button> },
}

export const AllDone: Story = {
  args: {
    title: 'No targets right now',
    children: 'Every bill is paid off or removed. Add the next one when it shows up.',
    action: <Button variant="secondary" fullWidth onClick={fn()}>Add a target</Button>,
  },
}

export const Filtered: Story = {
  args: {
    art: 'inbox',
    size: 'inline',
    title: 'Nothing in Cash box',
    children: 'No targets live in this account. Try All accounts.',
    action: <Button variant="text" onClick={fn()}>Show all accounts</Button>,
  },
}

export const Inline: Story = {
  args: {
    art: 'none',
    size: 'inline',
    title: 'No saved sources yet',
    children: 'Type where this money came from. We’ll remember it for next time.',
  },
}
