import { Button, CtaFooter, MoneyInput, PagedForm, TextField } from '@/ds'
import { parseCents } from '@/lib/money'
import { copy } from '../copy'
import { OfflineNote } from './OfflineNote'

type Props = {
  value: string
  onChange: (v: string) => void
  note: string
  onNoteChange: (v: string) => void
  onNext: () => void
  onClose: () => void
}

/** Step 1: "How much went out?" Big amount, optional "What was it for?", Next. */
export function AmountStep({ value, onChange, note, onNoteChange, onNext, onClose }: Props) {
  const cents = parseCents(value)
  const ok = cents !== null && cents > 0
  return (
    <PagedForm
      step={1}
      total={copy.steps}
      eyebrow={copy.flow}
      title={copy.amount.title}
      onClose={onClose}
      footer={
        <CtaFooter hint={copy.amount.next}>
          <Button fullWidth blockedReason={ok ? undefined : copy.amount.blocked} onClick={onNext}>
            Next
          </Button>
        </CtaFooter>
      }
    >
      <OfflineNote />
      <form
        className="flex flex-col"
        onSubmit={(e) => {
          e.preventDefault()
          if (ok) onNext()
        }}
      >
        <MoneyInput label={copy.amount.label} labelHidden value={value} onValueChange={onChange} enterKeyHint="next" />
        <p className="m-0 mt-3 text-meta text-muted-foreground">{copy.amount.hint}</p>
        <TextField className="mt-8" label={copy.amount.noteLabel} optional value={note} maxLength={280} onChange={(e) => onNoteChange(e.target.value)} />
      </form>
    </PagedForm>
  )
}
