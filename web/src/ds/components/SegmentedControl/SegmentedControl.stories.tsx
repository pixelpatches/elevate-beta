import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, userEvent, within } from 'storybook/test'
import { SegmentedControl } from './SegmentedControl'

const meta = {
  title: 'Components/SegmentedControl',
  component: SegmentedControl,
  tags: ['beta'],
  args: {
    label: 'Spent from',
    icon: 'filter',
    options: [
      { value: 'all', label: 'All' },
      { value: 'a', label: 'Checking' },
      { value: 'b', label: 'Cash box' },
    ],
    value: 'all',
    onValueChange: () => {},
  },
  render: function Render(args) {
    const [value, setValue] = useState(args.value)
    return <SegmentedControl {...args} value={value} onValueChange={setValue} />
  },
  decorators: [(Story) => <div className="w-88 max-w-full">{Story()}</div>],
} satisfies Meta<typeof SegmentedControl>

export default meta
type Story = StoryObj<typeof meta>

/** Deduct step 2: which account's targets to show. */
export const Default: Story = {}

/** More than fits: the segments scroll sideways, the label stays put. */
export const ManyOptions: Story = {
  args: {
    options: [
      { value: 'all', label: 'All' },
      { value: 'a', label: 'Checking' },
      { value: 'b', label: 'Cash box' },
      { value: 'c', label: 'Joint savings' },
      { value: 'd', label: 'Holiday jar' },
    ],
  },
}

/** Arrow keys move between segments, like any radio group. */
export const ArrowKeys: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('radio', { name: 'All' }))
    await userEvent.keyboard('{ArrowRight}')
    await expect(canvas.getByRole('radio', { name: 'Checking' })).toBeChecked()
  },
}
