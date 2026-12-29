import type { Meta, StoryObj } from '@storybook/react-vite'
import { iconNames } from '../../primitives/Icon/Icon'
import { IconTile } from './IconTile'

const meta = {
  title: 'Components/IconTile',
  component: IconTile,
  tags: ['beta'],
  args: { icon: 'mail' },
  argTypes: { icon: { control: 'select', options: iconNames } },
} satisfies Meta<typeof IconTile>

export default meta
type Story = StoryObj<typeof meta>

/** Check your inbox (board P3ResetSent). */
export const Mail: Story = {}
/** That link has expired (board P3ResetExpired). */
export const Lock: Story = { args: { icon: 'lock' } }
