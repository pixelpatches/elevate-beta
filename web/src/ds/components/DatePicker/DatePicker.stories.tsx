import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, userEvent, within } from 'storybook/test'
import { DatePicker } from './DatePicker'

const meta = {
  title: 'Components/DatePicker',
  component: DatePicker,
  tags: ['beta'],
  args: { label: 'Due date', value: '2027-01-15', today: '2026-12-19', min: '2026-12-19', onValueChange: () => {} },
  render: function Render(args) {
    const [value, setValue] = useState(args.value)
    return <DatePicker {...args} value={value} onValueChange={setValue} />
  },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof DatePicker>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3SetupDue: January 15 picked. */
export const Default: Story = {}

/** Nothing picked yet: opens on this month, today has a small dot, past days are dimmed. */
export const NothingPicked: Story = { args: { value: null } }

/**
 * Lesson 4: keyboard test. Click a day, then the arrow keys move focus by
 * day and week, and Enter picks. Watch it in the Interactions tab.
 */
export const KeyboardPick: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Friday, January 15, 2027' }))
    await userEvent.keyboard('{ArrowDown}{ArrowRight}{Enter}')
    await expect(canvas.getByRole('button', { name: 'Saturday, January 23, 2027' })).toHaveAttribute('aria-pressed', 'true')
  },
}
