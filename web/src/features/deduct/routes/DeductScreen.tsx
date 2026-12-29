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
import { linkedToastWords, toastWords } from '../copy'
import { useAccounts, usePickList, useSaveDeduct } from '../hooks/useDeduct'

/**
 * Deduct: three full pages (signed off): 1 Amount + what it was for,
 * 2 Deduct from where, 3 the new plan; then Home with the undo toast.
 * The draft lives here and the step in the URL, so neither Back nor the
 * phone's back gesture loses what was typed.
 *
 * After an account was adjusted down (D151) it opens on step 2 with the
 * amount, the note and the account filled in, and ends on the account's page.
 */
export function DeductScreen() {
  const { linked } = useRouteContext({ from: '/deduct' })
  return <Deduct linked={linked} />
}

function Deduct({ linked: loaded }: { linked?: AccountDetails }) {
  // As it was on opening: saving settles the gap, and the page must not change under the check.
  const [linked] = useState(loaded)
  const [amount, setAmount] = useState(linked?.gap ? centsToInput(linked.gap.assignable_cents) : '')
  const [note, setNote] = useState(linked?.gap?.note ?? '')
  const [accountId, setAccountId] = useState<string | null>(linked?.id ?? null)
  const amountCents = parseCents(amount) ?? 0
  const rows = usePickList()
  const accounts = useAccounts().data ?? []
  const split = useSplit(amountCents, (rows.data ?? []).map((r) => r.target_id))
  const save = useSaveDeduct()
  const [saved, setSaved] = useState(false)

  // Opened from Target details: that target starts picked. When its money sits
  // on other slices of the bill, the one due last gives first, like Suggest.
  const { target, bill } = useSearch({ from: '/deduct' })
  const start = rows.data?.find((r) => r.target_id === target) ?? rows.data?.findLast((r) => bill !== undefined && r.bill_id === bill)
  const prefill = usePrefill(split, amountCents, start && { id: start.target_id, capCents: start.deductible_cents })

  const reachable = linked || amountCents > 0 ? (split.done ? 3 : 2) : 1
  // Close goes back to where it was opened: Home, or a target's details.
  const { step, next, back, close, finish } = useFlowSteps({ first: linked ? 2 : 1, last: 3, reachable, locked: save.isPending || saved })

  const onSave = (p: EntryPreview) =>
    save.mutate(
      { amountCents, allocations: split.allocations, note: note.trim() || undefined, adjustmentId: linked?.gap?.adjustment_id },
      {
        onSuccess: (entry) => {
          haptic('success')
          setSaved(true)
          // Let the label morph into a check (~300ms), then Home + toast.
          setTimeout(() => {
            const { id } = entry
            if (id) showEntryToast({ id, undo: () => undoEntry(id), ...(linked ? linkedToastWords(amountCents, linked, p) : toastWords(amountCents, p)) })
            if (linked) close()
            else finish()
          }, 400)
        },
      },
    )

  switch (step) {
    case 1:
      return (
        <AmountStep
          value={amount}
          onChange={setAmount}
          note={note}
          onNoteChange={setNote}
          onNext={() => {
            prefill()
            next()
          }}
          onClose={close}
        />
      )
    case 2:
      return (
        <PickStep
          amountCents={amountCents}
          rows={rows}
          accounts={accounts}
          accountId={accountId}
          onAccountChange={setAccountId}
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
          note={note}
          accounts={accounts}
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
