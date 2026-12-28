import {
  AllocationStatus,
  Button,
  CtaFooter,
  EmptyState,
  Icon,
  InlineMessage,
  PagedForm,
  SegmentedControl,
  Skeleton,
  SkeletonGroup,
  TargetRow,
  useDelayedFlag,
} from '@/ds'
import type { Account, AccountDetails, PickTarget } from '@/lib/api'
import { dueLabel } from '@/lib/dates'
import { formatCents, formatDollars, parseCents } from '@/lib/money'
import { useSettled, type Split } from '@/lib/split'
import { shortName, targetName } from '@/lib/words'
import { useOnline } from '@/lib/online'
import { copy } from '../copy'
import { useDraftPreview, useSuggest } from '../hooks/useDeduct'
import { OfflineNote } from './OfflineNote'

/** The filter's value for "All": no account id looks like this. */
const ALL = 'all'

type Props = {
  amountCents: number
  rows: { data?: PickTarget[]; isPending: boolean; isError: boolean; error: Error | null; refetch: () => unknown; isFetching: boolean }
  accounts: Account[]
  accountId: string | null
  onAccountChange: (id: string | null) => void
  /** Settling this account's adjustment: only its targets, and no account filter. */
  linked?: AccountDetails
  split: Split
  onBack: () => void
  onNext: () => void
  onClose: () => void
}

/**
 * Step 2: "Deduct from where?" Only targets with money saved, an account
 * filter, and Suggest (takes from what's due last, Q2). A field can't go
 * past what a target holds (Q4); a funded target gets a grey heads-up (Q3).
 */
export function PickStep({ amountCents, rows, accounts, accountId, onAccountChange, linked, split, onBack, onNext, onClose }: Props) {
  const suggest = useSuggest()
  const settled = useSettled(split.allocations)
  const preview = useDraftPreview(settled)
  const online = useOnline()
  const showSkeleton = useDelayedFlag(online && rows.isPending, 300)
  const after = new Map((preview.data?.targets ?? []).map((t) => [t.target_id, t]))
  const account = accounts.find((a) => a.id === accountId)

  // A filtered-out row that already has an amount stays in view, so nothing is deducted out of sight.
  const shown = (rows.data ?? []).filter((r) => !accountId || r.account_id === accountId || split.line(r.target_id).value !== '')

  const blocked = split.leftCents > 0 ? copy.pick.left(split.leftCents) : split.leftCents < 0 ? copy.pick.over(-split.leftCents) : undefined
  const notes = [split.suggested ? copy.pick.suggestedNote : null, linked ? copy.linked.stays(linked.name, linked.balance_cents) : account ? copy.pick.filtered(account.name ?? '') : null].filter(Boolean)

  return (
    <PagedForm
      step={2}
      total={copy.steps}
      eyebrow={copy.flow}
      amount={linked ? copy.linked.amount(amountCents, linked.name) : formatCents(amountCents)}
      title={copy.pick.title}
      onBack={onBack}
      onClose={onClose}
      footer={
        <CtaFooter
          note={
            notes.length ? (
              <div className="flex flex-col gap-1">
                {notes.map((n) => (
                  <p key={n} className="m-0 text-center text-meta text-muted-foreground">
                    {n}
                  </p>
                ))}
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
      {accounts.length > 1 && !linked ? (
        <SegmentedControl
          label={copy.pick.accounts}
          icon="filter"
          value={accountId ?? ALL}
          onValueChange={(v) => onAccountChange(v === ALL ? null : v)}
          options={[
            { value: ALL, label: copy.pick.allAccounts },
            ...accounts.flatMap((a) => (a.id && a.name ? [{ value: a.id, label: a.name }] : [])),
          ]}
        />
      ) : null}

      <div className="mt-4">
        {split.suggested ? (
          <div className="flex min-h-11 items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-meta text-soft-foreground">
              <Icon name="wand" size={18} className="shrink-0 text-foreground" />
              {copy.pick.suggested}
            </span>
            <Button variant="text" size="sm" onClick={split.clear}>
              {copy.pick.clear}
            </Button>
          </div>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            icon="wand"
            className="shrink-0 whitespace-nowrap"
            pending={suggest.isPending}
            blockedReason={online ? undefined : copy.offline.suggest}
            onClick={() =>
              suggest.mutate({ amountCents, accountId: accountId ?? undefined }, { onSuccess: (s) => split.applySuggestion(s.allocations) })
            }
          >
            {copy.pick.suggest}
          </Button>
        )}
      </div>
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
            {[0, 1, 2].map((i) => (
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
            const unfunds = p && p.before.status === 'funded' && p.after.status !== 'funded'
            // The cap stays amber only while there's still some left to place elsewhere.
            const capped = line.capped && split.leftCents > 0
            return (
              <li key={t.target_id}>
                <TargetRow
                  name={targetName(t)}
                  pick={{
                    selected: line.selected,
                    onSelectedChange: (on) => split.setSelected(t.target_id, on),
                    value: line.value,
                    onValueChange: (v) => split.setValue(t.target_id, v, t.deductible_cents),
                    negative: true,
                    invalid: capped,
                  }}
                  bar={{
                    totalCents: t.goal_cents,
                    segments: p
                      ? [
                          { kind: 'progress', cents: p.after.credited_cents },
                          { kind: 'removed', cents: Math.abs(p.change_cents) },
                        ]
                      : [{ kind: 'progress', cents: t.credited_cents }],
                    valueText: `${formatDollars(t.dollars.saved)} of ${formatDollars(t.dollars.goal)} saved${typed ? `, deducting ${formatCents(typed)}` : ''}`,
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
                  status={dueLabel(t.due_on, t.days_left, t.this_week)}
                  note={
                    capped
                      ? { tone: 'attention', text: copy.pick.cap(shortName(t), t.deductible_cents, split.leftCents) }
                      : unfunds
                        ? { tone: 'info', text: copy.pick.unfunds(t) }
                        : undefined
                  }
                />
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyState size="inline" title={copy.pick.empty.title}>
          {account ? copy.pick.emptyFiltered(account.name ?? '') : copy.pick.empty.body}
        </EmptyState>
      )}
    </PagedForm>
  )
}
