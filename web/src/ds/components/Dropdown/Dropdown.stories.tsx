import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Dropdown, type DropdownProps } from './Dropdown'

const months = [
  { value: 'auto', label: 'Automatic', meta: 'The next month that needs money' },
  { value: '2027-01', label: 'January', meta: '$210 to go · $9/day' },
  { value: '2027-02', label: 'February', meta: '$1,700 to go · $37/day' },
  { value: '2027-03', label: 'March', meta: '$3,700 to go · $46/day' },
]

function OnePick(args: DropdownProps) {
  const [value, setValue] = useState(args.selected[0] ?? '')
  // On Automatic the button names the month it chose.
  const label = value === 'auto' ? 'January' : (args.options.find((o) => o.value === value)?.label ?? '')
  return <Dropdown {...args} display={label} selected={[value]} onSelect={setValue} foot={value === 'auto' ? undefined : args.foot} />
}

function ManyPicks(args: DropdownProps) {
  const [on, setOn] = useState(args.selected)
  const toggle = (v: string) => setOn(on.includes(v) ? on.filter((x) => x !== v) : [...on, v])
  const display = on.length === args.options.length ? 'All' : on.length === 0 ? 'None' : `${on.length} of ${args.options.length}`
  return <Dropdown {...args} display={display} selected={on} onSelect={toggle} />
}

const meta = {
  title: 'Components/Dropdown',
  component: Dropdown,
  tags: ['beta'],
  args: { name: 'Through', display: 'February', options: months, selected: ['2027-02'], onSelect: () => {}, foot: 'Goes back to Automatic on Mar 1.' },
  decorators: [(Story) => <div className="h-96 w-88">{Story()}</div>],
  render: OnePick,
} satisfies Meta<typeof Dropdown>

export default meta
type Story = StoryObj<typeof meta>

/** Insights: the month the pace and forecast look through. Tap it to open the menu. */
export const Month: Story = {}

/** On Automatic, the button shows only the month it chose. */
export const Automatic: Story = { args: { selected: ['auto'] } }

/** Several at once: the menu stays open while you turn accounts on and off. */
export const Accounts: Story = {
  args: {
    name: 'Accounts',
    multiple: true,
    options: [
      { value: 'c', label: 'Checking', meta: '$150 not in a target' },
      { value: 's', label: 'Savings', meta: '$100 not in a target' },
      { value: 'x', label: 'Cash box', meta: 'Nothing spare' },
    ],
    selected: ['c', 's', 'x'],
    foot: 'Turning one off leaves out its money that isn’t in a target. Its bills still count.',
  },
  render: ManyPicks,
}

/** The pick is being saved. */
export const Pending: Story = { args: { pending: true } }
