import {
  AllocationStatus,
  Button,
  CtaFooter,
  EmptyState,
  FundedMark,
  Icon,
  InlineMessage,
  PagedForm,
  Skeleton,
  SkeletonGroup,
  TargetRow,
  useDelayedFlag,
} from '@/ds'
import type { AccountDetails, PickTarget } from '@/lib/api'
import { dueLabel } from '@/lib/dates'
import { formatCents, formatDollars, parseCents } from '@/lib/money'
import { useSettled, type Split } from '@/lib/split'
import { useOnline } from '@/lib/online'
import { copy, targetName } from '../copy'
import { useDraftPreview, useSuggest } from '../hooks/useAddFunds'
import { OfflineNote } from './OfflineNote'

type Props = {
  amountCents: number
  sourceName: string
  rows: { data?: PickTarget[]; isPending: boolean; isError: boolean; error: Error | null; refetch: () => unknown; isFetching: boolean }
  /** Giving out this account's adjustment: only its targets. */
  linked?: AccountDetails
  split: Split
  onBack: () => void
  onNext: () => void
  onClose: () => void
}

/** Step 3: "Where should it go?" Starts empty, with Suggest a split (signed off, Q1). */
export function PickStep({ amountCents, sourceName, rows, linked, split, onBack, onNext, onClose }: Props) {
  const suggest = useSuggest()
  const settled = useSettled(split.allocations)
  const preview = useDraftPreview(settled)
  const online = useOnline()
  const showSkeleton = useDelayedFlag(online && rows.isPending, 300)
  const after = new Map((preview.data?.targets ?? []).map((t) => [t.target_id, t]))

  const shown = (rows.data ?? []).filter((r) => !linked || r.account_id === linked.id)

  const blocked = split.leftCents > 0 ? copy.pick.left(split.leftCents) : split.leftCents < 0 ? copy.pick.over(-split.leftCents) : undefined

  return (
    <PagedForm
      step={3}
      total={copy.steps}
      eyebrow={copy.flow}
      amount={linked ? copy.linked.amount(amountCents, linked.name) : formatCents(amountCents)}
      detail={linked ? undefined : sourceName}
      title={copy.pick.title}
      onBack={onBack}
      onClose={onClose}
      footer={
        <CtaFooter
          note={
            split.suggested || linked ? (
              <div className="flex flex-col gap-1 text-center text-meta text-muted-foreground">
                {split.suggested ? <p className="m-0">{copy.pick.tapToChange}</p> : null}
                {linked ? <p className="m-0">{copy.linked.stays(linked.name, linked.balance_cents)}</p> : null}
              </div>
            ) : undefined
          }
        >
          <Button fullWidth blockedReason={blocked} onClick={onNext}>
            Preview
          </Button>
        </CtaFooter>
      }
    >
      <OfflineNote />
      {split.suggested ? (
        <div className="flex min-h-11 items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-meta text-soft-foreground">
            <Icon name="wand" size={18} className="shrink-0 text-foreground" />
            <span className="text-balance">{copy.pick.suggested}</span>
          </span>
          <Button variant="text" size="sm" onClick={split.clear}>
            {copy.pick.clear}
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            icon="wand"
            className="shrink-0 whitespace-nowrap"
            pending={suggest.isPending}
            blockedReason={online ? undefined : copy.offline.suggest}
            onClick={() => suggest.mutate({ amountCents, accountId: linked?.id }, { onSuccess: (s) => split.applySuggestion(s.allocations) })}
          >
            {copy.pick.suggest}
          </Button>
          {online ? <span className="text-meta text-muted-foreground">{copy.pick.suggestHint}</span> : null}
        </div>
      )}
      {suggest.isError ? <InlineMessage className="mt-2" title={suggest.error.message} /> : null}

      <AllocationStatus
        className="mt-2"
        verb={copy.pick.verb}
        placed={formatCents(split.placedCents)}
        total={formatCents(amountCents)}
        done={split.done}
      />

      {rows.isError ? (
        <InlineMessage
          title={copy.pick.loadFailed}
          action={{ label: copy.retry, onClick: () => void rows.refetch(), icon: 'refresh', pending: rows.isFetching }}
        >
          {rows.error?.message}
        </InlineMessage>
      ) : rows.isPending ? (
        showSkeleton ? (
          <SkeletonGroup label="Loading your targets" className="mt-2 flex flex-col gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} shape="block" className="h-24" />
            ))}
          </SkeletonGroup>
        ) : null
      ) : shown.length ? (
        <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
          {shown.map((t) => {
            const line = split.line(t.target_id)
            const typed = line.selected ? (parseCents(line.value) ?? 0) : 0
            const p = typed > 0 ? after.get(t.target_id) : undefined
            const name = targetName(t)
            return (
              <li key={t.target_id}>
                <TargetRow
                  name={name}
                  pick={{
                    selected: line.selected,
                    onSelectedChange: (on) => split.setSelected(t.target_id, on),
                    value: line.value,
                    onValueChange: (v) => split.setValue(t.target_id, v),
                  }}
                  bar={{
                    totalCents: t.goal_cents,
                    segments: [
                      { kind: 'progress', cents: t.credited_cents },
                      { kind: 'adding', cents: typed },
                    ],
                    valueText: `${formatDollars(t.dollars.saved)} of ${formatDollars(t.dollars.goal)} saved${typed ? `, adding ${formatCents(typed)}` : ''}`,
                  }}
                  amounts={
                    p ? (
                      <>
                        {formatDollars(p.before.dollars.saved)} → <span className="font-semibold text-foreground">{formatDollars(p.after.dollars.saved)}</span> /{' '}
                        {formatDollars(p.after.dollars.goal)}
                      </>
                    ) : (
                      <>
                        <span className="font-medium text-soft-foreground">{formatDollars(t.dollars.saved)}</span> / {formatDollars(t.dollars.goal)}
                      </>
                    )
                  }
                  status={p?.after.status === 'funded' ? <FundedMark /> : dueLabel(t.due_on, t.days_left, t.this_week)}
                />
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyState size="inline" title={copy.pick.empty.title}>
          {copy.pick.empty.body}
        </EmptyState>
      )}
    </PagedForm>
  )
}
