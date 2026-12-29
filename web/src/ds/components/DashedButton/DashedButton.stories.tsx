import type { Meta, StoryObj } from '@storybook/react-vite'
import { DashedButton } from './DashedButton'

const meta = {
  title: 'Components/DashedButton',
  component: DashedButton,
  tags: ['beta'],
  args: { children: 'Add another account' },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof DashedButton>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3SetupAccounts. */
export const Default: Story = {}
