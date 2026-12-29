import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  ActionRow,
  Button,
  Card,
  CtaFooter,
  Icon,
  InlineMessage,
  MetaLine,
  PagedForm,
  ProgressBar,
  Skeleton,
  SkeletonGroup,
  SliceTimeline,
  useDelayedFlag,
} from '@/ds'
import { ApiError, previewBill, type BillPreview, type NewBill } from '@/lib/api'
import { formatCents, formatDollars } from '@/lib/money'
import { useOnline } from '@/lib/online'
import { paceNeeded } from '@/lib/words'
import { dueOn } from '../format'
import { headStartLine, shortRunway, timelineItems } from './preview'
import { SetAsideSheet } from './SetAsideSheet'

// Boards P3SetupSingle, P3SetupSplit, P3SetupSplitShort, P3SetAsideAfter.
export function PreviewStep({
  eyebrow,
  total,
  bill,
  repeatsText,
  accountName,
  thresholdCents,
  splitWords,
  showPace = false,
  onBack,
  onClose,
  onSave,
  saving,
  saved = false,
  saveError,
}: {
  eyebrow: string
  total: number
  /** Everything but the starting amount, which this step owns. */
  bill: NewBill
  repeatsText: string
  accountName: string
  thresholdCents: number
  /** Why it becomes slices, above the list of them. */
  splitWords: (slices: number, thresholdCents: number) => string
  /** Shows what it does to the pace needed for everything. */
  showPace?: boolean
  onBack: () => void
  /** Leave out in Setup, which can't be left. */
  onClose?: () => void
  onSave: (startingCents: number, preview: BillPreview) => void
  saving: boolean
  /** Just saved: the label morphs into a check. */
  saved?: boolean
  saveError: string | null
}) {
  const [starting, setStarting] = useState(0)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetKey, setSheetKey] = useState(0)
  const preview = useQuery({
    queryKey: ['bill-preview', bill, starting],
    queryFn: () => previewBill({ ...bill, starting_cents: starting }),
    placeholderData: keepPreviousData,
    // The pace depends on every other target, so always ask again.
    staleTime: 0,
  })
  const online = useOnline()
  const slowLoad = useDelayedFlag(preview.isPending)
  const p = preview.data
  const slices = p?.slices ?? []
  const threshold = formatCents(thresholdCents)
  const name = bill.name ?? ''

  return (
    <PagedForm
      step={total}
      total={total}
      eyebrow={eyebrow}
      title={name}
      onBack={onBack}
      onClose={onClose}
      locked={saving || saved}
      footer={
        <CtaFooter
          note={saveError ? <InlineMessage tone="attention" live="assertive" title="That didn’t save. Nothing changed.">{saveError}</InlineMessage> : undefined}
        >
          <Button
            fullWidth
            pending={saving}
            done={saved}
            pendingLabel={`Adding ${name}…`}
            blockedReason={!online ? 'Reconnect to add' : p ? undefined : 'Checking the numbers…'}
            onClick={() => p && onSave(starting, p)}
          >
            {saveError ? 'Try again' : `Add ${name}`}
          </Button>
        </CtaFooter>
      }
    >
      {online ? null : (
        <InlineMessage className="mb-8" tone="offline" layout="banner" title="You’re offline.">
          What you typed is still here. Reconnect to add it.
        </InlineMessage>
      )}
      {/* Pulled up so the facts sit with the name, not with the card below. */}
      <div className="-mt-3 flex flex-col gap-1">
        <p className="m-0 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-display text-title-sm font-semibold text-foreground">{formatCents(bill.amount_cents ?? 0, { cents: 'always' })}</span>
          <span className="text-body text-soft-foreground">{dueOn(bill.due_on ?? '', bill.repeats?.unit === 'year')}</span>
        </p>
        <MetaLine icon="wallet" items={[accountName, repeatsText]} />
      </div>

      {preview.isError && !p ? (
        <InlineMessage
          className="mt-6"
          tone="attention"
          title="We couldn’t work out the slices."
          action={{ label: 'Try again', icon: 'refresh', onClick: () => void preview.refetch(), pending: preview.isFetching }}
        >
          {preview.error instanceof ApiError ? preview.error.message : undefined}
        </InlineMessage>
      ) : null}

      {!p && slowLoad ? (
        <SkeletonGroup label="Working out the slices" className="mt-6">
          <Skeleton shape="block" className="h-48" />
        </SkeletonGroup>
      ) : null}

      {p ? (
        <Card className="mt-6">
          {shortRunway(p) ? (
            <p className="m-0 flex items-start gap-2 text-body text-attention">
              <Icon name="alert" size={18} strokeWidth={2.2} className="mt-0.5 shrink-0" />
              <span>
                {p.split
                  ? `Only ${slices.length} weeks to go, so the slices are bigger than usual: ${formatCents(slices[0]?.goal_cents ?? 0)} each.`
                  : 'Less than a week to go, so it stays one target.'}
              </span>
            </p>
          ) : null}
          {p.split && (slices[0]?.days_left ?? 0) < 0 ? (
            <p className="m-0 text-body text-pretty text-soft-foreground">Slice 1’s day already passed, so it’s due now and shows up first in Coming up.</p>
          ) : null}
          {p.split && !shortRunway(p) ? (
            <p className="m-0 text-body text-pretty text-soft-foreground">
              {splitWords(slices.length, thresholdCents)}
            </p>
          ) : null}
          {!p.split && !p.short_runway ? (
            <p className="m-0 text-body text-pretty text-soft-foreground">{threshold} or less stays one target. It shows up in Coming up the week it’s due.</p>
          ) : null}

          {p.split ? (
            <>
              <SliceTimeline
                label={`${name}, weekly slices`}
                items={timelineItems(slices, starting > 0, (s) => (
                  <ProgressBar
                    size="sm"
                    totalCents={s.goal_cents ?? 0}
                    segments={[{ kind: 'progress', cents: s.credited_cents ?? 0 }]}
                    label={`Slice ${s.slice_number}`}
                    valueText={`${formatCents(s.credited_cents ?? 0)} of ${formatCents(s.goal_cents ?? 0)}`}
                  />
                ))}
              />
              {slices.length > 1 && slices.at(-1)?.goal_cents !== slices[0]?.goal_cents ? (
                <span className="text-meta text-muted-foreground">Leftover cents ride on the last slice.</span>
              ) : null}
            </>
          ) : (
            <SingleTarget name={name} slice={slices[0]} />
          )}
        </Card>
      ) : null}

      {showPace && p ? <PaceChange change={p.pace_change} /> : null}

      <ActionRow
        className="mt-4"
        title="Already set some aside?"
        meta={
          starting > 0 && p?.split
            ? headStartLine(slices)
            : p?.split
              ? 'Optional. Counts toward the first slices.'
              : 'Optional. Counts toward this target.'
        }
        value={formatCents(starting)}
        valueIsEmpty={starting === 0}
        disabled={saving || saved}
        onClick={() => {
          setSheetKey((k) => k + 1)
          setSheetOpen(true)
        }}
      />

      <SetAsideSheet
        key={sheetKey}
        open={sheetOpen}
        bill={bill}
        initialCents={starting}
        onClose={() => setSheetOpen(false)}
        onSet={(cents) => {
          setStarting(cents)
          setSheetOpen(false)
        }}
      />
    </PagedForm>
  )
}

