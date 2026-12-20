import type { Meta, StoryObj } from '@storybook/react-vite'
import { Logo } from './Logo'

const meta = {
  title: 'Primitives/Logo',
  component: Logo,
  tags: ['beta'],
} satisfies Meta<typeof Logo>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3SignIn. */
export const Full: Story = {}
export const Mark: Story = { args: { variant: 'mark' } }
