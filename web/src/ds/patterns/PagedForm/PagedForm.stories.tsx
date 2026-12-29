import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { fn } from 'storybook/test'
import { Button } from '../../primitives/Button/Button'
import { Chip } from '../../components/Chip/Chip'
import { CtaFooter } from '../CtaFooter/CtaFooter'
import { PagedForm } from './PagedForm'

const meta = {
  title: 'Patterns/PagedForm',
  component: PagedForm,
  tags: ['beta'],
  parameters: { layout: 'fullscreen' },
  args: {
    step: 1,
    total: 4,
    eyebrow: 'Add funds',
    title: 'How much came in?',
    onClose: fn(),
    children: null,
    footer: null,
  },
} satisfies Meta<typeof PagedForm>

export default meta
type Story = StoryObj<typeof meta>

/** Step 1 of Add funds: Close only, no Back (signed off). */
export const Step1Amount: Story = {
  render: function Render(args) {
    const [amount, setAmount] = useState('420')
    return (
      <PagedForm
        {...args}
        footer={
          <CtaFooter hint="Next: where it came from">
            <Button fullWidth blockedReason={amount ? undefined : 'Type an amount'}>
              Next
            </Button>
          </CtaFooter>
        }
      >
        <label htmlFor="amount" className="sr-only">
          Amount
        </label>
        <div className="flex items-baseline gap-1 border-b-2 border-primary pb-2">
          <span className="font-display text-amount-sign font-semibold text-muted-foreground">$</span>
          <input
            id="amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="min-w-0 flex-1 bg-transparent font-display text-amount font-bold tracking-tight text-foreground outline-none"
          />
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          {['$50', '$100', '$250'].map((v) => (
            <Chip key={v} onClick={() => setAmount(v.slice(1))}>
              {v}
            </Chip>
          ))}
          <Chip prefix="Last added" onClick={() => setAmount('420')}>
            $420
          </Chip>
        </div>
        <span className="mt-3 text-meta text-muted-foreground">Cents are fine. You will pick where it goes in step 3.</span>
      </PagedForm>
    )
  },
}

/** Step 4 while saving: Back and Close are locked. */
export const SavingLocked: Story = {
  args: {
    step: 4,
    eyebrow: 'Add funds',
    amount: '$420',
    title: 'Here is what changes',
    onBack: fn(),
    locked: true,
    footer: (
      <CtaFooter secondary={<Button variant="secondary" fullWidth blockedReason="Back">Back</Button>}>
        <Button fullWidth pending pendingLabel="Adding $420…">
          Add $420
        </Button>
      </CtaFooter>
    ),
  },
}

/** Step 3: the amount stays in view, stronger than the words around it. */
export const AmountAndDetail: Story = {
  args: { step: 3, eyebrow: 'Add funds', amount: '$420', detail: 'Paycheck', title: 'Where should it go?', onBack: fn() },
}

/** Setup can't be left, so there's no Close (board P3SetupAccount). */
export const NoClose: Story = {
  args: {
    step: 1,
    total: 2,
    eyebrow: 'Setup · Accounts',
    title: 'Where do you keep the money?',
    description: 'Give it a nickname. No bank details, ever.',
    onBack: fn(),
    onClose: undefined,
  },
}

/** Between step runs: no dots (board P3SetupBills). */
export const NoSteps: Story = {
  args: {
    step: undefined,
    total: undefined,
    eyebrow: 'Setup · Targets',
    title: 'Nice. Anything else to save for?',
    onBack: undefined,
    onClose: undefined,
  },
}
