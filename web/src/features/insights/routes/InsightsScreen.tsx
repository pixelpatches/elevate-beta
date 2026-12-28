import { useNavigate, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { ActionRow, Dropdown, IconButton, InlineMessage, Screen, Toast, useDelayedFlag } from '@/ds'
import type { DepositPeriod } from '@/lib/api'
import { useGoBack } from '@/lib/nav'
import { useOfflineMessage, useOnline } from '@/lib/online'
import { DepositsSection } from '../components/DepositsSection'
import { ForecastSection } from '../components/ForecastSection'
import { InsightsSkeleton } from '../components/InsightsSkeleton'
import { PaceSection } from '../components/PaceSection'
import { AUTOMATIC, copy, coverRow, monthMenu } from '../copy'
import { useInsights, usePickMonth } from '../hooks/useInsights'

const timeFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })

/**
 * Insights, from Home's pace card: one month to look through, the pace it
 * takes, whether the money will be there in time, and what came in.
 */
export function InsightsScreen() {
  const navigate = useNavigate()
  const goBack = useGoBack()
  const search = useSearch({ from: '/insights' })
  const online = useOnline()
  const show = search.show ?? '4w'
  const { query, without, toggleAccount } = useInsights({ show, source: search.source })
  const [failedToast, setFailedToast] = useState<string | null>(null)
  const [offlineToast, setOfflineToast] = useOfflineMessage()
  const pick = usePickMonth(() => setFailedToast(copy.monthFailed))
  const showBones = useDelayedFlag(query.isPending)
  const data = query.data
  const busy = query.isPlaceholderData

  const whenOnline = (what: string, then: () => void) => {
    if (online) then()
    else setOfflineToast(copy.offlineToast(what))
  }
  // Filters replace the address, so Back leaves Insights.
  const filter = (next: { show?: DepositPeriod; source?: string }) =>
    whenOnline('change this', () => void navigate({ to: '/insights', search: next, replace: true, resetScroll: false }))

  const months = data ? monthMenu(data) : undefined
  const cover = data ? coverRow(data) : undefined

  return (
    <Screen topLeft={<IconButton icon="back" label={copy.back} onClick={goBack} />}>
      <div className="mx-auto flex w-full max-w-120 flex-1 flex-col gap-5 pt-5 pb-24">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
          <h1 className="m-0 font-display text-page font-semibold tracking-tight">{copy.title}</h1>
          {months ? (
            <Dropdown
              name={copy.through}
              display={months.display}
              options={months.options}
              selected={[months.selected]}
              foot={months.foot}
              pending={pick.isPending}
              onSelect={(v) => {
                if (v !== months.selected) whenOnline('change the month', () => pick.mutate(v === AUTOMATIC ? null : v))
              }}
            />
          ) : null}
        </div>
        {data ? (
          <>
            {!online ? (
              <InlineMessage tone="offline" layout="banner" title={copy.offline.title}>
                {copy.offline.body(timeFmt.format(query.dataUpdatedAt))}
              </InlineMessage>
            ) : null}
            <PaceSection data={data} />
            {cover ? <ActionRow {...cover} onClick={() => whenOnline('move money', () => void navigate({ to: '/cover' }))} /> : null}
            <ForecastSection
              data={data}
              without={without}
              busy={busy}
              onToggleAccount={(id) => whenOnline('change this', () => toggleAccount(id))}
              onAddFunds={() => whenOnline('add funds', () => void navigate({ to: '/add-funds' }))}
            />
            {data.has_deposits ? (
              <DepositsSection
                data={data}
                show={show}
                busy={busy}
                onShow={(v) => filter({ show: v, source: search.source })}
                onSource={(v) => filter({ show: search.show, source: v })}
              />
            ) : null}
          </>
        ) : query.isError ? (
          <InlineMessage title={copy.loadFailed} action={{ label: copy.retry, icon: 'refresh', onClick: () => void query.refetch(), pending: query.isFetching }}>
            {copy.loadFailedBody}
          </InlineMessage>
        ) : !online ? (
          <InlineMessage tone="offline" title={copy.offline.title}>
            {copy.offlineEmpty}
          </InlineMessage>
        ) : showBones ? (
          <InsightsSkeleton />
        ) : null}
      </div>
      {offlineToast || failedToast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-safe pb-safe">
          <div className="pointer-events-auto mx-auto mb-4 max-w-120">
            {offlineToast ? (
              <Toast key={offlineToast} icon="offline" message={offlineToast} onTimeout={() => setOfflineToast(null)} />
            ) : (
              <Toast key={failedToast} message={failedToast} onTimeout={() => setFailedToast(null)} />
            )}
          </div>
        </div>
      ) : null}
    </Screen>
  )
}
