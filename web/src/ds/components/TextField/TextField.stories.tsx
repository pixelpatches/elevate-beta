import type { Meta, StoryObj } from '@storybook/react-vite'
import { TextField } from './TextField'

const meta = {
  title: 'Components/TextField',
  component: TextField,
  tags: ['beta'],
  args: { label: 'Email', type: 'email', placeholder: 'you@example.com' },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof TextField>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Filled: Story = { args: { defaultValue: 'household@example.com' } }
export const WithHint: Story = {
  args: { label: 'Name', type: 'text', placeholder: 'Like Rent or New mattress', hint: 'A bill, or anything else.' },
}
export const Optional: Story = { args: { label: 'What was it for?', optional: true, type: 'text', placeholder: undefined } }
/** A field problem sits under the field: amber border, icon and words (never red). */
export const WithError: Story = {
  args: { defaultValue: '', error: 'Type your email here, then tap Forgot password? again.' },
}
export const Disabled: Story = { args: { defaultValue: 'household@example.com', disabled: true } }
/** Worst case: a long label and a long error at small-phone width. */
export const LongTextSmallPhone: Story = {
  globals: { viewport: { value: 'small' } },
  args: {
    label: 'The email address you two share for the household login',
    error: 'That email and password don’t match. Check for a typo, or reset it below.',
  },
}
