import { useNavigate, useRouteContext, useSearch } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { haptic } from '@/ds'
import { undoEntry, type AccountDetails, type EntryPreview } from '@/lib/api'
import { centsToInput, parseCents } from '@/lib/money'
import { useGoBack } from '@/lib/nav'
import { useSplit } from '@/lib/split'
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
 * The draft lives here, so Back never loses what was typed.
 *
 * After an account was adjusted up (D151) it opens on step 3 with the amount
 * filled in and no source to pick, and ends on the account's page.
 */
export function AddFundsScreen() {
  const { linked } = useRouteContext({ from: '/add-funds' })
  return <AddFunds key={linked?.id} linked={linked} />
}

function AddFunds({ linked: loaded }: { linked?: AccountDetails }) {
  const navigate = useNavigate()
  // As it was on opening: saving settles the gap, and the page must not change under the check.
  const [linked] = useState(loaded)
  const [step, setStep] = useState(linked ? 3 : 1)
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
  const prefilled = useRef<string | null>(null)
  const prefill = () => {
    if (!target || !(rows.data ?? []).some((r) => r.target_id === target)) return
    const picked = Object.entries(split.lines).filter(([, l]) => l.selected)
    const untouched =
      prefilled.current === null ? picked.length === 0 : picked.length === 1 && picked[0][0] === target && picked[0][1].value === prefilled.current
    if (!untouched) return
    const value = centsToInput(amountCents)
    prefilled.current = value
    split.setValue(target, value)
  }

  // Back to where it was opened: Home, or a target's details.
  const close = useGoBack()
  const top = () => window.scrollTo({ top: 0 })
  const go = (n: number) => {
    setStep(n)
    top()
  }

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
            else void navigate({ to: '/' })
          }, 400)
        },
      },
    )

  switch (step) {
    case 1:
      return <AmountStep value={amount} onChange={setAmount} onNext={() => go(2)} onClose={close} />
    case 2:
      return (
        <SourceStep
          amountCents={amountCents}
          sourceId={source?.id ?? null}
          note={note}
          onSourceChange={(id, name) => setSource(id ? { id, name } : null)}
          onNoteChange={setNote}
          onBack={() => go(1)}
          onNext={() => {
            prefill()
            go(3)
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
          onBack={linked ? close : () => go(2)}
          onNext={() => go(4)}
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
          onBack={() => go(3)}
          onClose={close}
        />
      )
  }
}
