import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, userEvent, within } from 'storybook/test'
import { MoneyInput, type MoneyInputProps } from './MoneyInput'

/** Holds the typed text, like a real screen would. */
function Controlled(props: Omit<MoneyInputProps, 'value' | 'onValueChange'> & { initial?: string }) {
  const { initial = '', ...rest } = props
  const [value, setValue] = useState(initial)
  return <MoneyInput {...rest} value={value} onValueChange={setValue} />
}

const meta = {
  title: 'Components/MoneyInput',
  component: MoneyInput,
  tags: ['beta'],
  args: { label: 'Amount', value: '', onValueChange: () => {} },
  render: (args) => <Controlled {...args} initial={args.value} />,
} satisfies Meta<typeof MoneyInput>

export default meta
type Story = StoryObj<typeof meta>

/** Add funds step 1: "How much came in?" */
export const Large: Story = { args: { value: '420', hint: 'Cents are fine. You will pick where it goes in step 3.' } }

export const LargeEmpty: Story = {}

/** Setup's target amount step. */
export const Medium: Story = { args: { size: 'md', value: '3143', hint: 'Over $400, so it splits into weekly slices.' } }

/** Setup's "Already set aside?" sheet. */
export const Small: Story = { args: { size: 'sm', value: '900' } }

export const WithError: Story = {
  args: { value: '0', error: 'Type an amount more than $0.' },
}

/** In a target row: dashed "$0" until something is typed. */
export const InlineEmpty: Story = { args: { size: 'inline', label: 'Amount for Property Tax' } }

export const InlineFilled: Story = { args: { size: 'inline', label: 'Amount for Mortgage', value: '186' } }

/** Deduct rows show a minus; the value stays positive. */
export const InlineDeduct: Story = { args: { size: 'inline', label: 'Amount to deduct from Property Tax', value: '60', negative: true } }

export const InlineCapped: Story = {
  args: { size: 'inline', label: 'Amount to deduct from Geico', value: '120', negative: true, error: 'Geico has $120 saved.' },
}

/** Letters and a third decimal are ignored; paste with $ and commas works. */
export const IgnoresNonAmounts: Story = {
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByLabelText('Amount')
    await userEvent.type(field, '12a.345')
    await expect(field).toHaveValue('12.34')
    await userEvent.clear(field)
    await userEvent.click(field)
    await userEvent.paste('$1,234.50')
    await expect(field).toHaveValue('1234.50')
  },
}
