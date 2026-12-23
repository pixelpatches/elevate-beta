import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import {
  ActionRow,
  Button,
  Card,
  CtaFooter,
  cx,
  EmptyState,
  FundedMark,
  Icon,
  IconButton,
  InlineMessage,
  MarkBar,
  PaceCard,
  Screen,
  Toast,
  useDelayedFlag,
} from '@/ds'
import { ApiError, type HistoryEntry, type TargetDetails } from '@/lib/api'
import { monthDay } from '@/lib/dates'
import { formatDollars } from '@/lib/money'
import { useGoBack } from '@/lib/nav'
import { useOnline } from '@/lib/online'
import { DetailsSkeleton } from '../components/DetailsSkeleton'
import { EntrySheet } from '../components/EntrySheet'
import { History } from '../components/History'
import { Slices } from '../components/Slices'
import { copy, doneLine, dueWords, exact, markWords, scheduleLine } from '../copy'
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
  const [entry, setEntry] = useState<HistoryEntry | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [offlineToast, setOfflineToast] = useState<string | null>(null)
  const t = target.data
  const missing = target.error instanceof ApiError && target.error.status === 404

  const whenOnline = (what: string, then: () => void) => () => (online ? then() : setOfflineToast(copy.offlineToast(what)))
  const openTarget = (targetId: string, bill = false) => void navigate({ to: '/targets/$id', params: { id: targetId }, search: bill ? { view: 'bill' } : {} })

  const deduct = (
    <Button variant="secondary" fullWidth className={cx(!online && 'opacity-60')} onClick={whenOnline('Deducting', () => void navigate({ to: '/deduct' }))}>
      {copy.deduct}
    </Button>
  )

  return (
    <Screen
      stickyFooter
      topLeft={<IconButton icon="back" label={copy.back} onClick={goBack} />}
      footer={
        t && !missing ? (
          <div className="mx-auto w-full max-w-120">
            {t.add_target_id ? (
              <CtaFooter className="pt-2" secondary={deduct}>
                <Button
                  icon="plus"
                  fullWidth
                  className={cx(!online && 'opacity-60')}
                  onClick={whenOnline('Adding funds', () => void navigate({ to: '/add-funds', search: { target: t.add_target_id } }))}
                >
                  {copy.addFunds}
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
            <Overview t={t} onOpenBill={() => openTarget(id, true)} />
            {view === 'bill' && (t.plan.slices?.length ?? 0) > 1 ? <Slices details={t} onOpen={(sliceId) => openTarget(sliceId)} /> : null}
            <History
              details={t}
              onOpen={(e) => {
                setEntry(e)
                setSheetOpen(true)
              }}
            />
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
      {entry ? <EntrySheet key={entry.entry_id} entry={entry} open={sheetOpen} onClose={() => setSheetOpen(false)} /> : null}
      {offlineToast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-safe pb-safe">
          <div className="pointer-events-auto mx-auto mb-20 max-w-120">
            <Toast key={offlineToast} message={offlineToast} onTimeout={() => setOfflineToast(null)} />
          </div>
        </div>
      ) : null}
    </Screen>
  )
}

/** The top of the page: who, when, how much, the bar and the paces. */
function Overview({ t, onOpenBill }: { t: TargetDetails; onOpenBill: () => void }) {
  const p = t.progress
  const funded = p.status === 'funded'
  const mark = markWords(p)
  const when = dueWords(p)
  const saved = `${exact(p.credited_cents)} of ${exact(p.goal_cents)}`
  const isSlice = t.view === 'target' && (t.plan.slices?.length ?? 0) > 1
  return (
    <>
      <h1 className="m-0 font-display text-page font-semibold tracking-tight">{t.name}</h1>
      <p className="m-0 mt-2 text-body text-soft-foreground">
        {when.due}
        {when.days ? (
          <>
            {' · '}
            <span className={cx(p.status === 'late' ? 'font-semibold text-attention' : !funded && 'font-semibold text-foreground')}>{when.days}</span>
          </>
        ) : null}
      </p>
      <p className="m-0 mt-1 flex items-center gap-2 text-meta text-muted-foreground">
        <Icon name="wallet" size={16} strokeWidth={2} />
        {t.account_name} · {scheduleLine(t)}
      </p>

      <p className="m-0 mt-8 flex flex-wrap items-baseline gap-x-2">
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
          <FundedMark size="md" label={t.funded_on ? `Funded ${monthDay(t.funded_on)}` : undefined} />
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
      ) : p.status === 'rolled_over' ? (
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
