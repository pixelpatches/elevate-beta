import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { Button } from '../../primitives/Button/Button'
import { InlineMessage } from '../../components/InlineMessage/InlineMessage'
import { CtaFooter } from './CtaFooter'

const meta = {
  title: 'Patterns/CtaFooter',
  component: CtaFooter,
  tags: ['beta'],
  args: { children: null },
  decorators: [(Story) => <div className="w-88">{Story()}</div>],
} satisfies Meta<typeof CtaFooter>

export default meta
type Story = StoryObj<typeof meta>

export const NextWithHint: Story = {
  args: { hint: 'Next: where it came from', children: <Button fullWidth onClick={fn()}>Next</Button> },
}

export const BackAndPrimary: Story = {
  args: {
    secondary: <Button variant="secondary" fullWidth>Back</Button>,
    children: <Button fullWidth>Add $420</Button>,
  },
}

/** Blocking reason inside the dimmed button. */
export const Blocked: Story = {
  args: {
    secondary: <Button variant="secondary" fullWidth>Back</Button>,
    children: <Button fullWidth blockedReason="$234 left to allocate">Preview</Button>,
  },
}

/** Saving: the button waits, Back is locked. */
export const Saving: Story = {
  args: {
    secondary: <Button variant="secondary" fullWidth blockedReason="Back">Back</Button>,
    children: <Button fullWidth pending pendingLabel="Adding $420…">Add $420</Button>,
  },
}

/** Save failed: the message sits above the button, and the button is the retry. */
export const Failed: Story = {
  args: {
    note: (
      <InlineMessage live="assertive" title="That didn’t go through.">
        Nothing was added. Check your connection, then tap Add $420 again.
      </InlineMessage>
    ),
    secondary: <Button variant="secondary" fullWidth>Back</Button>,
    children: <Button fullWidth>Add $420</Button>,
  },
}
