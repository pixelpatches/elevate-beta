import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { InlineMessage } from './InlineMessage'

const meta = {
  title: 'Components/InlineMessage',
  component: InlineMessage,
  tags: ['beta'],
  args: { tone: 'attention', title: 'That didn’t go through.', children: 'Nothing was added. Check your connection, then try again.' },
  decorators: [(Story) => <div className="w-92">{Story()}</div>],
} satisfies Meta<typeof InlineMessage>

export default meta
type Story = StoryObj<typeof meta>

export const Attention: Story = { args: { live: 'assertive' } }

export const WithTryAgain: Story = {
  args: {
    title: 'We couldn’t load your week.',
    children: 'Your money is safe; this is just the connection.',
    action: { label: 'Try again', icon: 'refresh', onClick: fn() },
  },
}

export const Info: Story = {
  args: { tone: 'info', title: 'Geico loses its funded check.', children: 'It drops below $194. The win stays in your history.' },
}

export const Funded: Story = {
  args: { tone: 'funded', title: 'All set for this week.', children: 'Every slice due by Sunday is funded.' },
}

export const OfflineBanner: Story = {
  args: {
    tone: 'offline',
    layout: 'banner',
    title: 'You’re offline.',
    children: 'Showing your week as of 9:41 AM. Adding and deducting need a connection.',
  },
}
