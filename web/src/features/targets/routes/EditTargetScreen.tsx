import { useQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from '@tanstack/react-router'
import { useState } from 'react'
import { ActionRow, Button, Card, CtaFooter, haptic, IconButton, InlineMessage, PageHeading, Screen, Skeleton, SkeletonGroup, useDelayedFlag } from '@/ds'
import { accountsQuery, ApiError, householdQuery, undoEdit, type TargetChange } from '@/lib/api'
import { todayIn } from '@/lib/dates'
import { useFlowSteps } from '@/lib/nav'
import { useOnline } from '@/lib/online'
import { showEntryToast } from '@/lib/toast'
import { EditFieldSheet } from '../components/EditFieldSheet'
import { BeforeAfter, CurrentSlice, Lines, NewSlices, PaceChange } from '../components/PlanChanges'
import { Was } from '../components/Was'
import { copy, exact } from '../copy'
import { dueValue, editCopy, fieldNames, repeatsValue, savedToast, sliceSize, type Field } from '../editCopy'
import { useEditPreview, useEditTarget } from '../hooks/useEdit'
import { useTarget } from '../hooks/useTarget'

const FIELDS: Field[] = ['name', 'amount', 'due', 'repeats', 'account']

/**
 * Edit a target with every slice (boards P5EditTarget, P5EditTargetChanged,
 * P5EditPreview): one row per field, each opens a sheet. Nothing saves until
 * the new plan was reviewed, and then there's Undo.
 */
export function EditTargetScreen() {
  const { id } = useParams({ from: '/targets/$id/edit' })
  return <Edit key={id} id={id} />
}

function Edit({ id }: { id: string }) {
  const navigate = useNavigate()
  const target = useTarget(id, 'bill')
  const t = target.data
  const accounts = useQuery(accountsQuery).data ?? []
  const household = useQuery(householdQuery).data
  const online = useOnline()
  const showBones = useDelayedFlag(target.isPending)
  // Only what was changed, so the rest keeps following the other phone.
  const [changes, setChanges] = useState<Partial<TargetChange>>({})
  const [sheet, setSheet] = useState<{ field: Field; key: number } | null>(null)
  const [done, setDone] = useState(false)
  // Kept while saving, so the page doesn't go blank once the new numbers are in.
  const [before, setBefore] = useState<TargetChange | null>(null)
  const save = useEditTarget(id)

  const saved: TargetChange = before ?? { account_id: t?.account_id ?? '', name: t?.name ?? '', amount_cents: t?.plan.total_cents ?? 0, due_on: t?.plan.final_due_on ?? '', repeats: t?.repeats }
  const draft: TargetChange = { ...saved, ...changes }
  const accountName = (accountId: string) => accounts.find((a) => a.id === accountId)?.name ?? (accountId === t?.account_id ? t.account_name : '')
  const words = (c: TargetChange): Record<Field, string> => ({
    name: c.name,
    amount: exact(c.amount_cents),
    due: dueValue(c),
    repeats: repeatsValue(c.repeats),
    account: accountName(c.account_id),
  })
  const [was, now] = [words(saved), words(draft)]
  const isChanged: Record<Field, boolean> = {
    name: draft.name !== saved.name,
    amount: draft.amount_cents !== saved.amount_cents,
    due: draft.due_on !== saved.due_on,
    repeats: was.repeats !== now.repeats,
    account: draft.account_id !== saved.account_id,
  }
  const changed = FIELDS.filter((f) => isChanged[f])
  const any = changed.length > 0
  const locked = save.isPending || done
  const { step, next, back, close, closeTo } = useFlowSteps({ first: 1, last: 2, reachable: any || locked ? 2 : 1, locked })
  const preview = useEditPreview(id, draft, Boolean(t) && any && online && !locked)
  const p = any || locked ? preview.data : undefined

  const paid = Boolean(t?.paid) && !done
  const missing = target.error instanceof ApiError && target.error.status === 404
  if (!t || paid || missing) {
    return (
      <Screen topRight={<IconButton icon="close" label={editCopy.close} onClick={close} />}>
        <div className="mx-auto w-full max-w-120 flex-1 pt-5">
          {paid ? (
            <InlineMessage title={editCopy.paid.title}>{editCopy.paid.body}</InlineMessage>
          ) : missing ? (
            <InlineMessage title={copy.notFound.title}>{copy.notFound.body}</InlineMessage>
          ) : target.isError ? (
            <InlineMessage title={editCopy.loadFailed} action={{ label: editCopy.retry, icon: 'refresh', onClick: () => void target.refetch(), pending: target.isFetching }}>
              {copy.loadFailedBody}
            </InlineMessage>
          ) : !online ? (
            <InlineMessage tone="offline" title={copy.offline.title}>
              {copy.offlineEmpty}
            </InlineMessage>
          ) : showBones ? (
            <EditSkeleton />
          ) : null}
        </div>
      </Screen>
    )
  }

  const slices = p?.after.slices ?? t.plan.slices ?? []
  const rowMeta = (f: Field) => (isChanged[f] ? <Was>{editCopy.was(was[f])}</Was> : f === 'account' && slices.length > 1 ? editCopy.slicesLiveHere(slices.length) : undefined)
  const offline = online ? null : (
    <InlineMessage className="mb-4" tone="offline" layout="banner" title={editCopy.offlineBanner.title}>
      {editCopy.offlineBanner.body}
    </InlineMessage>
  )

  if (step === 1) {
    return (
      <Screen
        stickyFooter
        topRight={<IconButton icon="close" label={editCopy.close} onClick={close} />}
        footer={
          <div className="mx-auto w-full max-w-120">
            <CtaFooter className="pt-2" hint={any ? editCopy.beforeSaving : undefined}>
              <Button fullWidth blockedReason={any ? undefined : editCopy.none} onClick={next}>
                {editCopy.review}
              </Button>
            </CtaFooter>
          </div>
        }
      >
        <div className="mx-auto w-full max-w-120 flex-1 pt-5 pb-4">
          {offline}
          <PageHeading eyebrow={editCopy.target} title={t.name} />
          <ul className="m-0 mt-6 flex list-none flex-col gap-2 p-0">
            {FIELDS.map((f) => (
              <li key={f}>
                <ActionRow title={fieldNames[f]} value={now[f]} meta={rowMeta(f)} onClick={() => setSheet((s) => ({ field: f, key: (s?.key ?? 0) + 1 }))} />
              </li>
            ))}
          </ul>
          {slices.length > 1 ? (
            <Card className="mt-2">
              <div className="flex flex-col gap-1">
                <span className="text-meta text-muted-foreground">{editCopy.weekly.label}</span>
                <span className="text-body font-semibold">{sliceSize(slices)}</span>
                <span className="text-meta text-pretty text-muted-foreground">{editCopy.weekly.why(household?.split_threshold_cents ?? 40000)}</span>
              </div>
            </Card>
          ) : null}
        </div>
        {sheet ? (
          <EditFieldSheet
            key={sheet.key}
            field={sheet.field}
            id={id}
            saved={saved}
            draft={draft}
            slices={slices.length}
            accounts={accounts}
            today={todayIn(household?.time_zone)}
            online={online}
            onClose={() => setSheet(null)}
            onDone={(c) => {
              setChanges((all) => ({ ...all, ...c }))
              setSheet(null)
            }}
          />
        ) : null}
      </Screen>
    )
  }

  const submit = () => {
    setBefore(saved)
    save.mutate(draft, {
      onError: () => setBefore(null),
      onSuccess: ({ edit_id: editId, target_id: targetId }) => {
        haptic('success')
        setDone(true)
        // Let the label morph into a check (~300ms), then back + toast.
        setTimeout(() => {
          showEntryToast({ id: editId, undo: () => undoEdit(editId), ...savedToast(draft.name) })
          // The slice this was opened from may be gone, so show the bill by one that isn't.
          closeTo(() => void navigate({ to: '/targets/$id', params: { id: targetId }, search: { view: 'bill' }, replace: true }))
        }, 400)
      },
    })
  }

  return (
    <Screen
      stickyFooter
      topLeft={<IconButton icon="back" label={editCopy.back} unavailable={locked} onClick={back} />}
      topRight={<IconButton icon="close" label={editCopy.close} unavailable={locked} onClick={close} />}
      footer={
        <div className="mx-auto w-full max-w-120">
          <CtaFooter
            className="pt-2"
            hint={editCopy.plan.undo}
            note={
              save.isError ? (
                <InlineMessage title={editCopy.plan.failed} live="assertive">
                  {save.error.message}
                </InlineMessage>
              ) : undefined
            }
            secondary={
              <Button variant="secondary" fullWidth onClick={() => !locked && back()}>
                {editCopy.back}
              </Button>
            }
          >
            <Button
              fullWidth
              pending={save.isPending}
              pendingLabel={editCopy.plan.saving}
              done={done}
              blockedReason={!online ? editCopy.offline : preview.fresh ? undefined : editCopy.checking}
              onClick={submit}
            >
              {save.isError ? editCopy.retry : editCopy.plan.save}
            </Button>
          </CtaFooter>
        </div>
      }
    >
      <div className="mx-auto w-full max-w-120 flex-1 pt-5 pb-4">
        {offline}
        <PageHeading eyebrow={editCopy.plan.eyebrow(t.name)} title={editCopy.plan.title} />
        <div className="mt-6 flex flex-col gap-3">
          <Card>
            <h2 className="m-0 text-body font-semibold">{draft.name}</h2>
            <Lines rows={changed.map((f) => ({ label: fieldNames[f], value: <BeforeAfter before={was[f]} after={now[f]} /> }))} />
            {isChanged.repeats ? <p className="m-0 text-meta text-muted-foreground">{editCopy.plan.nextTime}</p> : null}
          </Card>
          {preview.isError ? (
            <InlineMessage title={editCopy.previewFailed} action={{ label: editCopy.retry, icon: 'refresh', onClick: () => void preview.refetch(), pending: preview.isFetching }}>
              {preview.error.message}
            </InlineMessage>
          ) : null}
          {p && (isChanged.amount || isChanged.due) ? <NewPlan name={draft.name} preview={p} /> : null}
        </div>
      </div>
    </Screen>
  )
}

function NewPlan({ name, preview }: { name: string; preview: NonNullable<ReturnType<typeof useEditPreview>['data']> }) {
  return (
    <>
      <NewSlicesCard preview={preview} />
      <CurrentSlice name={name} preview={preview} />
      <PaceChange change={preview.pace_change} />
    </>
  )
}

function NewSlicesCard({ preview }: { preview: NonNullable<ReturnType<typeof useEditPreview>['data']> }) {
  if (preview.before.slices.length === 1 && preview.after.slices.length === 1 && !preview.after.surplus_cents) return null
  return (
    <Card>
      <NewSlices preview={preview} />
    </Card>
  )
}

function EditSkeleton() {
  return (
    <SkeletonGroup label="Loading this target" className="flex flex-col gap-2">
      <Skeleton className="mb-4 h-8 w-44" />
      {FIELDS.map((f) => (
        <Skeleton key={f} shape="block" className="h-14 w-full" />
      ))}
    </SkeletonGroup>
  )
}