type Slice = NonNullable<BillPreview['slices']>[number]

/** "Pace needed through January: $139 → $165/day". Nothing when it doesn't change. */
function PaceChange({ change }: { change: BillPreview['pace_change'] }) {
  if (!change?.through || change.dollars.before_per_day === change.dollars.after_per_day) return null
  return (
    <Card className="mt-4 flex-row items-center justify-between gap-3">
      <span className="text-body font-medium text-balance">{paceNeeded(change.through)}</span>
      <span className="font-display text-title-sm font-semibold whitespace-nowrap">
        {formatDollars(change.dollars.before_per_day)} <span className="text-muted-foreground">→</span>{' '}
        <span className="text-needed">{formatDollars(change.dollars.after_per_day)}</span>
        <span className="font-sans text-meta font-normal text-muted-foreground">/day</span>
      </span>
    </Card>
  )
}

function SingleTarget({ name, slice }: { name: string; slice: Slice | undefined }) {
  const goal = slice?.goal_cents ?? 0
  const credited = slice?.credited_cents ?? 0
  const remaining = slice?.remaining_cents ?? goal
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2 text-body">
        <span className="font-semibold">{name}</span>
        <span className="text-soft-foreground">
          {formatCents(credited)} <span className="text-muted-foreground">/ {formatCents(goal)}</span>
        </span>
      </div>
      <ProgressBar
        totalCents={goal}
        segments={[{ kind: 'progress', cents: credited }]}
        label={name}
        valueText={`${formatCents(credited)} of ${formatCents(goal)}`}
      />
      <span className="text-meta font-semibold text-soft-foreground">{formatCents(remaining)} to go</span>
    </div>
  )
}
