import type { Meta, StoryObj } from '@storybook/react-vite'
import { BarLegend } from './BarLegend'

const meta = {
  title: 'Components/BarLegend',
  component: BarLegend,
  tags: ['beta'],
  args: {
    items: [
      { kind: 'progress', label: 'Already saved' },
      { kind: 'adding', label: 'Adding now' },
    ],
  },
} satisfies Meta<typeof BarLegend>

export default meta
type Story = StoryObj<typeof meta>

export const AddFunds: Story = {}
export const Deduct: Story = {
  args: {
    items: [
      { kind: 'progress', label: 'Still saved' },
      { kind: 'removed', label: 'Deducted' },
    ],
  },
}
