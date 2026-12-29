import { useNavigate, useParams } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Button, Card, CtaFooter, haptic, Icon, IconButton, InlineMessage, MoneyInput, PageHeading, Screen, useDelayedFlag } from '@/ds'
import { ApiError, undoEdit, type TargetDetails } from '@/lib/api'
import { weekdayMonthDay } from '@/lib/dates'
import { centsToInput, parseCents } from '@/lib/money'
import { useGoBack } from '@/lib/nav'
import { useOnline } from '@/lib/online'
import { showEntryToast } from '@/lib/toast'
import { DetailsSkeleton } from '../components/DetailsSkeleton'
import { SliceLines } from '../components/PlanChanges'
import { copy } from '../copy'
import { editCopy, headsUp, savedToast, sliceLine, spreadWords } from '../editCopy'
import { useEditSlice, useSlicePreview } from '../hooks/useEdit'
import { useTarget } from '../hooks/useTarget'

/**
 * Change one slice's amount (boards P5EditSlice, P5EditLastSlice). The bill's
 * total and dates stay: the later slices make up the difference.
 */
export function EditSliceScreen() {
  const { id } = useParams({ from: '/targets/$id/edit-slice' })
  const goBack = useGoBack()
  const online = useOnline()
  const target = useTarget(id, 'target')
  const showBones = useDelayedFlag(target.isPending)
  const t = target.data
  const missing = target.error instanceof ApiError && target.error.status === 404
  if (t && !missing) return <Edit key={id} t={t} />
  return (
    <Screen topRight={<IconButton icon="close" label={editCopy.close} onClick={goBack} />}>
      <div className="mx-auto w-full max-w-120 flex-1 pt-5">
        {missing ? (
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
          <DetailsSkeleton />
        ) : null}
      </div>
    </Screen>
  )
}

function Edit({ t }: { t: TargetDetails }) {
  const navigate = useNavigate()
  const goBack = useGoBack()
  const online = useOnline()
  // What it was when the page opened: saving changes it under us.
  const [{ slice, plan }] = useState(t)
  const slices = plan.slices ?? []
  const n = slice.slice_number ?? 1
  const goal = slice.goal_cents ?? 0
  const last = n === slices.at(-1)?.slice_number
  const [text, setText] = useState(() => centsToInput(goal))
  const [done, setDone] = useState(false)
  const save = useEditSlice(t.id)
  const cents = parseCents(text)
  const locked = save.isPending || done
  const preview = useSlicePreview(t.id, cents, !locked)
  const p = cents !== null && preview.fresh ? preview.data : undefined
  const s = p?.slice
  const smaller = (cents ?? 0) < goal

  const error =
    s?.block === 'last_shrinks' ? editCopy.one.last(s.difference_cents) : s?.block === 'below_saved' && s.min_cents > 1 ? editCopy.one.belowSaved(s.min_cents) : s?.block === 'too_big' ? editCopy.one.tooBig(s.max_cents) : undefined
  const blocked = !cents
    ? editCopy.sheet.amount
    : cents === goal
      ? editCopy.none
      : s?.block === 'last_shrinks'
        ? editCopy.one.lastBlocked
        : s?.block === 'below_saved'
          ? editCopy.one.min(s.min_cents)
          : s?.block === 'too_big'
            ? editCopy.one.max(s.max_cents)
            : s?.block === 'passed'
              ? editCopy.one.passed
              : !online
                ? editCopy.offline
                : p
                  ? undefined
                  : editCopy.checking

  function submit(e: FormEvent) {
    e.preventDefault()
    if (blocked || locked || cents === null) return
    save.mutate(cents, {
      onSuccess: ({ edit_id: editId }) => {
        haptic('success')
        setDone(true)
        setTimeout(() => {
          showEntryToast({ id: editId, undo: () => undoEdit(editId), ...savedToast(`${t.name}, slice ${n}`) })
          goBack()
        }, 400)
      },
    })
  }

  return (
    <form onSubmit={submit} noValidate className="contents">
      <Screen
        topRight={<IconButton icon="close" label={editCopy.close} unavailable={locked} onClick={goBack} />}
        footer={
          <div className="mx-auto w-full max-w-120">
            <CtaFooter
              hint={editCopy.one.dates}
              note={
                save.isError ? (
                  <InlineMessage title={editCopy.plan.failed} live="assertive">
                    {save.error.message}
                  </InlineMessage>
                ) : undefined
              }
            >
              <Button type="submit" fullWidth pending={save.isPending} pendingLabel={editCopy.plan.saving} done={done} blockedReason={blocked}>
                {editCopy.one.save(n)}
              </Button>
            </CtaFooter>
          </div>
        }
      >
        <div className="mx-auto w-full max-w-120 flex-1 pt-5 pb-4">
          {online ? null : (
            <InlineMessage className="mb-4" tone="offline" layout="banner" title={editCopy.offlineBanner.title}>
              {editCopy.offlineBanner.body}
            </InlineMessage>
          )}
          <PageHeading eyebrow={`${editCopy.slice} · ${t.name} · due ${weekdayMonthDay(plan.final_due_on ?? '')}`} title={`Slice ${n} of ${slices.length}`} description={sliceLine(slice, last)} />
          <MoneyInput className="mt-8" size="sm" label={editCopy.one.field} value={text} onValueChange={setText} placeholder="0.00" enterKeyHint="done" readOnly={locked} error={error} />
          {preview.isError ? (
            <InlineMessage className="mt-4" title={editCopy.previewFailed} action={{ label: editCopy.retry, icon: 'refresh', onClick: () => void preview.refetch(), pending: preview.isFetching }}>
              {preview.error.message}
            </InlineMessage>
          ) : null}
          {s?.block === 'last_shrinks' || (s?.block === 'too_big' && last) ? (
            <Button variant="text" className="mt-4" onClick={() => void navigate({ to: '/targets/$id/edit', params: { id: t.id }, replace: true })}>
              {editCopy.one.instead}
            </Button>
          ) : null}
          {p && s && !s.block ? (
            <>
              <output className="mt-4 flex items-start gap-2 text-meta text-attention">
                <Icon name="alert" size={18} strokeWidth={2.2} className="shrink-0" />
                <span>{headsUp(n, smaller, s.others, p.after.total_cents)}</span>
              </output>
              <Card className="mt-4">
                <h2 className="m-0 text-body font-semibold">{editCopy.one.lands}</h2>
                <SliceLines before={p.before.slices} after={p.after.slices} paired />
                <p className="m-0 text-meta text-muted-foreground">{spreadWords(s.difference_cents, smaller, s.others)}</p>
              </Card>
            </>
          ) : null}
        </div>
      </Screen>
    </form>
  )
}
