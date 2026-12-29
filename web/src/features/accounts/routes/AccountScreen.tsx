import { useNavigate, useParams } from '@tanstack/react-router'
import { useState } from 'react'
import {
  ActionRow,
  Button,
  cx,
  DashedButton,
  EmptyState,
  FundedMark,
  HistoryRow,
  IconButton,
  InlineMessage,
  Screen,
  SliceRow,
  Toast,
  useDelayedFlag,
} from '@/ds'
import { ApiError, type AccountDetails, type AccountRow } from '@/lib/api'
import { useGoBack } from '@/lib/nav'
import { useOfflineMessage, useOnline } from '@/lib/online'
import { openMoneySheet } from '@/lib/sheets'
import { clearEntryToast } from '@/lib/toast'
import { AccountSkeleton } from '../components/AccountSkeleton'
import { AdjustSheet } from '../components/AdjustSheet'
import { copy, dueWords, exact, reminder, rowWords, signed } from '../copy'
import { useAccount } from '../hooks/useAccount'

const FIRST = 5

/**
 * One account (board P5AcctDetails): what it holds, Adjust, the targets kept
 * in it, and everything that moved its money. Renaming and the other account
 * changes come with the rest of Phase 5.
 */
export function AccountScreen() {
  const { id } = useParams({ from: '/accounts/$id' })
  return <Account key={id} id={id} />
}

function Account({ id }: { id: string }) {
  const navigate = useNavigate()
  const goBack = useGoBack()
  const online = useOnline()
  const account = useAccount(id)
  const showBones = useDelayedFlag(account.isPending)
  const [adjusting, setAdjusting] = useState(false)
  // A fresh sheet each time it opens: nothing typed, no question showing.
  const [round, setRound] = useState(0)
  const [offlineToast, setOfflineToast] = useOfflineMessage()
  const a = account.data
  const missing = account.error instanceof ApiError && account.error.status === 404
  const whenOnline = (what: string, then: () => void) => () => (online ? then() : setOfflineToast(copy.offlineToast(what)))

  return (
    <Screen topLeft={<IconButton icon="back" label={copy.back} onClick={goBack} />}>
      <div className="mx-auto w-full max-w-120 flex-1 pt-5 pb-24">
        {missing ? (
          <EmptyState className="mt-8" title={copy.notFound.title} action={<Button onClick={() => void navigate({ to: '/' })}>{copy.notFound.action}</Button>}>
            {copy.notFound.body}
          </EmptyState>
        ) : a ? (
          <>
            {!online ? (
              <InlineMessage className="mb-4" tone="offline" layout="banner" title={copy.offline.title}>
                {copy.offline.body}
              </InlineMessage>
            ) : null}
            <Balance
              a={a}
              dimmed={!online}
              onAdjust={whenOnline('adjust', () => {
                // Its Undo is about what the account showed before this.
                clearEntryToast()
                setRound(round + 1)
                setAdjusting(true)
              })}
              onSettle={whenOnline(a.gap?.kind === 'short' ? 'deduct' : 'add funds', () => {
                clearEntryToast()
                void navigate({ to: a.gap?.kind === 'short' ? '/deduct' : '/add-funds', search: { adjust: a.id } })
              })}
            />
            <Targets
              a={a}
              dimmed={!online}
              onAdd={whenOnline('add a target', () => void navigate({ to: '/add-target', search: { account: a.id } }))}
              onOpen={(targetId, wholeBill) => void navigate({ to: '/targets/$id', params: { id: targetId }, search: wholeBill ? { view: 'bill' } : {} })}
            />
            <History a={a} />
          </>
        ) : account.isError ? (
          <InlineMessage title={copy.loadFailed} action={{ label: copy.retry, icon: 'refresh', onClick: () => void account.refetch(), pending: account.isFetching }}>
            {copy.loadFailedBody}
          </InlineMessage>
        ) : !online ? (
          <InlineMessage tone="offline" title={copy.offline.title}>
            {copy.offlineEmpty}
          </InlineMessage>
        ) : showBones ? (
          <AccountSkeleton />
        ) : null}
      </div>
      {a && round > 0 ? <AdjustSheet key={round} account={a} open={adjusting} onClose={() => setAdjusting(false)} /> : null}
      {offlineToast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-safe pb-safe">
          <div className="pointer-events-auto mx-auto mb-4 max-w-120">
            <Toast key={offlineToast} icon="offline" message={offlineToast} onTimeout={() => setOfflineToast(null)} />
          </div>
        </div>
      ) : null}
    </Screen>
  )
}

