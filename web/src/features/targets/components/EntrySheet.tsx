import { BottomSheet, Button, haptic, InlineMessage, Skeleton, SkeletonGroup, TargetRow, useDelayedFlag } from '@/ds'
import { restoreEntry, type PreviewTarget } from '@/lib/api'
import { formatCents, formatDollars } from '@/lib/money'
import { useOnline } from '@/lib/online'
import type { EntrySeed } from '@/lib/sheets'
import { showEntryToast } from '@/lib/toast'
import { paceNeeded, shortName } from '@/lib/words'
import { copy, entryEyebrow, exact, removedToast, removeIntro, removeLabel } from '../copy'
import { useEntry, useRemoveEntry } from '../hooks/useTarget'

type Props = {
  /** The tapped history row; its words show while the rest loads. */
  entry: EntrySeed
  open: boolean
  onClose: () => void
}

/**
 * One entry: what it was, what removing it would change, and the button that
 * removes all of it (board P5RemoveSheet). For mistakes; Undo follows.
 */
export function EntrySheet({ entry: seed, open, onClose }: Props) {
  const details = useEntry(open ? seed.entryId : null)
  const remove = useRemoveEntry()
  const online = useOnline()
  const showBones = useDelayedFlag(details.isPending)
  const d = details.data
  const entry = d ?? seed
  const targets = d?.removal.targets ?? []
  const before = d?.removal.pace.before.dollars?.needed_per_day
  const after = d?.removal.pace.after.dollars?.needed_per_day

  const close = () => {
    if (remove.isPending) return
    remove.reset()
    onClose()
  }

  return (
    <BottomSheet open={open} onClose={close} eyebrow={entryEyebrow(entry)} title={entry.amount_cents === undefined ? copy.sheet.loading : exact(entry.amount_cents)}>
      {entry.note && !entry.starting ? <p className="m-0 -mt-2 text-body text-soft-foreground">{entry.kind === 'deduct' ? `For: ${entry.note}` : `Note: “${entry.note}”`}</p> : null}

      {details.isError ? (
        <InlineMessage
          title={copy.sheet.loadFailed}
          action={{ label: copy.retry, onClick: () => void details.refetch(), icon: 'refresh', pending: details.isFetching }}
        >
          {details.error.message}
        </InlineMessage>
      ) : !d ? (
        showBones ? (
          <SkeletonGroup label="Loading this entry" className="flex flex-col gap-2">
            <Skeleton className="h-4 w-60" />
            <Skeleton shape="block" className="h-24 w-full" />
          </SkeletonGroup>
        ) : (
          <div className="h-30" />
        )
      ) : (
        <>
          <p className="m-0 text-body text-soft-foreground">{removeIntro(d, targets.length)}</p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {targets.map((t) => (
              <li key={t.target_id}>
                <RemovalRow t={t} />
              </li>
            ))}
          </ul>
          {d.removal.pace_through && before !== undefined && after !== undefined && before !== after ? (
            <p className="m-0 flex items-center justify-between gap-3 text-body">
              <span className="font-medium text-balance">{paceNeeded(d.removal.pace_through)}</span>
              <span className="font-display text-title-sm font-semibold whitespace-nowrap">
                {formatDollars(before)} <span className="text-muted-foreground">→</span> <span className="text-needed">{formatDollars(after)}</span>
                <span className="font-sans text-meta font-normal text-muted-foreground">/day</span>
              </span>
            </p>
          ) : null}
          <div className="flex flex-col gap-3">
            {remove.isError ? (
              <InlineMessage title={copy.sheet.failed} live="assertive">
                {remove.error.message}
              </InlineMessage>
            ) : (
              <p className="m-0 text-center text-meta text-muted-foreground">{d.removable ? copy.sheet.hint : copy.sheet.lockedNote}</p>
            )}
            <Button
              variant="attention"
              icon="trash"
              fullWidth
              pending={remove.isPending}
              pendingLabel={copy.sheet.removing}
              blockedReason={!d.removable ? copy.sheet.locked : !online ? copy.sheet.offline : undefined}
              onClick={() =>
                remove.mutate(seed.entryId, {
                  onSuccess: () => {
                    haptic('success')
                    showEntryToast({ id: seed.entryId, undo: () => restoreEntry(seed.entryId), ...removedToast(d, targets.map((t) => t.name)) })
                    onClose()
                  },
                })
              }
            >
              {removeLabel(d)}
            </Button>
          </div>
        </>
      )}
    </BottomSheet>
  )
}

function RemovalRow({ t }: { t: PreviewTarget }) {
  const change = t.change_cents
  const unfunds = t.before.status === 'funded' && t.after.status !== 'funded'
  return (
    <TargetRow
      tone="sunken"
      name={t.slice_count > 1 ? `${t.name} · slice ${t.slice_number}` : t.name}
      change={formatCents(change, { cents: 'always', signed: true })}
      bar={{
        totalCents: t.after.goal_cents,
        segments:
          change < 0
            ? [
                { kind: 'progress', cents: t.after.credited_cents },
                { kind: 'removed', cents: -change },
              ]
            : [
                { kind: 'progress', cents: t.before.credited_cents },
                { kind: 'adding', cents: change },
              ],
        valueText: `${exact(t.before.credited_cents)} now, ${exact(t.after.credited_cents)} of ${exact(t.after.goal_cents)} after`,
      }}
      amounts={
        <>
          {exact(t.before.credited_cents)} → <span className="font-semibold text-foreground">{exact(t.after.credited_cents)}</span> / {exact(t.after.goal_cents)}
        </>
      }
      note={unfunds ? { tone: 'info', text: `${shortName(t)} won’t be funded anymore.` } : undefined}
    />
  )
}
