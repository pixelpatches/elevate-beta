import { useState, type FormEvent } from 'react'
import { Button, CtaFooter, MoneyInput, PagedForm, TextField } from '@/ds'
import { parseCents } from '@/lib/money'

export type NameAndAmount = { name: string; amountText: string }

// Board P3SetupBill.
export function TargetNameStep({
  targetNumber,
  total,
  initial,
  onBack,
  onNext,
}: {
  targetNumber: number
  total: number
  initial: NameAndAmount
  onBack: () => void
  onNext: (value: NameAndAmount) => void
}) {
  const [name, setName] = useState(initial.name)
  const [amountText, setAmountText] = useState(initial.amountText)
  const cents = parseCents(amountText)
  const blockedReason = !name.trim() ? 'Type a name first' : !cents ? 'Type the amount' : undefined

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!blockedReason) onNext({ name: name.trim(), amountText })
  }

  return (
    <form onSubmit={submit} noValidate className="contents">
      <PagedForm
        step={1}
        total={total}
        eyebrow={`Setup · Target ${targetNumber}`}
        title="What are you saving for?"
        description="A bill, or anything else. Start with the one on your mind most."
        onBack={onBack}
        footer={
          <CtaFooter hint="Next: when it’s due">
            <Button type="submit" fullWidth blockedReason={blockedReason}>
              Continue
            </Button>
          </CtaFooter>
        }
      >
        <TextField
          label="Name"
          placeholder="Like Rent or New mattress"
          autoComplete="off"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <MoneyInput
          className="mt-6"
          size="md"
          label="Amount"
          value={amountText}
          onValueChange={setAmountText}
          hint="The full amount, cents and all."
        />
      </PagedForm>
    </form>
  )
}
