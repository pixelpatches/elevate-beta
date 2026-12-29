import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { BottomSheet, Button, Card, Chip, MoneyInput, ProgressBar, SliceTimeline } from '@/ds'
import { previewBill, type NewBill } from '@/lib/api'
import { centsToInput, formatCents, parseCents } from '@/lib/money'
import { timelineItems } from './preview'

const pickLabel = (slices: number, cents: number) => `${slices} ${slices === 1 ? 'slice' : 'slices'} · ${formatCents(cents)}`

// Board P3SetAsideSheet. Dismissing saves nothing (signed off: no "Nothing yet" chip).
export function SetAsideSheet({
  open,
  bill,
  initialCents,
  onClose,
  onSet,
}: {
  open: boolean
  bill: NewBill
  initialCents: number
  onClose: () => void
  onSet: (cents: number) => void
}) {
  // The parent remounts the sheet (a new key) each time it opens, so this starts fresh.
  const [text, setText] = useState(initialCents ? centsToInput(initialCents) : '')

  const cents = parseCents(text)
  // Where it lands: the API places the typed amount (fills slice 1 first).
  const preview = useQuery({
    queryKey: ['bill-preview', bill, cents ?? 0],
    queryFn: () => previewBill({ ...bill, starting_cents: cents ?? 0 }),
    placeholderData: keepPreviousData,
    enabled: open,
  })
  const p = preview.data
  const slices = p?.slices ?? []
  const tooMuch = cents !== null && cents > (bill.amount_cents ?? 0)
  const name = bill.name ?? ''

  function submit(e: FormEvent) {
    e.preventDefault()
    if (cents !== null && !tooMuch) onSet(cents)
  }

  return (
    <BottomSheet open={open} onClose={onClose} title={`Already set aside for ${name}?`}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <p className="m-0 text-body text-pretty text-soft-foreground">
          {p?.split ? 'Got a head start? Add it and it fills the slices in order.' : 'Got a head start? Add it and it counts toward this target.'}
        </p>
        <MoneyInput
          size="sm"
          label="Amount"
          value={text}
          onValueChange={setText}
          error={tooMuch ? `That’s more than ${name}’s ${formatCents(bill.amount_cents ?? 0)}.` : undefined}
        />
        {p?.head_starts?.length ? (
          <div className="flex flex-wrap gap-2">
            {p.head_starts.slice(0, 2).map((h) => (
              <Chip key={h.slices} selected={cents === h.cents} onClick={() => setText(centsToInput(h.cents ?? 0))}>
                {pickLabel(h.slices ?? 0, h.cents ?? 0)}
              </Chip>
            ))}
          </div>
        ) : null}
        {p?.split ? (
          <Card tone="sunken" className="gap-3">
            <span className="text-body font-medium text-pretty text-foreground">Where it lands: slice 1 first, then the next</span>
            <SliceTimeline
              label="Where it lands"
              items={timelineItems(slices, true, (s) => (
                <ProgressBar
                  size="sm"
                  totalCents={s.goal_cents ?? 0}
                  segments={[{ kind: 'adding', cents: s.credited_cents ?? 0 }]}
                  label={`Slice ${s.slice_number}`}
                  valueText={`Adding ${formatCents(s.credited_cents ?? 0)} of ${formatCents(s.goal_cents ?? 0)}`}
                />
              ))}
            />
          </Card>
        ) : null}
        <Button type="submit" fullWidth blockedReason={cents === null ? 'Type an amount' : tooMuch ? 'Lower the amount' : undefined}>
          {`Set ${formatCents(cents ?? 0)}`}
        </Button>
      </form>
    </BottomSheet>
  )
}
