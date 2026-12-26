import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, userEvent, within } from 'storybook/test'
import { ViewToggle } from './ViewToggle'

const meta = {
  title: 'Components/ViewToggle',
  component: ViewToggle,
  tags: ['beta'],
  args: {
    label: 'Home view',
    options: [
      { value: 'week', label: 'Week' },
      { value: 'month', label: 'Month' },
    ],
    value: 'week',
    onValueChange: () => {},
  },
  render: function Render(args) {
    const [value, setValue] = useState(args.value)
    return <ViewToggle {...args} value={value} onValueChange={setValue} />
  },
  decorators: [(Story) => <div className="flex">{Story()}</div>],
} satisfies Meta<typeof ViewToggle>

export default meta
type Story = StoryObj<typeof meta>

/** Board P7HomeWeek: Home opens on Week. */
export const Default: Story = {}

/** Board P7MonthNow. */
export const SecondOn: Story = { args: { value: 'month' } }

/** One tap switches; the pressed state moves with it. */
export const Switches: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Month' }))
    await expect(canvas.getByRole('button', { name: 'Month' })).toHaveAttribute('aria-pressed', 'true')
    await expect(canvas.getByRole('button', { name: 'Week' })).toHaveAttribute('aria-pressed', 'false')
  },
}
