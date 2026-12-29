import { useState, type FormEvent } from 'react'
import { Button, CtaFooter, MoneyInput, PagedForm, TextField } from '@/ds'
import { parseCents } from '@/lib/money'

export type NameAndAmount = { name: string; amountText: string }

// Board P3SetupBill.
export function TargetNameStep({
  eyebrow,
  description,
  total,
  initial,
  onBack,
  onClose,
  onNext,
}: {
  eyebrow: string
  description: string
  total: number
  initial: NameAndAmount
  /** Leave out on a flow's first step (Close only). */
  onBack?: () => void
  /** Leave out in Setup, which can't be left. */
  onClose?: () => void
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
        eyebrow={eyebrow}
        title="What are you saving for?"
        description={description}
        onBack={onBack}
        onClose={onClose}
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
          className="mt-8"
          size="sm"
          label="Amount"
          value={amountText}
          onValueChange={setAmountText}
          hint="The full amount, cents and all."
        />
      </PagedForm>
    </form>
  )
}
