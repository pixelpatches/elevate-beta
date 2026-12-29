import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, userEvent, within } from 'storybook/test'
import { PasswordField } from './PasswordField'

const meta = {
  title: 'Components/PasswordField',
  component: PasswordField,
  tags: ['beta'],
  args: { label: 'Password', defaultValue: 'correct horse' },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof PasswordField>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** Sign in, wrong password (board P3SignInError). */
export const WrongPassword: Story = {
  args: { error: 'That email and password don’t match. Check for a typo, or reset it below.' },
}

/** Picking a new one: the rule's ring fills with a check once it's met (board P3NewPassword). */
export const NewPassword: Story = {
  args: { label: 'New password', purpose: 'new', defaultValue: undefined },
  render: function Render(args) {
    const [value, setValue] = useState('')
    return (
      <PasswordField
        {...args}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        requirements={[{ label: '8 or more characters', met: value.length >= 8 }]}
      />
    )
  },
}

/**
 * Lesson 3: an interaction test. This story clicks Show password by itself,
 * then checks the password became readable and the button now says Hide.
 * Watch it run in the Interactions tab.
 */
export const ShowAndHide: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByLabelText('Password')
    await expect(input).toHaveAttribute('type', 'password')

    await userEvent.click(canvas.getByRole('button', { name: 'Show password' }))
    await expect(input).toHaveAttribute('type', 'text')
    await expect(canvas.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true')
  },
}

// Lesson 3, your turn: add a story called NewPasswordMet that types
// "longenough" into the New password field and then checks the rule says
// "(done)". Start from ShowAndHide: render like NewPassword, then in `play`
// use userEvent.type(input, 'longenough') and
// expect(canvas.getByText('(done)')).toBeInTheDocument().
