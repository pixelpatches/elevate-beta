import type { Meta, StoryObj } from '@storybook/react-vite'
import { IconButton } from '../../primitives/IconButton/IconButton'
import { ListRow } from './ListRow'

const meta = {
  title: 'Components/ListRow',
  component: ListRow,
  tags: ['beta'],
  args: { icon: 'wallet', title: 'Checking A', meta: 'Just added' },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof ListRow>

export default meta
type Story = StoryObj<typeof meta>

/** An account in Setup, with its rename pencil (board P3SetupAccounts). */
export const Account: Story = {
  args: { action: <IconButton icon="pencil" label="Rename Checking A" variant="ghost" /> },
}

/** A target in Setup. No pencil until target editing ships (D104). */
export const Target: Story = {
  args: { icon: 'target', title: 'Mortgage', meta: '4 weekly slices · due Jan 15 · Checking A' },
}

/** A row that was just added rises in. */
export const JustAdded: Story = { args: { fresh: true, title: 'Cash box' } }

export const LongName: Story = {
  args: { title: 'The emergency fund for the car and the dog', meta: '$1,250 · due Mar 3 · Joint savings account' },
}
