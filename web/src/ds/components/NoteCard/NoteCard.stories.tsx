import type { Meta, StoryObj } from '@storybook/react-vite'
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
