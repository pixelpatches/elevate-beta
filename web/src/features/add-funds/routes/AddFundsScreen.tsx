import { useRouteContext, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { haptic } from '@/ds'
import { undoEntry, type AccountDetails, type EntryPreview } from '@/lib/api'
import { centsToInput, parseCents } from '@/lib/money'
import { useFlowSteps } from '@/lib/nav'
import { usePrefill, useSplit } from '@/lib/split'
import { showEntryToast } from '@/lib/toast'
import { AmountStep } from '../components/AmountStep'
import { PickStep } from '../components/PickStep'
import { PreviewStep } from '../components/PreviewStep'
import { SourceStep } from '../components/SourceStep'
import { copy, linkedToastWords, toastWords } from '../copy'
import { usePickList, useSaveAdd } from '../hooks/useAddFunds'

/**
 * Add funds: four full pages (signed off): 1 Amount, 2 Source + optional
 * note, 3 Pick targets, 4 Preview; then Home with the undo toast.
 * The draft lives here and the step in the URL, so neither Back nor the
 * phone's back gesture loses what was typed.
 *
 * After an account was adjusted up (D151) it opens on step 3 with the amount
 * filled in and no source to pick, and ends on the account's page.
 */
export function AddFundsScreen() {
  const { linked } = useRouteContext({ from: '/add-funds' })
  return <AddFunds linked={linked} />
}

function AddFunds({ linked: loaded }: { linked?: AccountDetails }) {
  // As it was on opening: saving settles the gap, and the page must not change under the check.
  const [linked] = useState(loaded)
  const [amount, setAmount] = useState(linked?.gap ? centsToInput(linked.gap.assignable_cents) : '')
  const [source, setSource] = useState<{ id: string; name: string } | null>(null)
  const [note, setNote] = useState(linked?.gap?.note ?? '')
  const amountCents = parseCents(amount) ?? 0
  const rows = usePickList()
  const split = useSplit(amountCents, (rows.data ?? []).map((r) => r.target_id))
  const save = useSaveAdd()
  const [saved, setSaved] = useState(false)
  // Opened from Target details: that target starts picked with the whole
  // amount. Still editable, and once it's edited we leave it alone.
  const { target } = useSearch({ from: '/add-funds' })
  const prefill = usePrefill(split, amountCents, target && rows.data?.some((r) => r.target_id === target) ? { id: target } : undefined)

  const reachable = linked || (amountCents > 0 && source) ? (split.done ? 4 : 3) : amountCents > 0 ? 2 : 1
  // Close goes back to where it was opened: Home, or a target's details.
  const { step, next, back, close, finish } = useFlowSteps({ first: linked ? 3 : 1, last: 4, reachable, locked: save.isPending || saved })

  const onSave = (p: EntryPreview) =>
    save.mutate(
      { amountCents, allocations: split.allocations, note: note.trim() || undefined, incomeSourceId: source?.id, adjustmentId: linked?.gap?.adjustment_id },
      {
        onSuccess: (entry) => {
          haptic('success')
          setSaved(true)
          // Let the label morph into a check (~300ms), then Home + toast.
          setTimeout(() => {
            const { id } = entry
            if (id) showEntryToast({ id, undo: () => undoEntry(id), ...(linked ? linkedToastWords(amountCents, linked, p.targets) : toastWords(amountCents, p.targets)) })
            if (linked) close()
            else finish()
          }, 400)
        },
      },
    )

  switch (step) {
    case 1:
      return <AmountStep value={amount} onChange={setAmount} onNext={next} onClose={close} />
    case 2:
      return (
        <SourceStep
          amountCents={amountCents}
          sourceId={source?.id ?? null}
          note={note}
          onSourceChange={(id, name) => setSource(id ? { id, name } : null)}
          onNoteChange={setNote}
          onBack={back}
          onNext={() => {
            prefill()
            next()
          }}
          onClose={close}
        />
      )
    case 3:
      return (
        <PickStep
          amountCents={amountCents}
          sourceName={source?.name ?? ''}
          rows={rows}
          linked={linked}
          split={split}
          onBack={linked ? close : back}
          onNext={next}
          onClose={close}
        />
      )
    default:
      return (
        <PreviewStep
          amountCents={amountCents}
          sourceName={linked ? copy.linked.source : (source?.name ?? '')}
          allocations={split.allocations}
          saving={save.isPending}
          saved={saved}
          saveError={save.isError ? save.error.message : null}
          onSave={onSave}
          onBack={back}
          onClose={close}
        />
      )
  }
}
