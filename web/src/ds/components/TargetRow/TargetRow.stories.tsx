import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, userEvent, within } from 'storybook/test'
import { FundedMark, TargetRow, type TargetRowProps } from './TargetRow'

/** A picker row that holds its own state, like the real screen. */
function PickRow(props: Omit<TargetRowProps, 'pick'> & { negative?: boolean; initial?: string; invalid?: boolean }) {
  const { negative, initial = '', invalid, ...rest } = props
  const [selected, setSelected] = useState(initial !== '')
  const [value, setValue] = useState(initial)
  return (
    <TargetRow
      {...rest}
      pick={{ selected, onSelectedChange: setSelected, value, onValueChange: setValue, negative, invalid }}
    />
  )
}

const meta = {
  title: 'Components/TargetRow',
  component: TargetRow,
  tags: ['beta'],
  decorators: [(Story) => <div className="w-90">{Story()}</div>],
  args: {
    name: 'Property Tax',
    bar: { totalCents: 110200, segments: [{ kind: 'progress', cents: 64000 }], valueText: '$640 of $1,102 saved' },
    amounts: (
      <>
        <span className="font-medium text-soft-foreground">$640</span> / $1,102
      </>
    ),
    status: 'due in 41 days',
  },
} satisfies Meta<typeof TargetRow>

export default meta
type Story = StoryObj<typeof meta>

/** Picker, not picked yet: empty check, dashed $0, small bar. Tap anywhere on the row to pick it. */
export const PickerEmpty: Story = { render: (args) => <PickRow {...args} /> }

/** Picker, picked with an amount: "adding now" stripes on the bar. */
export const PickerFilled: Story = {
  args: {
    name: 'Mortgage · slice 1 of 4',
    bar: {
      totalCents: 78600,
      segments: [
        { kind: 'progress', cents: 60000 },
        { kind: 'adding', cents: 18600 },
      ],
      valueText: '$600 of $786 saved, adding $186',
    },
    amounts: (
      <>
        $600 → <span className="font-semibold text-foreground">$786</span> / $786
      </>
    ),
    status: <FundedMark />,
  },
  render: (args) => <PickRow {...args} initial="186" />,
}

/** Deduct: more than the target holds. Amber field and note; the row stays open. */
export const DeductCapped: Story = {
  args: {
    name: 'Geico',
    bar: { totalCents: 19400, segments: [{ kind: 'removed', cents: 12000 }], valueText: '$120 of $194 saved, deducting $120' },
    amounts: (
      <>
        $120 → <span className="font-semibold text-foreground">$0</span> / $194
      </>
    ),
    status: 'due in 12 days',
    note: { tone: 'attention', text: 'Geico has $120 saved. Pick another target for the other $30.' },
  },
  render: (args) => <PickRow {...args} negative initial="120" invalid />,
}

/** Deduct from a funded target: a quiet grey heads-up. */
export const DeductFunded: Story = {
  args: {
    name: 'Harmony',
    bar: {
      totalCents: 20500,
      segments: [
        { kind: 'progress', cents: 16500 },
        { kind: 'removed', cents: 4000 },
      ],
      valueText: '$205 of $205 saved, deducting $40',
    },
    amounts: (
      <>
        $205 → <span className="font-semibold text-foreground">$165</span> / $205
      </>
    ),
    status: 'due in 3 days',
    note: { tone: 'info', text: 'Harmony won’t be funded anymore. Its win stays in your history.' },
  },
  render: (args) => <PickRow {...args} negative initial="40" />,
}

/** Preview step: the change on the right, Funded after this. */
export const Preview: Story = {
  args: {
    name: 'Mortgage · slice 1 of 4',
    change: '+$186',
    bar: PickerFilled.args?.bar,
    amounts: PickerFilled.args?.amounts,
    status: <FundedMark />,
  },
}

export const PreviewStillOpen: Story = {
  args: {
    change: '+$234',
    bar: {
      totalCents: 110200,
      segments: [
        { kind: 'progress', cents: 64000 },
        { kind: 'adding', cents: 23400 },
      ],
      valueText: '$640 of $1,102 saved, adding $234',
    },
    amounts: (
      <>
        $640 → <span className="font-semibold text-foreground">$874</span> / $1,102
      </>
    ),
    status: (
      <>
        <span className="font-semibold text-soft-foreground">$228 to go</span> after this
      </>
    ),
  },
}

/** Tapping the row picks it and puts the cursor in the amount field. */
export const TapRowToPick: Story = {
  render: (args) => <PickRow {...args} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await userEvent.click(c.getByText('Property Tax'))
    await expect(c.getByRole('button', { name: 'Pick Property Tax' })).toHaveAttribute('aria-pressed', 'true')
    await expect(c.getByLabelText('Amount for Property Tax')).toHaveFocus()
  },
}

/** Board P5RemoveSheet: inside a sheet, on the page color. */
export const PreviewInSheet: Story = {
  args: {
    name: 'Geico',
    tone: 'sunken',
    change: '−$60.00',
    bar: {
      totalCents: 19346,
      segments: [
        { kind: 'progress', cents: 6000 },
        { kind: 'removed', cents: 6000 },
      ],
      valueText: '$60.00 of $193.46 after removing $60.00',
    },
    amounts: (
      <>
        $120.00 → <span className="font-semibold text-foreground">$60.00</span> / $193.46
      </>
    ),
  },
  decorators: [(Story) => <div className="rounded-lg bg-card p-5">{Story()}</div>],
}
