import type { Meta, StoryObj } from '@storybook/react-vite'
import { IntroList } from './IntroList'

const meta = {
  title: 'Components/IntroList',
  component: IntroList,
  tags: ['beta'],
  args: {
    items: [
      { icon: 'wallet', title: 'Name where the money lives', body: 'An account is just a nickname, like Checking or Cash box.' },
      { icon: 'target', title: 'Add what you’re saving for', body: 'Bills, or anything else, like a new mattress. Big ones get split into weekly bites.' },
      { icon: 'sparkle', title: 'Watch the blocks fill', body: 'Every dollar you log moves a bar. That’s the fun part.' },
    ],
  },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof IntroList>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3SetupWelcome. */
export const Welcome: Story = {}
