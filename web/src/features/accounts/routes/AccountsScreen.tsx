import { useQuery } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { ActionRow, Button, DashedButton, IconButton, InlineMessage, PageHeading, Screen, Skeleton, SkeletonGroup, Toast, useDelayedFlag } from '@/ds'
import { accountsQuery, type Account } from '@/lib/api'
import { useGoBack } from '@/lib/nav'
import { useOfflineMessage, useOnline } from '@/lib/online'
import { clearEntryToast } from '@/lib/toast'
import { AddAccountSheet } from '../components/AddAccountSheet'
import { EditBalances } from '../components/EditBalances'
import { copy, exact, reminder } from '../copy'

/**
 * Opened from Menu: every account and what it holds. Each one opens its own
 * page. Edit balances (?edit) and Add account are here too.
 */
export function AccountsScreen() {
  const navigate = useNavigate()
  const goBack = useGoBack()
  const online = useOnline()
  const accounts = useQuery(accountsQuery)
  const showBones = useDelayedFlag(accounts.isPending)
  const { edit } = useSearch({ from: '/accounts' })
  const [adding, setAdding] = useState(false)
  // A fresh sheet each time it opens.
  const [round, setRound] = useState(0)
  const [offlineToast, setOfflineToast] = useOfflineMessage()
  const list = accounts.data
  const whenOnline = (what: string, then: () => void) => () => {
    clearEntryToast()
    if (online) then()
    else setOfflineToast(copy.offlineToast(what))
  }

  if (edit && list && list.length > 0) return <EditBalances accounts={list} onClose={goBack} />

  return (
    <Screen topLeft={<IconButton icon="back" label={copy.back} onClick={goBack} />}>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-2">
        <PageHeading title={copy.list.title} />
        {list && list.length > 0 ? (
          <Button variant="secondary" size="sm" icon="pencil" onClick={whenOnline('edit balances', () => void navigate({ to: '/accounts', search: { edit: true } }))}>
            {copy.list.edit}
          </Button>
        ) : null}
      </div>
      <div className="mt-8 pb-24">
        {list ? (
          <>
            {!online ? (
              <InlineMessage className="mb-4" tone="offline" layout="banner" title={copy.offline.title}>
                {copy.list.offline}
              </InlineMessage>
            ) : null}
            {list.length === 0 ? <p className="m-0 mb-4 text-body text-muted-foreground">{copy.list.empty}</p> : null}
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {list.map((a) => (
                <li key={a.id}>
                  <ActionRow
                    {...gapWords(a)}
                    title={a.name ?? ''}
                    value={exact(a.balance_cents ?? 0)}
                    onClick={() => void navigate({ to: '/accounts/$id', params: { id: a.id ?? '' } })}
                  />
                </li>
              ))}
              <li>
                <DashedButton
                  onClick={whenOnline('add an account', () => {
                    setRound(round + 1)
                    setAdding(true)
                  })}
                >
                  {copy.list.add}
                </DashedButton>
              </li>
            </ul>
          </>
        ) : accounts.isError ? (
          <InlineMessage title={copy.list.loadFailed} action={{ label: copy.retry, icon: 'refresh', onClick: () => void accounts.refetch(), pending: accounts.isFetching }}>
            {copy.loadFailedBody}
          </InlineMessage>
        ) : !online ? (
          <InlineMessage tone="offline" title={copy.offline.title}>
            {copy.list.offlineEmpty}
          </InlineMessage>
        ) : showBones ? (
          <SkeletonGroup label={copy.list.loading} className="flex flex-col gap-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} shape="block" className="h-12 w-full" />
            ))}
          </SkeletonGroup>
        ) : null}
      </div>
      {round > 0 ? <AddAccountSheet key={round} taken={(list ?? []).map((a) => a.name ?? '')} open={adding} onClose={() => setAdding(false)} /> : null}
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

/** "Targets count on $40.00 more", the same as on the account's own page. */
function gapWords(a: Account) {
  const r = reminder(a.gap)
  return r ? { icon: r.icon, meta: r.title } : {}
}
