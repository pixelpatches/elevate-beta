import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { BarLegend, Button, CtaFooter, FundedMark, haptic, InlineMessage, PagedForm, Skeleton, SkeletonGroup, SummaryBox, TargetRow, useDelayedFlag } from '@/ds'
import { undoEntry, type CoverPreview, type CoverTarget } from '@/lib/api'
import { formatCents, formatDollars } from '@/lib/money'
import { useOnline } from '@/lib/online'
import { showEntryToast } from '@/lib/toast'
import { copy, moveWords, paceAfter, putLabel, puttingLabel, rowName, toastWords } from '../copy'
import { useCoverPreview, useSaveCover } from '../hooks/useCover'

type Props = { accountId: string; onBack: () => void; onClose: () => void }

/** Step 2: "Here's what changes", then "Put $1,125 on January" (label morphs into a check, then Home + undo toast). */
export function ReviewStep({ accountId, onBack, onClose }: Props) {
  const navigate = useNavigate()
  const online = useOnline()
  const preview = useCoverPreview(accountId)
  const save = useSaveCover()
  const [saved, setSaved] = useState(false)
  const showBones = useDelayedFlag(preview.isPending)
  const locked = save.isPending || saved
  // A failed refresh means what's on screen may no longer be true.
  const p = preview.isError ? undefined : preview.data
  const move = p ? moveWords(p) : null

  const onSave = (shown: CoverPreview) =>
    save.mutate(shown, {
      onSuccess: (entry) => {
        haptic('success')
        setSaved(true)
        // Let the label morph into a check (~300ms), then Home + toast.
        setTimeout(() => {
          const { id } = entry
          if (id) showEntryToast({ id, undo: () => undoEntry(id), ...toastWords(shown) })
          void navigate({ to: '/', replace: true })
        }, 400)
      },
    })

  return (
    <PagedForm
      step={2}
      total={copy.steps}
      eyebrow={p ? copy.flow(p.month) : copy.flowLoading}
      amount={p ? formatCents(p.amount_cents) : undefined}
      detail={p?.account_name}
      title={copy.review.title}
      onBack={onBack}
      onClose={onClose}
      locked={locked}
      footer={
        <CtaFooter
          note={
            save.isError ? (
              <InlineMessage title={copy.review.failed} live="assertive">
                {save.error.message}
              </InlineMessage>
            ) : move ? (
              <InlineMessage tone="info" title={move.title}>
                {move.body}
              </InlineMessage>
            ) : undefined
          }
          secondary={
            <Button variant="secondary" fullWidth onClick={onBack} blockedReason={locked ? copy.back : undefined}>
              {copy.back}
            </Button>
          }
        >
          <Button
            fullWidth
            pending={save.isPending}
            done={saved}
            pendingLabel={p ? puttingLabel(p) : undefined}
            blockedReason={p && !preview.isFetching ? undefined : p ? putLabel(p) : copy.flowLoading}
            onClick={() => p && onSave(p)}
          >
            {p ? putLabel(p) : copy.flowLoading}
          </Button>
        </CtaFooter>
      }
    >
      {p ? (
        <Changes p={p} />
      ) : preview.isError ? (
        <InlineMessage title={copy.review.loadFailed} action={{ label: copy.retry, onClick: () => void preview.refetch(), icon: 'refresh', pending: preview.isFetching }}>
          {preview.error.message}
        </InlineMessage>
      ) : !online ? (
        <InlineMessage tone="offline" title={copy.offline.title}>
          {copy.offline.body}
        </InlineMessage>
      ) : showBones ? (
        <SkeletonGroup label="Loading the preview" className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} shape="block" className="h-28" />
          ))}
        </SkeletonGroup>
      ) : null}
    </PagedForm>
  )
}

function Changes({ p }: { p: CoverPreview }) {
  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {p.targets.map((t) => (
          <li key={t.target_id}>
            <Row t={t} />
          </li>
        ))}
      </ul>
      {p.targets.some((t) => t.after.status !== 'funded') ? (
        <BarLegend
          className="mt-3"
          items={[
            { kind: 'progress', label: copy.review.saved },
            { kind: 'adding', label: copy.review.adding },
          ]}
        />
      ) : null}
      <SummaryBox
        className="mt-4"
        rows={[
          {
            label: copy.review.free(p.account_name),
            value: (
              <>
                {formatCents(p.free_before_cents)} → {formatCents(p.free_after_cents)}
              </>
            ),
          },
          { label: copy.review.pace, value: paceAfter(p) },
        ]}
      />
    </>
  )
}

function Row({ t }: { t: CoverTarget }) {
  const funded = t.after.status === 'funded'
  return (
    <TargetRow
      name={rowName(t)}
      change={formatCents(t.change_cents, { signed: true })}
      bar={{
        totalCents: t.after.goal_cents,
        segments: funded
          ? [{ kind: 'funded', cents: t.after.goal_cents }]
          : [
              { kind: 'progress', cents: t.before.credited_cents },
              { kind: 'adding', cents: t.change_cents },
            ],
        valueText: `${formatDollars(t.before.dollars.saved)} saved, adding ${formatCents(t.change_cents)}, ${formatDollars(t.after.dollars.saved)} of ${formatDollars(t.after.dollars.goal)} after`,
      }}
      amounts={
        <>
          {formatDollars(t.before.dollars.saved)} → <span className="font-semibold text-foreground">{formatDollars(t.after.dollars.saved)}</span> / {formatDollars(t.after.dollars.goal)}
        </>
      }
      status={funded ? <FundedMark /> : <span className="font-semibold text-soft-foreground">{copy.toGo(t.after.remaining_cents)}</span>}
    />
  )
}
