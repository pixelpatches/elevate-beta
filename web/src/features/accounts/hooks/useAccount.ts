import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  accountQuery,
  adjustAccount,
  adjustAccounts,
  adjustmentPreviewQuery,
  balancesPreviewQuery,
  createAccount,
  moneyKeys,
  undoAdjustment,
  undoPayment,
  type AccountRow,
  type StatedBalance,
} from '@/lib/api'

export const useAccount = (id: string, enabled = true) => useQuery({ ...accountQuery(id), enabled })

/** "Checking will show $902.50" while typing. Keeps the last answer while the next one loads. */
export const useAdjustmentPreview = (accountId: string, balanceCents: number | null) =>
  useQuery({ ...adjustmentPreviewQuery(accountId, balanceCents), placeholderData: (prev) => (balanceCents === null ? undefined : prev) })

function useRefresh() {
  const qc = useQueryClient()
  return () => Promise.all(moneyKeys.map((queryKey) => qc.invalidateQueries({ queryKey })))
}

export function useAdjust(accountId: string) {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ balanceCents, note }: { balanceCents: number; note?: string }) => adjustAccount(accountId, balanceCents, note),
    onSuccess: refresh,
  })
}

/** "+$35.50 from $1,240.00" for each balance changed on Edit balances. */
export const useBalancesPreview = (accounts: StatedBalance[]) => useQuery({ ...balancesPreviewQuery(accounts), placeholderData: (prev) => prev })

export function useAdjustAll() {
  const refresh = useRefresh()
  return useMutation({ mutationFn: (accounts: StatedBalance[]) => adjustAccounts(accounts), onSuccess: refresh })
}

export function useAddAccount() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ name, balanceCents }: { name: string; balanceCents?: number }) => createAccount(name, balanceCents),
    onSuccess: refresh,
  })
}

export function useUndoAdjustment() {
  const refresh = useRefresh()
  return useMutation({ mutationFn: undoAdjustment, onSettled: refresh })
}

/** Takes back a payment or an adjustment from the account's history. */
export function useRemoveRow() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (r: AccountRow) => (r.kind === 'paid' ? undoPayment(r.id) : undoAdjustment(r.id)),
    // Whatever happened, show what's true now (it may be gone on the other phone).
    onSettled: refresh,
  })
}
