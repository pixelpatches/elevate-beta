import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { MonthSwitcher } from './MonthSwitcher'

const meta = {
  title: 'Components/MonthSwitcher',
  component: MonthSwitcher,
  tags: ['beta'],
  args: { month: 'January 2027', onPrevious: fn(), onNext: fn() },
  decorators: [(Story) => <div className="w-88 max-w-full">{Story()}</div>],
} satisfies Meta<typeof MonthSwitcher>

export default meta
type Story = StoryObj<typeof meta>

/** Board P7MonthNow. */
export const Default: Story = {}

/** The month saving started: nothing before it. The dimmed arrow does nothing. */
export const FirstMonth: Story = {
  args: { month: 'November 2026', onPrevious: undefined },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: 'Previous month' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(canvas.getByRole('button', { name: 'Next month' }))
    await expect(args.onNext).toHaveBeenCalledOnce()
  },
}

/** Twelve months ahead is as far as it goes. */
export const LastMonth: Story = { args: { month: 'January 2028', onNext: undefined } }
