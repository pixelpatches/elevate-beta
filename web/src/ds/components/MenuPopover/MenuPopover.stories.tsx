import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { BottomBar } from '../BottomBar/BottomBar'
import { MenuPopover, type MenuPopoverProps } from './MenuPopover'

function WithBar(args: MenuPopoverProps) {
  const [open, setOpen] = useState(args.open)
  const close = () => setOpen(false)
  return (
    <div className="h-96">
      <BottomBar onMenu={() => setOpen(true)} onAdd={() => undefined} onDeduct={() => undefined} />
      <MenuPopover {...args} open={open} onClose={close} items={args.items.map((i) => ({ ...i, onSelect: close }))} />
    </div>
  )
}

const meta = {
  title: 'Components/MenuPopover',
  component: MenuPopover,
  tags: ['beta'],
  parameters: { layout: 'fullscreen' },
  args: {
    open: false,
    onClose: () => undefined,
    items: [
      { icon: 'wallet', label: 'Accounts', onSelect: () => undefined },
      { icon: 'settings', label: 'Settings', onSelect: () => undefined },
    ],
  },
  render: (args) => <WithBar {...args} />,
} satisfies Meta<typeof MenuPopover>

export default meta
type Story = StoryObj<typeof meta>

/** Tap Menu: the list opens right above it and the button becomes the X. */
export const Closed: Story = {}

export const Open: Story = { args: { open: true } }
