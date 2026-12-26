import { BottomSheet, Button, haptic, InlineMessage, Skeleton, SkeletonGroup, SummaryBox, useDelayedFlag } from '@/ds'
import { restoreAdjustment, restorePayment } from '@/lib/api'
import { useOnline } from '@/lib/online'
import { showEntryToast } from '@/lib/toast'
import { copy, exact, removedToast, rowEyebrow, signed } from '../copy'
import { useAccount, useRemoveRow } from '../hooks/useAccount'

type Props = { accountId: string; rowId: string; open: boolean; onClose: () => void }

/**
 * A paid bill or an adjustment: what it was, what the account would show
 * without it, and the button that takes it back (board P5AdjustRemove).
 */
export function AccountRowSheet({ accountId, rowId, open, onClose }: Props) {
  const account = useAccount(accountId, open)
  const remove = useRemoveRow()
  const online = useOnline()
  const showBones = useDelayedFlag(account.isPending)
  const a = account.data
  const row = a?.history.find((r) => r.id === rowId)

  const close = () => {
    if (remove.isPending) return
    remove.reset()
    onClose()
  }

  return (
    <BottomSheet open={open} onClose={close} eyebrow={a && row ? rowEyebrow(row, a.name) : undefined} title={row ? signed(row.change_cents) : copy.row.loading}>
      {a && row ? (
        <>
          {row.note ? <p className="m-0 -mt-2 text-body text-soft-foreground">Note: “{row.note}”</p> : null}
          {row.balance_without_cents !== undefined ? (
            <SummaryBox
              tone="sunken"
              rows={[
                {
                  label: copy.row.wouldShow(a.name),
                  value: (
                    <>
                      {exact(a.balance_cents)} → <span className="font-semibold">{exact(row.balance_without_cents)}</span>
                    </>
                  ),
                },
              ]}
            />
          ) : null}
          {remove.isError ? (
            <InlineMessage title={copy.row.failed} live="assertive">
              {remove.error.message}
            </InlineMessage>
          ) : null}
          <Button
            variant="attention"
            icon={row.kind === 'paid' ? undefined : 'trash'}
            fullWidth
            pending={remove.isPending}
            pendingLabel={copy.row.removing}
            blockedReason={online ? undefined : copy.row.offline}
            onClick={() =>
              remove.mutate(row, {
                onSuccess: () => {
                  haptic('success')
                  showEntryToast({
                    id: row.id,
                    undo: () => (row.kind === 'paid' ? restorePayment(row.id) : restoreAdjustment(row.id)),
                    ...removedToast(row, a.name),
                  })
                  onClose()
                },
              })
            }
          >
            {row.kind === 'paid' ? copy.row.removePaid : copy.row.removeAdjustment}
          </Button>
        </>
      ) : a ? (
        <p className="m-0 text-body text-soft-foreground">{copy.row.gone}</p>
      ) : account.isError ? (
        <InlineMessage title={copy.row.loadFailed} action={{ label: copy.retry, icon: 'refresh', onClick: () => void account.refetch(), pending: account.isFetching }}>
          {account.error.message}
        </InlineMessage>
      ) : showBones ? (
        <SkeletonGroup label="Loading this entry" className="flex flex-col gap-4">
          <Skeleton shape="block" className="h-14 w-full" />
          <Skeleton shape="block" className="h-13 w-full" />
        </SkeletonGroup>
      ) : (
        <div className="h-31" />
      )}
    </BottomSheet>
  )
}
