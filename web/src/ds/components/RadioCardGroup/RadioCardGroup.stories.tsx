import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, userEvent, within } from 'storybook/test'
import { RadioCardGroup } from './RadioCardGroup'

const meta = {
  title: 'Components/RadioCardGroup',
  component: RadioCardGroup,
  tags: ['beta'],
  args: {
    label: 'Which account is it saved in?',
    options: [
      { value: 'a', label: 'Checking A', meta: 'No targets yet' },
      { value: 'b', label: 'Cash box', meta: 'No targets yet' },
    ],
    value: 'a',
    onValueChange: () => {},
  },
  render: function Render(args) {
    const [value, setValue] = useState(args.value)
    return <RadioCardGroup {...args} value={value} onValueChange={setValue} />
  },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof RadioCardGroup>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3SetupWhichAccount. */
export const Default: Story = {}

export const NothingPickedYet: Story = { args: { value: null } }

/** Arrow keys move the pick, like any radio group. */
export const ArrowKeys: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('radio', { name: /Checking A/ }))
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('radio', { name: /Cash box/ })).toBeChecked()
  },
}
