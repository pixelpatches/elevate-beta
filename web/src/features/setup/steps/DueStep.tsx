import { useState } from 'react'
import { Button, Chip, CtaFooter, DatePicker, PagedForm } from '@/ds'
import { repeatsChoices, type RepeatsChoice } from '../format'

export type DueAndRepeats = { dueOn: string | null; repeats: RepeatsChoice }

// Board P3SetupDue.
export function DueStep({
  eyebrow,
  total,
  today,
  initial,
  onBack,
  onNext,
}: {
  eyebrow: string
  total: number
  today: string
  initial: DueAndRepeats
  onBack: () => void
  onNext: (value: DueAndRepeats) => void
}) {
  const [dueOn, setDueOn] = useState(initial.dueOn)
  const [repeats, setRepeats] = useState(initial.repeats)

  return (
    <PagedForm
      step={2}
      total={total}
      eyebrow={eyebrow}
      title="When is it due?"
      onBack={onBack}
      footer={
        <CtaFooter>
          <Button fullWidth blockedReason={dueOn ? undefined : 'Pick a due date'} onClick={() => dueOn && onNext({ dueOn, repeats })}>
            Continue
          </Button>
        </CtaFooter>
      }
    >
      <DatePicker label="Due date" value={dueOn} onValueChange={setDueOn} today={today} min={today} />
      <fieldset className="mt-6 flex flex-col gap-3">
        <legend className="mb-3 text-body font-medium text-foreground">Repeats</legend>
        <div className="flex flex-wrap gap-2">
          {repeatsChoices.map((c) => (
            <Chip key={c.value} selected={repeats === c.value} onClick={() => setRepeats(c.value)}>
              {c.label}
            </Chip>
          ))}
        </div>
      </fieldset>
    </PagedForm>
  )
}
