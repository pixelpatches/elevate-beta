// Marking a bill paid, the same way from Home, Target details and an
// account's page: its money leaves the account, then the undo toast.

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { markNotYetPaid, markPaid, moneyKeys, undoPayment, type Payment } from '../api'
import { formatCents } from '../money'
import { openMoneySheet } from '../sheets'
import { showEntryToast } from '../toast'

export type PaidBill = {
  /** Any slice of the bill; the whole bill is marked. */
  targetId: string
  name: string
  accountName: string
  /** Its account was adjusted since the due date, so ask first if the money was already out. */
  adjustedOn?: string
  /** The answer, once known. */
  alreadyOut?: boolean
}

function paidToast(p: Payment) {
  showEntryToast({
    id: p.id,
    undo: () => undoPayment(p.id),
    message: `${p.name} is paid.`,
    detail: p.already_out ? `${p.account_name} stays as it is.` : `${formatCents(p.left_cents)} left ${p.account_name}.`,
    undone: { message: `Undone. ${p.name} isn’t marked paid.`, detail: p.already_out ? undefined : `${formatCents(p.left_cents)} is back in ${p.account_name}.` },
  })
}

export function useMarkPaid() {
  const qc = useQueryClient()
  const refresh = () => Promise.all(moneyKeys.map((queryKey) => qc.invalidateQueries({ queryKey })))
  const paid = useMutation({
    mutationFn: ({ bill }: { bill: PaidBill; onPaid?: () => void }) => markPaid(bill.targetId, bill.alreadyOut),
    // onPaid runs here, not per call: the refresh can take the asking card off the screen first.
    onSuccess: (p, { onPaid }) => {
      paidToast(p)
      onPaid?.()
      return refresh()
    },
  })
  const notYet = useMutation({
    mutationFn: ({ targetId }: { targetId: string; onDone?: () => void }) => markNotYetPaid(targetId),
    onSuccess: (_, { onDone }) => {
      onDone?.()
      return refresh()
    },
  })

  return {
    /** Marks it paid, or asks first when the account was adjusted since it was due. */
    mark: (b: PaidBill, onPaid?: () => void) => {
      if (b.adjustedOn && b.alreadyOut === undefined) {
        openMoneySheet({ kind: 'already-out', targetId: b.targetId, name: b.name, accountName: b.accountName, adjustedOn: b.adjustedOn })
        return
      }
      paid.mutate({ bill: b, onPaid })
    },
    marking: paid.isPending,
    /** "Not yet": Home asks again tomorrow. */
    notYet: (targetId: string, onDone?: () => void) => notYet.mutate({ targetId, onDone }),
    savingNotYet: notYet.isPending,
    error: paid.error?.message ?? notYet.error?.message ?? null,
  }
}
