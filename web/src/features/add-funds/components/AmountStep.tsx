import { Button, Chip, CtaFooter, MoneyInput, PagedForm } from '@/ds'
import { formatCents, parseCents, centsToInput } from '@/lib/money'
import { copy } from '../copy'
import { useLastAdded } from '../hooks/useAddFunds'
import { OfflineNote } from './OfflineNote'

type Props = { value: string; onChange: (v: string) => void; onNext: () => void; onClose: () => void }

/** Step 1: "How much came in?" Big amount, quick chips, Next. */
export function AmountStep({ value, onChange, onNext, onClose }: Props) {
  const last = useLastAdded()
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
        <div className="mt-6 flex flex-wrap gap-2">
          {copy.amount.quick.map((c) => (
            <Chip key={c} selected={cents === c} onClick={() => onChange(centsToInput(c))}>
              {formatCents(c)}
            </Chip>
          ))}
          {last.data ? (
            <Chip prefix={copy.amount.lastAdded} selected={cents === last.data} onClick={() => onChange(centsToInput(last.data ?? 0))}>
              {formatCents(last.data)}
            </Chip>
          ) : null}
        </div>
        <p className="m-0 mt-3 text-meta text-muted-foreground">{copy.amount.hint}</p>
      </form>
    </PagedForm>
  )
}
