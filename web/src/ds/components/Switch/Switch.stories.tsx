import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, userEvent, within } from 'storybook/test'
import { Switch } from './Switch'

const meta = {
  title: 'Components/Switch',
  component: Switch,
  tags: ['beta'],
  args: {
    label: 'Haptics',
    description: 'Little buzzes when you tap and win.',
    checked: true,
    onCheckedChange: () => {},
  },
  render: function Render(args) {
    const [on, setOn] = useState(args.checked)
    return <Switch {...args} checked={on} onCheckedChange={setOn} />
  },
  decorators: [(Story) => <div className="w-80">{Story()}</div>],
} satisfies Meta<typeof Switch>

export default meta
type Story = StoryObj<typeof meta>

/** The Menu's Haptics setting, on. */
export const On: Story = {}

export const Off: Story = { args: { checked: false } }

/** No help line: just the label. */
export const LabelOnly: Story = { args: { description: undefined } }

export const Disabled: Story = { args: { disabled: true } }

/**
 * Tap anywhere on the row, or press Space when it has focus. Watch the
 * Interactions tab: the switch goes off, then on again.
 */
export const Toggle: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const sw = canvas.getByRole('switch', { name: 'Haptics' })
    await expect(sw).toBeChecked()
    await userEvent.click(canvas.getByText('Haptics'))
    await expect(sw).not.toBeChecked()
    sw.focus()
    await userEvent.keyboard(' ')
    await expect(sw).toBeChecked()
  },
}
