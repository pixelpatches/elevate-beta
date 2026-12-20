import type { Meta, StoryObj } from '@storybook/react-vite'
import { AllocationStatus } from './AllocationStatus'

const meta = {
  title: 'Components/AllocationStatus',
  component: AllocationStatus,
  tags: ['beta'],
  decorators: [(Story) => <div className="w-90">{Story()}</div>],
  args: { verb: 'Allocated', placed: '$186', total: '$420', done: false },
} satisfies Meta<typeof AllocationStatus>

export default meta
type Story = StoryObj<typeof meta>

export const InProgress: Story = {}
export const AllPlaced: Story = { args: { placed: '$420', done: true } }
export const Deducted: Story = { args: { verb: 'Deducted', placed: '$60', total: '$60', done: true } }
