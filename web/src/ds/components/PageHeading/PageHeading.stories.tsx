import type { Meta, StoryObj } from '@storybook/react-vite'
import { PageHeading } from './PageHeading'

const meta = {
  title: 'Components/PageHeading',
  component: PageHeading,
  tags: ['beta'],
  args: { title: 'Hey, you made it.', description: 'Sign in with your household login.' },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof PageHeading>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3SignIn. */
export const Default: Story = {}
/** Board P3NewPassword. */
export const WithEyebrow: Story = {
  args: { eyebrow: 'Reset password', title: 'Pick a new password', description: 'At least 8 characters. Your partner will need the new one too.' },
}
export const TitleOnly: Story = { args: { description: undefined, title: 'When is it due?' } }
