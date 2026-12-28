import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { ActionRow, IconButton, InlineMessage, PageHeading, Screen, Skeleton, SkeletonGroup, useDelayedFlag } from '@/ds'
import { accountsQuery } from '@/lib/api'
import { useGoBack } from '@/lib/nav'
import { useOnline } from '@/lib/online'
import { copy, exact } from '../copy'

/** Opened from Menu: every account and what it holds. Each one opens its own page. */
export function AccountsScreen() {
  const navigate = useNavigate()
  const goBack = useGoBack()
  const online = useOnline()
  const accounts = useQuery(accountsQuery)
  const showBones = useDelayedFlag(accounts.isPending)

  return (
    <Screen topLeft={<IconButton icon="back" label={copy.back} onClick={goBack} />}>
      <PageHeading className="mt-8" title={copy.list.title} />
      <div className="mt-8">
        {accounts.data ? (
          <>
            {!online ? (
              <InlineMessage className="mb-4" tone="offline" layout="banner" title={copy.offline.title}>
                {copy.list.offline}
              </InlineMessage>
            ) : null}
            {accounts.data.length === 0 ? <p className="m-0 text-body text-muted-foreground">{copy.list.empty}</p> : null}
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {accounts.data.map((a) => (
                <li key={a.id}>
                  <ActionRow
                    title={a.name ?? ''}
                    value={exact(a.balance_cents ?? 0)}
                    onClick={() => void navigate({ to: '/accounts/$id', params: { id: a.id ?? '' } })}
                  />
                </li>
              ))}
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
    </Screen>
  )
}
