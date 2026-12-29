import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { fn } from 'storybook/test'
import { Chip } from './Chip'

const meta = {
  title: 'Components/Chip',
  component: Chip,
  tags: ['beta'],
  args: { children: 'Paycheck', onClick: fn() },
} satisfies Meta<typeof Chip>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Selected: Story = { args: { selected: true } }
export const WithPrefix: Story = { args: { prefix: 'Last added', children: '$420' } }
/** The last chip in a list, when people can add their own. */
export const Add: Story = { args: { add: true, children: 'New source' } }

/** Saved sources: tap to pick one. Nothing is pre-selected (signed off). */
export const SavedSources: Story = {
  render: function Render() {
    const [picked, setPicked] = useState<string | null>(null)
    return (
      <div className="flex max-w-90 flex-wrap gap-2">
        {['Paycheck', 'Side gig', 'Gift', 'Refund'].map((s) => (
          <Chip key={s} selected={picked === s} onClick={() => setPicked(picked === s ? null : s)}>
            {s}
          </Chip>
        ))}
      </div>
    )
  },
}

// Lesson 2, your turn: write a story called LongLabel that shows a chip with
// a long name, like "Birthday money from Grandma". Copy the shape of
// WithPrefix above: export const LongLabel: Story = { args: { ... } }
// Then check it in Storybook: does the chip still look right?

export const LongLabel: Story = {
  args: { prefix: undefined, children: 'Birthday money from Grandma' },
}

/** Long labels in a row of chips at phone width (found by Valmé's LongLabel story in Lesson 2). */
export const LongLabelInRow: Story = {
  globals: { viewport: { value: 'small' } },
  render: function Render() {
    const [picked, setPicked] = useState<string | null>('Birthday money from Grandma for the trip fund')
    const labels = ['Paycheck', 'Birthday money from Grandma for the trip fund', 'Side gig', 'Refund from the electric company']
    return (
      <div className="flex max-w-80 flex-wrap gap-2">
        {labels.map((s) => (
          <Chip key={s} selected={picked === s} onClick={() => setPicked(picked === s ? null : s)}>
            {s}
          </Chip>
        ))}
      </div>
    )
  },
}
