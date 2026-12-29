import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import {
  ActionRow,
  Button,
  Card,
  CtaFooter,
  cx,
  EmptyState,
  FundedMark,
  haptic,
  IconButton,
  InlineMessage,
  MarkBar,
  PaceCard,
  Screen,
  Toast,
  useDelayedFlag,
} from '@/ds'
import { ApiError, type HistoryEntry, type TargetDetails } from '@/lib/api'
import { formatDollars } from '@/lib/money'
import { useGoBack } from '@/lib/nav'
import { useOfflineMessage, useOnline } from '@/lib/online'
import { useMarkPaid } from '@/lib/paid'
import { openMoneySheet } from '@/lib/sheets'
import { DetailsSkeleton } from '../components/DetailsSkeleton'
import { History } from '../components/History'
import { Slices } from '../components/Slices'
import { copy, doneLine, dueWords, exact, fundedLabel, markWords, paidShort, scheduleLine } from '../copy'
import { useTarget } from '../hooks/useTarget'

/**
 * Target details (accepted Phase 5 boards P5TargetDetails, P5TargetSplit,
 * P5TargetFunded): exact amounts, today's mark, pace, slices and history.
 * ?view=bill shows a whole split bill; without it, one target or slice.
 */
export function TargetDetailsScreen() {
  const { id } = useParams({ from: '/targets/$id' })
  const view = useSearch({ from: '/targets/$id' }).view ?? 'target'
  // Each target and view starts fresh: history folded, no sheet open.
  return <Details key={`${id}-${view}`} id={id} view={view} />
}

