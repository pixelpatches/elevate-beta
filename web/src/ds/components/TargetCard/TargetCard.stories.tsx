import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProgressBar } from '../ProgressBar/ProgressBar'
import { expect, fn, userEvent, within } from 'storybook/test'
import { BlockBar } from '../BlockBar/BlockBar'
import { FundedRow, TargetCard } from './TargetCard'

const meta = {
  title: 'Components/TargetCard',
  component: TargetCard,
  tags: ['beta'],
  args: {
    title: 'T-Mobile',
    saved: '$150',
    goal: '$264',
    daysLeft: 4,
    onOpen: fn(),
    footnote: '$18 to the next block',
    toGo: '$114 to go',
    bar: <BlockBar blocks={11} goalCents={26391} creditedCents={15000} label="T-Mobile" valueText="$150 of $264 saved" />,
  },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof TargetCard>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3HomeNormal. */
export const Default: Story = {}

/** A tap anywhere on the card opens Target details, not only the name. */
export const OpensDetails: Story = {
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement)
    await userEvent.click(c.getByRole('button', { name: 'T-Mobile, due in 4 days' }))
    await expect(args.onOpen).toHaveBeenCalledOnce()
  },
}

/** Without onOpen it's plain information: no outline, no chevron. */
export const NotTappable: Story = { args: { onOpen: undefined } }

/** Two days or fewer: the day count turns amber. */
export const DueSoon: Story = { args: { daysLeft: 1 } }

/** A final slice whose day passed: amber, counting days late (never red). */
export const Late: Story = { args: { daysLeft: -2 } }

/** A slice of a split bill shows the whole bill underneath. */
export const SplitSlice: Story = {
  args: {
    title: 'Mortgage · slice 1 of 4',
    saved: '$450',
    goal: '$786',
    daysLeft: 5,
    footnote: '$8 to the next block',
    toGo: '$336 to go',
    bar: <BlockBar blocks={12} goalCents={78575} creditedCents={45000} label="Mortgage slice 1" valueText="$450 of $786 saved" />,
    children: (
      <div className="flex flex-col gap-1">
        <div className="flex justify-between text-meta text-muted-foreground">
          <span>Whole bill</span>
          <span>$450 / $3,144</span>
        </div>
        <ProgressBar size="xs" totalCents={314300} segments={[{ kind: 'progress', cents: 45000 }]} label="Mortgage, whole bill" valueText="$450 of $3,144" />
      </div>
    ),
  },
}

/** Board P3HomeFirstWin: the card celebrates in place. */
export const Win: Story = {
  args: {
    tone: 'win',
    badge: 'Your first funded target',
    title: 'Harmony',
    saved: '$205',
    goal: '$205',
    daysLeft: undefined,
    footnote: 'Funded. One down, plenty of runway.',
    toGo: undefined,
    bar: <BlockBar blocks={9} goalCents={20500} creditedCents={20500} label="Harmony" valueText="$205 of $205 saved" />,
  },
}

/** After the celebration, a funded target folds into a slim row. */
export const Funded: StoryObj<typeof FundedRow> = {
  render: () => <FundedRow title="Harmony" detail="$205 funded" onOpen={fn()} />,
}
