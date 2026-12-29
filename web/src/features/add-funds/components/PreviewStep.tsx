import {
  BarLegend,
  Button,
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
import type { Allocation, EntryPreview } from '@/lib/api'
import { formatCents, formatDollars } from '@/lib/money'
import { useOnline } from '@/lib/online'
import { copy, targetName } from '../copy'
import { useFinalPreview } from '../hooks/useAddFunds'
import { OfflineNote } from './OfflineNote'

type Props = {
  amountCents: number
  sourceName: string
  allocations: Allocation[]
  saving: boolean
  saved: boolean
  saveError: string | null
  onSave: (preview: EntryPreview) => void
  onBack: () => void
  onClose: () => void
}

/** Step 4: "Here is what changes", then "Add $420" (label morphs into a check, then Home + undo toast). */
export function PreviewStep({ amountCents, sourceName, allocations, saving, saved, saveError, onSave, onBack, onClose }: Props) {
  const preview = useFinalPreview(allocations, amountCents)
  const online = useOnline()
  const showSkeleton = useDelayedFlag(online && preview.isPending, 300)
  const locked = saving || saved
  const p = preview.data
  const week = p?.week.after

  return (
    <PagedForm
      step={4}
      total={copy.steps}
      eyebrow={copy.flow}
      amount={formatCents(amountCents)}
      title={copy.preview.title}
      onBack={onBack}
      onClose={onClose}
      locked={locked}
      footer={
        <CtaFooter
          note={saveError ? <InlineMessage title={copy.preview.failed} live="assertive">{saveError}</InlineMessage> : undefined}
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
            pendingLabel={copy.preview.adding_(amountCents)}
            blockedReason={!online ? copy.offline.save : p ? undefined : copy.preview.add(amountCents)}
            onClick={() => p && onSave(p)}
          >
            {saveError ? copy.retry : copy.preview.add(amountCents)}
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
                <TargetRow
                  name={targetName(t)}
                  change={formatCents(t.change_cents, { signed: true })}
                  bar={{
                    totalCents: t.after.goal_cents,
                    segments: [
                      { kind: 'progress', cents: t.before.credited_cents },
                      { kind: 'adding', cents: t.change_cents },
                    ],
                    valueText: `${formatDollars(t.before.dollars.saved)} saved, adding ${formatCents(t.change_cents)}, ${formatDollars(t.after.dollars.saved)} of ${formatDollars(t.after.dollars.goal)} after`,
                  }}
                  amounts={
                    <>
                      {formatDollars(t.before.dollars.saved)} → <span className="font-semibold text-foreground">{formatDollars(t.after.dollars.saved)}</span> /{' '}
                      {formatDollars(t.after.dollars.goal)}
                    </>
                  }
                  status={t.after.status === 'funded' ? <FundedMark /> : (
                      <>
                        <span className="font-semibold text-soft-foreground">{copy.preview.toGo(formatDollars(t.after.dollars.remaining))}</span> {copy.preview.afterThis}
                      </>
                    )}
                />
              </li>
            ))}
          </ul>
          <BarLegend
            className="mt-3"
            items={[
              { kind: 'progress', label: copy.preview.saved },
              { kind: 'adding', label: copy.preview.adding },
            ]}
          />
          <SummaryBox
            className="mt-4"
            rows={[
              { label: copy.preview.from, value: sourceName },
              ...(week && week.needed_cents > 0
                ? [
                    {
                      label: copy.preview.weekAfter,
                      value: `${formatDollars(week.dollars.made)} of ${formatDollars(week.dollars.needed)}${week.all_funded ? `\u00a0· ${copy.preview.allFunded}` : ''}`,
                    },
                  ]
                : []),
            ]}
          />
        </>
      )}
    </PagedForm>
  )
}
