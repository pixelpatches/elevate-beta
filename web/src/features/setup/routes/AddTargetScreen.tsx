import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { haptic } from '@/ds'
import { accountsQuery, createBill, householdQuery, moneyKeys, undoBill, type BillPreview, type NewBill } from '@/lib/api'
import { todayIn, weekdayMonthDay } from '@/lib/dates'
import { formatCents, parseCents } from '@/lib/money'
import { useFlowSteps } from '@/lib/nav'
import { repeatsFor } from '@/lib/repeats'
import { showEntryToast } from '@/lib/toast'
import { repeatsWords } from '@/lib/words'
import { emptyDraft } from '../format'
import { DueStep } from '../steps/DueStep'
import { PreviewStep } from '../steps/PreviewStep'
import { TargetNameStep } from '../steps/TargetNameStep'
import { WhichAccountStep } from '../steps/WhichAccountStep'

const FLOW = 'New target'

/** "First slice is due Fri, Jan 1." The first one that still needs money; nothing when a head start covers it all. */
function toastDetail(p: BillPreview): string | undefined {
  const next = p.slices?.find((s) => s.status !== 'funded')
  if (!next) return undefined
  const due = `due ${weekdayMonthDay(next.due_on ?? '')}.`
  if (!p.split) return `D${due.slice(1)}`
  return `${next.slice_number === 1 ? 'First slice' : `Slice ${next.slice_number}`} is ${due}`
}

/**
 * Add a target after Setup (boards P5AddTarget1 to 4): Setup's steps, then
 * back where it was opened, with an undo toast. The account step is skipped
 * when there's one account, or it was opened from an account's page.
 */
export function AddTargetScreen() {
  const queryClient = useQueryClient()
  const { account } = useSearch({ from: '/add-target' })
  const household = useQuery(householdQuery)
  const accounts = useQuery(accountsQuery).data ?? []
  // Decided once, so the number of steps can't change halfway.
  const [preset] = useState(() => (accounts.length === 1 ? accounts[0] : accounts.find((a) => a.id === account))?.id ?? null)
  const pick = preset === null
  const last = pick ? 4 : 3
  const [draft, setDraft] = useState({ ...emptyDraft, accountId: preset })
  const [saved, setSaved] = useState(false)

  const bill: NewBill = {
    account_id: draft.accountId ?? '',
    name: draft.name,
    amount_cents: parseCents(draft.amountText) ?? 0,
    due_on: draft.dueOn ?? '',
    repeats: repeatsFor(draft.repeats),
  }
  const save = useMutation({
    mutationFn: (startingCents: number) => createBill({ ...bill, starting_cents: startingCents }),
    onSuccess: () => Promise.all(moneyKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  })

  const reachable = !draft.name || !bill.amount_cents ? 1 : !draft.dueOn ? 2 : !draft.accountId ? 3 : last
  const { step, next, back, close } = useFlowSteps({ first: 1, last, reachable, locked: save.isPending || saved })

  const onSave = (startingCents: number, preview: BillPreview) =>
    save.mutate(startingCents, {
      onSuccess: ({ bill_id: id }) => {
        haptic('success')
        setSaved(true)
        // Let the label morph into a check (~300ms), then back + toast.
        setTimeout(() => {
          if (id) {
            showEntryToast({
              id,
              undo: () => undoBill(id),
              message: `Added ${draft.name}.`,
              detail: toastDetail(preview),
              undone: { message: `Undone. ${draft.name} is removed.` },
            })
          }
          close()
        }, 400)
      },
    })

  const eyebrow = `${FLOW} · ${draft.name}`
  if (step === 1) {
    return (
      <TargetNameStep
        total={last}
        eyebrow={FLOW}
        description="A bill, or anything else."
        initial={draft}
        onClose={close}
        onNext={(v) => {
          setDraft((d) => ({ ...d, ...v }))
          next()
        }}
      />
    )
  }
  if (step === 2) {
    return (
      <DueStep
        eyebrow={eyebrow}
        total={last}
        today={todayIn(household.data?.time_zone)}
        initial={draft}
        onBack={back}
        onClose={close}
        onNext={(v) => {
          setDraft((d) => ({ ...d, ...v }))
          next()
        }}
      />
    )
  }
  if (step === 3 && pick) {
    return (
      <WhichAccountStep
        eyebrow={eyebrow}
        accounts={accounts}
        initial={draft.accountId}
        onBack={back}
        onClose={close}
        onNext={(accountId) => {
          setDraft((d) => ({ ...d, accountId }))
          next()
        }}
      />
    )
  }
  return (
    <PreviewStep
      eyebrow={FLOW}
      total={last}
      bill={bill}
      repeatsText={repeatsWords(bill.repeats)}
      accountName={accounts.find((a) => a.id === draft.accountId)?.name ?? ''}
      splitWords={(slices, threshold) => `Over ${formatCents(threshold)}, so it’s split into ${slices} even weekly slices.`}
      thresholdCents={household.data?.split_threshold_cents ?? 40000}
      showPace
      onBack={back}
      onClose={close}
      onSave={onSave}
      saving={save.isPending}
      saved={saved}
      saveError={save.error?.message ?? null}
    />
  )
}
