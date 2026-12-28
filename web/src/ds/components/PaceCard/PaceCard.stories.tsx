import type { Meta, StoryObj } from '@storybook/react-vite'
import { MarkBar } from '../MarkBar/MarkBar'
import { PaceCard } from './PaceCard'

const meta = {
  title: 'Components/PaceCard',
  component: PaceCard,
  tags: ['beta'],
  args: { actual: '$131', needed: '$124' },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof PaceCard>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3HomeNormal: ahead of the pace you need. */
export const Ahead: Story = {}

/** Behind: same layout, the numbers tell the story. No red, ever. */
export const Behind: Story = { args: { actual: '$48', needed: '$124' } }

/** Home while the week still needs money: the week first, the month's pace as a note. */
export const WithMonthNote: Story = {
  args: {
    actual: '$38',
    needed: '$30',
    actualLabel: 'Your pace, last 4 weeks',
    neededLabel: 'Pace needed this week',
    note: (
      <>
        Through January: <span className="font-semibold text-needed">$45</span>/day
      </>
    ),
  },
}

/** Home once January is funded: the pace moves to the next month and says why. */
export const WithFundedNote: Story = {
  args: { actual: '$38', needed: '$52', actualLabel: 'Your pace, last 4 weeks', neededLabel: 'Pace needed through February', note: 'January is fully funded.' },
}

/** Words instead of a number: nothing logged yet, and nothing needed. */
export const WordsForNumbers: Story = {
  args: {
    actual: '$0',
    needed: '$0',
    actualLabel: 'Your pace, last 4 weeks',
    neededLabel: 'Pace needed',
    actualWords: 'Log a deposit to see your pace',
    neededWords: 'Covered',
  },
}

/** Home: the whole card opens Insights. */
export const Tappable: Story = {
  args: {
    actual: '$32',
    needed: '$37',
    actualLabel: 'Your pace, last 4 weeks',
    neededLabel: 'Pace needed through February',
    note: 'December is fully funded.',
    onOpen: () => {},
    openLabel: 'Open Insights',
  },
}

/** Insights: a bar shows how close the two are. */
export const WithBar: Story = {
  args: {
    actual: '$32',
    needed: '$37',
    actualLabel: 'Your pace, last 4 weeks',
    neededLabel: 'Pace needed through February',
    bar: <MarkBar goalCents={4440} savedCents={3200} markCents={3700} label="Your pace" valueText="$32 a day of the $37 needed" />,
    note: (
      <>
        <span className="text-body font-semibold text-foreground">$5 a day to go.</span> Rent on Feb 1 sets the mark.
      </>
    ),
  },
}

/** Board P5TargetDetails: one target's own paces, with their own labels. */
export const OneTarget: Story = {
  args: { actual: '$8', needed: '$9', actualLabel: 'Your pace on this', neededLabel: 'Pace to finish on time' },
}