function Details({ id, view }: { id: string; view: 'target' | 'bill' }) {
  const navigate = useNavigate()
  const goBack = useGoBack()
  const online = useOnline()
  const target = useTarget(id, view)
  const showBones = useDelayedFlag(target.isPending)
  const paying = useMarkPaid()
  const [offlineToast, setOfflineToast] = useOfflineMessage()
  const t = target.data
  const missing = target.error instanceof ApiError && target.error.status === 404

  const whenOnline = (what: string, then: () => void) => () => (online ? then() : setOfflineToast(copy.offlineToast(what)))
  const openTarget = (targetId: string, bill = false) => void navigate({ to: '/targets/$id', params: { id: targetId }, search: bill ? { view: 'bill' } : {} })

  // A slice whose day passed can't change anymore, so the pencil opens the whole target.
  const editsSlice = view === 'target' && (t?.plan.slices?.length ?? 0) > 1 && (t?.slice.days_left ?? 0) >= 0
  const edit = whenOnline('edit', () => void navigate({ to: editsSlice ? '/targets/$id/edit-slice' : '/targets/$id/edit', params: { id } }))

  const deduct = (
    <Button variant="secondary" fullWidth className={cx(!online && 'opacity-60')} onClick={whenOnline('deduct', () => void navigate({ to: '/deduct', search: { target: view === 'bill' ? undefined : id, bill: t?.bill_id } }))}>
      {copy.deduct}
    </Button>
  )

  const markPaid = whenOnline('mark it paid', () => {
    if (t && !paying.marking) paying.mark({ targetId: t.id, name: t.name, accountName: t.account_name, adjustedOn: t.adjusted_on }, () => haptic('success'))
  })
  const openRow = (e: HistoryEntry) => {
    if (e.kind !== 'paid') openMoneySheet({ kind: 'entry', entry: { ...e, kind: e.kind, entryId: e.entry_id } })
    else if (t) openMoneySheet({ kind: 'account-row', accountId: t.account_id, rowId: e.entry_id })
  }

  return (
    <Screen
      stickyFooter
      topLeft={<IconButton icon="back" label={copy.back} onClick={goBack} />}
      topRight={t?.bill_id && !missing && !t.paid ? <IconButton icon="pencil" label={editsSlice ? copy.editSlice : copy.editTarget} className={cx(!online && 'opacity-60')} onClick={edit} /> : undefined}
      footer={
        t && !missing && !t.paid ? (
          <div className="mx-auto w-full max-w-120">
            {t.add_target_id ? (
              <CtaFooter className="pt-2" secondary={deduct}>
                <Button
                  icon="plus"
                  fullWidth
                  className={cx(!online && 'opacity-60')}
                  onClick={whenOnline('add funds', () => void navigate({ to: '/add-funds', search: { target: t.add_target_id } }))}
                >
                  {copy.addFunds}
                </Button>
              </CtaFooter>
            ) : t.can_mark_paid ? (
              <CtaFooter className="pt-2" secondary={deduct}>
                <Button icon="check" fullWidth className={cx(!online && 'opacity-60')} pending={paying.marking} pendingLabel={copy.markingPaid} onClick={markPaid}>
                  {copy.markPaid}
                </Button>
              </CtaFooter>
            ) : (
              <CtaFooter className="pt-2">{deduct}</CtaFooter>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="mx-auto w-full max-w-120 flex-1 pt-5 pb-4">
        {missing ? (
          <EmptyState className="mt-8" title={copy.notFound.title} action={<Button onClick={() => void navigate({ to: '/' })}>{copy.notFound.action}</Button>}>
            {copy.notFound.body}
          </EmptyState>
        ) : t ? (
          <>
            {!online ? (
              <InlineMessage className="mb-4" tone="offline" layout="banner" title={copy.offline.title}>
                {copy.offline.body}
              </InlineMessage>
            ) : null}
            <Overview
              t={t}
              onOpenBill={() => openTarget(id, true)}
              onOpenAccount={() => void navigate({ to: '/accounts/$id', params: { id: t.account_id } })}
            />
            {/* Funded: Mark paid is the page's main button instead. */}
            {t.can_mark_paid && t.add_target_id ? (
              <ActionRow className={cx('mt-3', !online && 'opacity-60')} title={paying.marking ? copy.markingPaid : copy.markPaid} meta={copy.paidLeaves(t.account_name)} aria-busy={paying.marking} onClick={markPaid} />
            ) : null}
            {paying.error ? (
              <InlineMessage className="mt-3" title={copy.markPaidFailed} live="assertive">
                {paying.error}
              </InlineMessage>
            ) : null}
            {view === 'bill' && (t.plan.slices?.length ?? 0) > 1 ? <Slices details={t} onOpen={(sliceId) => openTarget(sliceId)} /> : null}
            <History details={t} onOpen={openRow} />
          </>
        ) : target.isError ? (
          <InlineMessage
            title={copy.loadFailed}
            action={{ label: copy.retry, icon: 'refresh', onClick: () => void target.refetch(), pending: target.isFetching }}
          >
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
      {offlineToast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-safe pb-safe">
          <div className="pointer-events-auto mx-auto mb-20 max-w-120">
            <Toast key={offlineToast} icon="offline" message={offlineToast} onTimeout={() => setOfflineToast(null)} />
          </div>
        </div>
      ) : null}
    </Screen>
  )
}

/** The top of the page: who, when, how much, the bar and the paces. */
function Overview({ t, onOpenBill, onOpenAccount }: { t: TargetDetails; onOpenBill: () => void; onOpenAccount: () => void }) {
  const p = t.progress
  const funded = p.status === 'funded'
  const paid = t.paid
  const mark = paid ? null : markWords(p)
  const when = dueWords(t)
  const saved = `${exact(p.credited_cents)} of ${exact(p.goal_cents)}`
  const schedule = scheduleLine(t)
  const isSlice = t.view === 'target' && (t.plan.slices?.length ?? 0) > 1
  return (
    <>
      <h1 className="m-0 font-display text-page font-semibold tracking-tight">{t.name}</h1>
      <p className="m-0 mt-2 text-body text-soft-foreground">
        {when.lead}
        {when.days ? <span className={cx(p.status === 'late' && !paid ? 'font-semibold text-attention' : !funded && !paid && 'font-semibold text-foreground')}>{when.days}</span> : null}
        {when.date}
      </p>
      {/* The button's 44px touch area reaches into the space around the line. */}
      <div className="-mt-2 -ml-2 flex flex-wrap items-center text-meta text-muted-foreground">
        <Button variant="text" icon="wallet" className="text-left" aria-label={copy.openAccount(t.account_name)} onClick={onOpenAccount}>
          {t.account_name}
        </Button>
        {schedule ? <span className="pl-2">{schedule}</span> : null}
      </div>

      <p className="m-0 mt-5 flex flex-wrap items-baseline gap-x-2">
        <span className={cx('font-display text-display font-bold tracking-tight', funded && 'text-funded-soft')}>{exact(p.credited_cents)}</span>
        <span className="font-display text-title-sm font-medium text-soft-foreground">of {exact(p.goal_cents)}</span>
      </p>
      <MarkBar
        className="mt-3"
        goalCents={p.goal_cents}
        savedCents={p.credited_cents}
        markCents={mark ? p.ideal_today_cents : undefined}
        funded={funded}
        label={t.name}
        valueText={funded ? `${saved} saved, funded` : `${saved} saved${mark ? `, ${mark.strong}${mark.rest}` : ''}`}
      />
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 text-meta">
        {funded ? (
          <FundedMark size="md" label={fundedLabel(t)} />
        ) : paid ? (
          <span className="text-body font-semibold text-foreground">{paidShort(paid.short_cents)}</span>
        ) : (
          <span className="text-body font-semibold text-foreground">{exact(p.remaining_cents)} to go</span>
        )}
        {mark ? (
          <span className="text-muted-foreground">
            {mark.strong}
            {mark.rest}
          </span>
        ) : null}
      </div>

      {funded ? (
        t.days_to_spare !== undefined ? (
          <Card tone="funded" className="mt-6 text-body font-semibold">
            {doneLine(t.days_to_spare)}
          </Card>
        ) : null
      ) : paid ? null : p.status === 'rolled_over' ? (
        <Card className="mt-6 text-body text-soft-foreground">{copy.rolledOver}</Card>
      ) : (
        <PaceCard
          className="mt-6"
          actual={formatDollars(p.pace.dollars?.actual_per_day ?? 0)}
          needed={formatDollars(p.pace.dollars?.needed_per_day ?? 0)}
          actualLabel={t.view === 'bill' ? copy.pace.bill : copy.pace.target}
          neededLabel={copy.pace.needed}
        />
      )}
      {isSlice ? (
        <ActionRow
          className="mt-3"
          title={copy.wholeBill}
          meta={`${exact(t.plan.funded_cents ?? 0)} of ${exact(t.plan.total_cents ?? 0)}`}
          onClick={onOpenBill}
        />
      ) : null}
    </>
  )
}
