import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { Toast } from './Toast'

const meta = {
  title: 'Components/Toast',
  component: Toast,
  tags: ['beta'],
  args: {
    message: 'Added $420 to Mortgage and Property Tax.',
    detail: 'Mortgage slice is funded.',
    action: { label: 'Undo', onClick: fn() },
    onTimeout: fn(),
  },
  decorators: [(Story) => <div className="w-90">{Story()}</div>],
} satisfies Meta<typeof Toast>

export default meta
type Story = StoryObj<typeof meta>

export const UndoAdd: Story = {}

export const UndoDeduct: Story = {
  args: { message: 'Deducted $60 from Geico.', detail: undefined },
}

export const Undone: Story = {
  args: { message: 'Undone. Geico is back to $120.', detail: 'Pace is back to $86/day.', action: undefined, duration: 2000 },
}

export const Offline: Story = {
  args: { message: 'Adding funds needs a connection. We’ll be ready when you’re back online.', detail: undefined, action: undefined },
}
