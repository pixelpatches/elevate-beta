import {
  BarLegend,
  Button,
  Card,
  CtaFooter,
  FundedMark,
  InlineMessage,
  PagedForm,
  Skeleton,
  SkeletonGroup,
  SummaryBox,
  TargetRow,
  useDelayedFlag,
} from '@/ds'
import type { Account, Allocation, EntryPreview, PreviewTarget } from '@/lib/api'
import { byLabel, dueLabel } from '@/lib/dates'
import { formatCents, formatDollars } from '@/lib/money'
import { paceNeeded, targetName } from '@/lib/words'
import { useOnline } from '@/lib/online'
import { copy } from '../copy'
import { useFinalPreview } from '../hooks/useDeduct'
import { OfflineNote } from './OfflineNote'

type Props = {
  amountCents: number
  note: string
  accounts: Account[]
  allocations: Allocation[]
  saving: boolean
  saved: boolean
  saveError: string | null
  onSave: (preview: EntryPreview) => void
  onBack: () => void
  onClose: () => void
}

/** Step 3: "Here is the new plan", then "Deduct $60" (label morphs into a check, then Home + undo toast). */
export function PreviewStep({ amountCents, note, accounts, allocations, saving, saved, saveError, onSave, onBack, onClose }: Props) {
  const preview = useFinalPreview(allocations, amountCents)
  const online = useOnline()
  const showSkeleton = useDelayedFlag(online && preview.isPending, 300)
  const locked = saving || saved
  const p = preview.data
  const spentFrom = p?.account_id ? accounts.find((a) => a.id === p.account_id)?.name : undefined
  const pace = p ? [p.pace.before.dollars?.needed_per_day, p.pace.after.dollars?.needed_per_day] : []
  const summary = [
    ...(note.trim() ? [{ label: copy.preview.for, value: note.trim() }] : []),
    ...(spentFrom ? [{ label: copy.preview.spentFrom, value: spentFrom }] : []),
  ]

  return (
    <PagedForm
      step={3}
      total={copy.steps}
      eyebrow={copy.flow}
      amount={formatCents(amountCents)}
      title={copy.preview.title}
      onBack={onBack}
      onClose={onClose}
      locked={locked}
      footer={
        <CtaFooter
          note={
            saveError ? (
              <InlineMessage title={copy.preview.failed} live="assertive">
                {saveError}
              </InlineMessage>
            ) : (
              <p className="m-0 text-center text-meta text-muted-foreground">{copy.preview.reassure}</p>
            )
          }
          secondary={
            <Button variant="secondary" fullWidth onClick={onBack} blockedReason={locked ? copy.preview.back : undefined}>
              {copy.preview.back}
            </Button>
          }
        >
          <Button
            fullWidth
            pending={saving}
            done={saved}
            pendingLabel={copy.preview.deducting(amountCents)}
            blockedReason={!online ? copy.offline.save : p ? undefined : copy.preview.deduct(amountCents)}
            onClick={() => p && onSave(p)}
          >
            {saveError ? copy.retry : copy.preview.deduct(amountCents)}
          </Button>
        </CtaFooter>
      }
    >
      <OfflineNote />
      {preview.isError ? (
        <InlineMessage
          title={copy.preview.loadFailed}
          action={{ label: copy.retry, onClick: () => void preview.refetch(), icon: 'refresh', pending: preview.isFetching }}
        >
          {preview.error.message}
        </InlineMessage>
      ) : !p ? (
        showSkeleton ? (
          <SkeletonGroup label="Loading the preview" className="flex flex-col gap-2">
            {allocations.map((a) => (
              <Skeleton key={a.target_id} shape="block" className="h-28" />
            ))}
          </SkeletonGroup>
        ) : null
      ) : (
        <>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {p.targets.map((t) => (
              <li key={t.target_id}>
                <PreviewRow t={t} />
              </li>
            ))}
          </ul>
          <BarLegend
            className="mt-3"
            items={[
              { kind: 'progress', label: copy.preview.saved },
              { kind: 'removed', label: copy.preview.deducted },
            ]}
          />
          {p.targets.map((t) => (t.catch_up?.length ? <CatchUpCard key={t.target_id} t={t} /> : null))}
          {p.pace_through && pace[0] !== undefined && pace[1] !== undefined ? (
            <Card className="mt-4 flex-row items-center justify-between gap-3">
              <span className="text-body font-medium text-balance">{paceNeeded(p.pace_through)}</span>
              <span className="font-display text-title-sm font-semibold whitespace-nowrap">
                {formatDollars(pace[0])} <span className="text-muted-foreground">→</span> <span className="text-needed">{formatDollars(pace[1])}</span>
                <span className="font-sans text-meta font-normal text-muted-foreground">{copy.preview.perDay}</span>
              </span>
            </Card>
          ) : null}
          {summary.length ? <SummaryBox className="mt-4" rows={summary} /> : null}
        </>
      )}
    </PagedForm>
  )
}

function PreviewRow({ t }: { t: PreviewTarget }) {
  const unfunds = t.before.status === 'funded' && t.after.status !== 'funded'
  const removed = Math.abs(t.change_cents)
  return (
    <TargetRow
      name={targetName(t)}
      change={formatCents(t.change_cents, { signed: true })}
      bar={{
        totalCents: t.after.goal_cents,
        segments: [
          { kind: 'progress', cents: t.after.credited_cents },
          { kind: 'removed', cents: removed },
        ],
        valueText: `${formatDollars(t.before.dollars.saved)} saved, deducting ${formatCents(removed)}, ${formatDollars(t.after.dollars.saved)} of ${formatDollars(t.after.dollars.goal)} after`,
      }}
      amounts={
        <>
          {formatDollars(t.before.dollars.saved)} → <span className="font-semibold text-foreground">{formatDollars(t.after.dollars.saved)}</span> /{' '}
          {formatDollars(t.after.dollars.goal)}
        </>
      }
      status={
        t.after.status === 'funded' ? <FundedMark /> : (
          <>
            <span className="font-semibold text-soft-foreground">{copy.preview.toGo(formatDollars(t.after.dollars.remaining))}</span> ·{' '}
            {dueLabel(t.due_on, t.days_left, t.days_left < 7)}
          </>
        )
      }
      note={unfunds ? { tone: 'info', text: copy.pick.unfunds(t) } : undefined}
    />
  )
}

/** "If slice 1 isn't topped up by Sun": later slices' goals if the gap rolls over (Q5). */
function CatchUpCard({ t }: { t: PreviewTarget }) {
  return (
    <Card className="mt-4 gap-3">
      <div className="flex flex-col gap-2">
        <h2 className="m-0 text-body font-semibold">{copy.preview.catchUpTitle(t.slice_number, byLabel(t.due_on, t.days_left))}</h2>
        <p className="m-0 text-body text-soft-foreground">{copy.preview.catchUpBody(t.after.remaining_cents)}</p>
      </div>
      <dl className="m-0 flex flex-col gap-2 text-body">
        {(t.catch_up ?? []).map((s) => (
          <div key={s.target_id} className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{copy.preview.slice(s.slice_number)}</dt>
            <dd className="m-0 text-muted-foreground">
              {formatDollars(s.dollars.goal)} → <span className="font-semibold text-foreground">{formatDollars(s.dollars.goal_if_missed)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}
