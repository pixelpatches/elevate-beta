import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProgressBar } from './ProgressBar'

const meta = {
  title: 'Components/ProgressBar',
  component: ProgressBar,
  tags: ['beta'],
  decorators: [(Story) => <div className="w-80">{Story()}</div>],
  args: {
    totalCents: 110200,
    segments: [{ kind: 'progress', cents: 64000 }],
    label: 'Property Tax',
    valueText: '$640 of $1,102 saved',
  },
} satisfies Meta<typeof ProgressBar>

export default meta
type Story = StoryObj<typeof meta>

/** A target card: saved so far. */
export const Saved: Story = {}

/** Picker row while adding: "$600 → $786 / $786". */
export const Adding: Story = {
  args: {
    totalCents: 78600,
    segments: [
      { kind: 'progress', cents: 60000 },
      { kind: 'adding', cents: 18600 },
    ],
    label: 'Mortgage, slice 1 of 4',
    valueText: '$600 of $786 saved, adding $186',
  },
}

/** Deduct: what stays saved, then the dashed part being taken out. */
export const Removing: Story = {
  args: {
    size: 'sm',
    segments: [
      { kind: 'progress', cents: 58000 },
      { kind: 'removed', cents: 6000 },
    ],
    valueText: '$640 of $1,102 saved, deducting $60',
  },
}

/** Setup's slice timeline: a starting amount filling a slice (stripes only). */
export const StripesOnly: Story = {
  args: {
    size: 'sm',
    totalCents: 78575,
    segments: [{ kind: 'adding', cents: 78575 }],
    label: 'Slice 1 of 4',
    valueText: '$785.75 of $785.75 from what you set aside',
  },
}

export const Empty: Story = { args: { size: 'sm', segments: [], valueText: '$0 of $1,102 saved' } }

/** Small and medium side by side. */
export const Sizes: Story = {
  render: (args) => (
    <div className="flex flex-col gap-4">
      <ProgressBar {...args} size="md" />
      <ProgressBar {...args} size="sm" />
    </div>
  ),
}

/** ShelfList's funded rows: the whole goal is saved. */
export const Funded: Story = {
  args: { size: 'xs', totalCents: 7000, segments: [{ kind: 'funded', cents: 7000 }], label: 'Phone plan', valueText: '$70 funded' },
}
