import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { fn } from 'storybook/test'
import { Chip } from '../../components/Chip/Chip'
import { IconButton } from '../IconButton/IconButton'
import { Button } from './Button'

const meta = {
  title: 'Primitives/Button',
  component: Button,
  tags: ['beta'],
  args: { children: 'Add $420', onClick: fn() },
  argTypes: { icon: { control: 'select', options: [undefined, 'plus', 'minus', 'check', 'refresh', 'trash'] } },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = {}

export const Secondary: Story = { args: { variant: 'secondary', children: 'Back' } }

export const Text: Story = { args: { variant: 'text', children: 'Skip for now' } }

/** A long name at phone width: the button grows, nothing overlaps. On Target details it opens the account. */
export const TextLong: Story = {
  args: { variant: 'text', icon: 'wallet', className: 'text-left', children: 'Joint household savings at the credit union' },
  decorators: [(Story) => <div className="w-70">{Story()}</div>],
}

/** Takes something away, and can be undone right after. Amber, never red. */
export const Attention: Story = { args: { variant: 'attention', icon: 'trash', children: 'Remove $420 entry' } }

export const WithIcon: Story = { args: { icon: 'plus', children: 'Add a target' } }

export const Small: Story = { args: { size: 'sm', variant: 'secondary', icon: 'refresh', children: 'Try again' } }

/** The button you tapped does the waiting: spinner + a verb in progress. */
export const Pending: Story = { args: { pending: true, pendingLabel: 'Adding $420…' } }

/** Not ready yet: the reason sits inside the dimmed button and it stays focusable. */
export const Blocked: Story = { args: { blockedReason: '$234 left to allocate' } }

/** Success: the label becomes a check, then the screen moves on. */
export const Done: Story = { args: { done: true } }

export const FullWidth: Story = {
  args: { fullWidth: true },
  decorators: [(Story) => <div className="w-80">{Story()}</div>],
}

/** Click it: pending while the "request" runs, then done. */
export const SaveSequence: Story = {
  render: function Render(args) {
    const [state, setState] = useState<'rest' | 'pending' | 'done'>('rest')
    return (
      <div className="w-80">
        <Button
          {...args}
          fullWidth
          pending={state === 'pending'}
          done={state === 'done'}
          pendingLabel="Adding $420…"
          onClick={() => {
            setState('pending')
            setTimeout(() => setState('done'), 1200)
            setTimeout(() => setState('rest'), 2600)
          }}
        />
      </div>
    )
  },
}

/**
 * Press feel. Open this on your phone (or press and hold with the
 * mouse): everything squishes a little and springs back. Turn on Reduce
 * Motion and only the color changes. On a phone, the primary button and the
 * chips also buzz (Android) or tick (iPhone, iOS 18+).
 */
export const PressFeel: Story = {
  render: function Render(args) {
    const [picked, setPicked] = useState('$100')
    return (
      <div className="flex w-80 flex-col gap-4">
        <Button {...args} fullWidth />
        <Button {...args} variant="secondary" fullWidth>
          Back
        </Button>
        <Button {...args} fullWidth blockedReason="$234 left to allocate" />
        <div className="flex gap-2">
          {['$50', '$100', '$250'].map((v) => (
            <Chip key={v} selected={picked === v} onClick={() => setPicked(v)}>
              {v}
            </Chip>
          ))}
        </div>
        <div className="flex gap-2">
          <IconButton icon="back" label="Back" />
          <IconButton icon="close" label="Close" />
        </div>
      </div>
    )
  },
}
