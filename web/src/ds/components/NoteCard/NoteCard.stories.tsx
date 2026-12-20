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
    icon: 'plus',
    title: 'Got paid? Start here.',
    children: 'Tap Add funds, say how much, and pick which bills it goes to. The blocks fill as you go.',
    onDismiss: fn(),
  },
}

/** Board P3HomeAllFunded: an optional next step, on a dashed card. */
export const Offer: Story = {
  args: {
    variant: 'offer',
    title: 'Want a head start?',
    children: 'Next week’s slices are first in line: Mortgage slice 2, $786 due Jan 1. Add funds will suggest it.',
  },
}
