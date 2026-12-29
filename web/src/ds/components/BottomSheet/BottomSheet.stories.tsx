import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Button } from '../../primitives/Button/Button'
import { BottomSheet } from './BottomSheet'

const meta = {
  title: 'Components/BottomSheet',
  component: BottomSheet,
  tags: ['beta'],
  parameters: { layout: 'fullscreen' },
  args: { open: false, onClose: () => {}, title: 'Already set aside?', eyebrow: 'Geico', children: null },
} satisfies Meta<typeof BottomSheet>

export default meta
type Story = StoryObj<typeof meta>

/** Opens from a button; Close, Escape, a tap on the dimmed page or dragging the handle down closes it, and focus goes back. */
export const Default: Story = {
  render: function Render(args) {
    const [open, setOpen] = useState(false)
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-6">
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Open the sheet
        </Button>
        <BottomSheet {...args} open={open} onClose={() => setOpen(false)}>
          <p className="m-0 text-body text-soft-foreground">
            If some money is already saved for Geico, add it here so the plan starts from the right place.
          </p>
          <Button fullWidth onClick={() => setOpen(false)}>
            Save
          </Button>
        </BottomSheet>
      </div>
    )
  },
}

/** Board P5AlignLess: it saved, and now it asks one thing you can skip. */
export const AfterSaving: Story = {
  render: function Render(args) {
    const [open, setOpen] = useState(false)
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-6">
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Open the sheet
        </Button>
        <BottomSheet
          {...args}
          open={open}
          onClose={() => setOpen(false)}
          eyebrow={undefined}
          title="Take $15.00 off your targets?"
          lead={<p className="m-0 border-b border-border pb-3 text-body">Checking now shows $902.50</p>}
        >
          <p className="m-0 text-body text-soft-foreground">They count on $917.50, but Checking holds $902.50.</p>
          <Button fullWidth onClick={() => setOpen(false)}>
            Deduct from targets
          </Button>
          <Button variant="text" fullWidth onClick={() => setOpen(false)}>
            Not now
          </Button>
        </BottomSheet>
      </div>
    )
  },
}
