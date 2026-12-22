import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { NoteCard } from './NoteCard'

const meta = {
  title: 'Components/NoteCard',
  component: NoteCard,
  tags: ['beta'],
  args: {
    title: 'Nothing yet?',
    children: 'It can take a minute. Peek in spam, or send it again. Each link works once, for 1 hour.',
  },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof NoteCard>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3ResetSent. */
export const Default: Story = {}

/** Board P3HomeFresh: a first-time tip that can be dismissed. */
export const Tip: Story = {
  args: {
    variant: 'tip',
    icon: 'sparkle',
    title: 'Got paid? Start here.',
    children: 'Tap Add funds, say how much, and pick which bills it goes to. The blocks fill as you go.',
    onDismiss: fn(),
  },
}
