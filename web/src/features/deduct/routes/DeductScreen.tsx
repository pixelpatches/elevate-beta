import { useNavigate, useRouteContext } from '@tanstack/react-router'
import { useState } from 'react'
import { haptic } from '@/ds'
import { undoEntry, type AccountDetails, type EntryPreview } from '@/lib/api'
import { centsToInput, parseCents } from '@/lib/money'
import { useGoBack } from '@/lib/nav'
import { useSplit } from '@/lib/split'
import { showEntryToast } from '@/lib/toast'
import { AmountStep } from '../components/AmountStep'
import { PickStep } from '../components/PickStep'
import { PreviewStep } from '../components/PreviewStep'
import { linkedToastWords, toastWords } from '../copy'
import { useAccounts, usePickList, useSaveDeduct } from '../hooks/useDeduct'

/**
 * Deduct: three full pages (signed off): 1 Amount + what it was for,
 * 2 Deduct from where, 3 the new plan; then Home with the undo toast.
 * The draft lives here, so Back never loses what was typed.
 *
 * After an account was adjusted down (D151) it opens on step 2 with the
 * amount, the note and the account filled in, and ends on the account's page.
 */
export function DeductScreen() {
  const { linked } = useRouteContext({ from: '/deduct' })
  return <Deduct key={linked?.id} linked={linked} />
}

function Deduct({ linked: loaded }: { linked?: AccountDetails }) {
  const navigate = useNavigate()
  // As it was on opening: saving settles the gap, and the page must not change under the check.
  const [linked] = useState(loaded)
  const [step, setStep] = useState(linked ? 2 : 1)
  const [amount, setAmount] = useState(linked?.gap ? centsToInput(linked.gap.assignable_cents) : '')
  const [note, setNote] = useState(linked?.gap?.note ?? '')
  const [accountId, setAccountId] = useState<string | null>(linked?.id ?? null)
  const amountCents = parseCents(amount) ?? 0
  const rows = usePickList()
  const accounts = useAccounts().data ?? []
  const split = useSplit(amountCents, (rows.data ?? []).map((r) => r.target_id))
  const save = useSaveDeduct()
  const [saved, setSaved] = useState(false)

  // Back to where it was opened: Home, or a target's details.
  const close = useGoBack()
  const go = (n: number) => {
    setStep(n)
    window.scrollTo({ top: 0 })
  }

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
            else void navigate({ to: '/' })
          }, 400)
        },
      },
    )

  switch (step) {
    case 1:
      return <AmountStep value={amount} onChange={setAmount} note={note} onNoteChange={setNote} onNext={() => go(2)} onClose={close} />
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
          onBack={linked ? close : () => go(1)}
          onNext={() => go(3)}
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
          onBack={() => go(2)}
          onClose={close}
        />
      )
  }
}