function Balance({ a, dimmed, onAdjust, onSettle }: { a: AccountDetails; dimmed: boolean; onAdjust: () => void; onSettle: () => void }) {
  const remind = reminder(a.gap)
  return (
    <>
      <h1 className="m-0 font-display text-page font-semibold tracking-tight break-words">{a.name}</h1>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <span className="font-display text-display font-bold tracking-tight">{exact(a.balance_cents)}</span>
        <Button variant="secondary" size="sm" icon="adjust" className={cx(dimmed && 'opacity-60')} onClick={onAdjust}>
          {copy.adjust}
        </Button>
      </div>
      <dl className="m-0 mt-4 flex flex-col gap-2 border-t border-border pt-4">
        <Fact label={copy.inTargets} value={exact(a.in_targets_cents)} />
        {a.adjusted_cents !== 0 ? <Fact label={copy.adjustedBy} value={signed(a.adjusted_cents)} /> : null}
      </dl>
      {remind ? <ActionRow className={cx('mt-4', dimmed && 'opacity-60')} {...remind} onClick={onSettle} /> : null}
    </>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-meta text-muted-foreground">{label}</dt>
      <dd className="m-0 text-body font-semibold">{value}</dd>
    </div>
  )
}

function Targets({ a, dimmed, onAdd, onOpen }: { a: AccountDetails; dimmed: boolean; onAdd: () => void; onOpen: (targetId: string, wholeBill: boolean) => void }) {
  return (
    <section aria-labelledby="account-targets" className="mt-8">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="account-targets" className="m-0 font-display text-title-sm font-semibold">
          {copy.targets.title}
        </h2>
        {a.targets.length > 0 ? <span className="text-meta text-muted-foreground">{copy.targets.count(a.targets.length)}</span> : null}
      </div>
      {a.targets.length === 0 ? <p className="m-0 mt-2 text-body text-muted-foreground">{copy.targets.empty}</p> : null}
      <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
        {a.targets.map((t) => (
          <li key={t.target_id}>
            <SliceRow
              affordance="side"
              title={t.name}
              aside={t.status === 'funded' ? <FundedMark /> : t.status === 'late' ? <span className="text-attention">{dueWords(t)}</span> : dueWords(t)}
              funded={t.status === 'funded'}
              savedCents={t.saved_cents}
              goalCents={t.goal_cents}
              amounts={`${exact(t.saved_cents)} / ${exact(t.goal_cents)}`}
              onClick={() => onOpen(t.target_id, t.whole_bill)}
            />
          </li>
        ))}
        <li>
          <DashedButton className={cx(dimmed && 'opacity-60')} onClick={onAdd}>
            {copy.targets.add}
          </DashedButton>
        </li>
      </ul>
    </section>
  )
}

/** Everything that moved its money, newest first. The first five, then "See all". */
function History({ a }: { a: AccountDetails }) {
  const navigate = useNavigate()
  const [all, setAll] = useState(false)
  const shown = all ? a.history : a.history.slice(0, FIRST)
  const open = (r: AccountRow) => {
    if (r.kind === 'paid' || r.kind === 'adjustment') openMoneySheet({ kind: 'account-row', accountId: a.id, rowId: r.id })
    else if (r.kind === 'rehome') {
      if (r.target_id) void navigate({ to: '/targets/$id', params: { id: r.target_id }, search: { view: 'bill' } })
    } else openMoneySheet({ kind: 'entry', entry: { entryId: r.id, kind: r.kind === 'move' ? 'add' : r.kind, starting: r.starting, source: r.source, note: r.note, on: r.on } })
  }
  return (
    <section aria-labelledby="account-history" className="mt-8">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="account-history" className="m-0 font-display text-title-sm font-semibold">
          {copy.history.title}
        </h2>
        {a.history.length > 0 ? <span className="text-meta text-muted-foreground">{copy.history.order}</span> : null}
      </div>
      {a.history.length === 0 ? <p className="m-0 mt-2 text-body text-muted-foreground">{copy.history.empty}</p> : null}
      <ul className="-mx-2 mt-2 mb-0 flex list-none flex-col gap-0.5 p-0">
        {shown.map((r) => (
          <li key={`${r.id}-${r.kind}`}>
            <HistoryRow {...rowWords(r)} onClick={() => open(r)} />
          </li>
        ))}
      </ul>
      {!all && a.history.length > FIRST ? (
        <Button variant="text" onClick={() => setAll(true)}>
          {copy.history.all(a.history.length)}
        </Button>
      ) : null}
    </section>
  )
}
