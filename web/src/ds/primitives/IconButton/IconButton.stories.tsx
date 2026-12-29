import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { iconNames } from '../Icon/Icon'
import { IconButton } from './IconButton'

const meta = {
  title: 'Primitives/IconButton',
  component: IconButton,
  tags: ['beta'],
  args: { icon: 'close', label: 'Close', onClick: fn() },
  argTypes: { icon: { control: 'select', options: iconNames } },
} satisfies Meta<typeof IconButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Back: Story = { args: { icon: 'back', label: 'Back' } }
export const MenuInBottomBar: Story = { args: { icon: 'menu', label: 'Menu', size: 'lg', variant: 'outline' } }
export const Pending: Story = { args: { icon: 'refresh', label: 'Refreshing', pending: true } }
/** Locked while money is saving. */
export const Unavailable: Story = { args: { icon: 'back', label: 'Back', unavailable: true } }
/** Inside a field: no fill, muted icon, 12px corners (PasswordField's Show button). */
export const GhostInField: Story = { args: { icon: 'eye', label: 'Show password', variant: 'ghost' } }
