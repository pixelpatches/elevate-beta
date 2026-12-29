import { useQuery } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { BottomBar, InlineMessage, Toast, useDelayedFlag, ViewToggle } from '@/ds'
import { homeQuery } from '@/lib/api'
import { useOfflineMessage, useOnline } from '@/lib/online'
import { HomeFailed } from '../components/HomeFailed'
import { HomeSkeleton } from '../components/HomeSkeleton'
import { HomeMenu } from '../components/HomeMenu'
import { MonthLead } from '../components/MonthLead'
import { MonthView } from '../components/MonthView'
import { WeekView } from '../components/WeekView'
import { weekLabel } from '../copy'
import { useMonth } from '../hooks/useMonth'

const timeFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })
const views = [
  { value: 'week' as const, label: 'Week' },
  { value: 'month' as const, label: 'Month' },
]

/**
 * Home: this week at a glance, or one calendar month (Phase 7 boards). The
 * shell stays put while the view under it changes: the Week / Month toggle,
 * the bottom bar and the menu. A plain / opens on Week; the Month view and
 * its month live in the URL.
 */
export function HomeScreen() {
  const navigate = useNavigate()
  const search = useSearch({ from: '/' })
  const view = search.view ?? 'week'
  const home = useQuery({ ...homeQuery, enabled: view === 'week' })
  const month = useMonth(search.month, view === 'month')
  const online = useOnline()
  const showBones = useDelayedFlag(view === 'week' && home.isPending)
  const [menuOpen, setMenuOpen] = useState(false)
  const [offlineToast, setOfflineToast] = useOfflineMessage()

  const open = (id: string, wholeBill = false) => void navigate({ to: '/targets/$id', params: { id }, search: wholeBill ? { view: 'bill' } : {} })
  // Switching replaces the address, so Back leaves Home instead of undoing taps.
  const showMonth = (m?: string) => void navigate({ to: '/', search: { view: 'month', ...(m ? { month: m } : {}) }, replace: true, resetScroll: false })

  const go = (to: '/add-funds' | '/deduct' | '/cover' | '/add-target', what: string) => {
    if (!online) {
      setOfflineToast(`You’re offline. Reconnect to ${what}.`)
      return
    }
    void navigate({ to })
  }

  const offline = (what: string, updatedAt: number) =>
    online ? null : (
      <InlineMessage tone="offline" layout="banner" title="You’re offline.">
        Showing {what} as of {timeFmt.format(updatedAt)}. Reconnect to add or deduct.
      </InlineMessage>
    )

  let lead: React.ReactNode = null
  let body: React.ReactNode = null
  if (view === 'month') {
    lead = <MonthLead month={month} onBack={() => showMonth()} />
    body = <MonthView month={month} offline={month.data ? offline('this month', month.updatedAt) : null} onOpen={open} onShow={showMonth} />
  } else if (home.data) {
    lead = <p className="m-0 text-meta text-muted-foreground">{weekLabel(home.data)}</p>
    body = <WeekView data={home.data} offline={offline('your week', home.dataUpdatedAt)} onOpen={open} onAddTarget={() => go('/add-target', 'add a target')} onAddFunds={() => go('/add-funds', 'add funds')} onInsights={() => void navigate({ to: '/insights' })} onCover={() => go('/cover', 'move money')} />
  } else if (home.isError) {
    body = <HomeFailed onRetry={() => void home.refetch()} retrying={home.isFetching} />
  } else if (showBones) {
    body = <HomeSkeleton />
  }

  return (
    <main className="min-h-dvh bg-background px-safe pt-safe pb-32 text-foreground">
      <div className="mx-auto flex max-w-120 flex-col gap-3 pt-3">
        <div className="flex min-h-12 flex-wrap items-center justify-between gap-2">
          {lead}
          <ViewToggle className="ml-auto" label="Home view" options={views} value={view} onValueChange={(v) => (v === 'month' ? showMonth() : void navigate({ to: '/', search: {}, replace: true, resetScroll: false }))} />
        </div>
        {body}
      </div>

      {offlineToast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-safe pb-safe">
          <div className="pointer-events-auto mx-auto mb-20 max-w-120">
            <Toast key={offlineToast} icon="offline" message={offlineToast} onTimeout={() => setOfflineToast(null)} />
          </div>
        </div>
      ) : null}

      <BottomBar
        dimmed={!online}
        onMenu={() => setMenuOpen(true)}
        onAdd={() => go('/add-funds', 'add funds')}
        onDeduct={() => go('/deduct', 'deduct')}
      />
      <HomeMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onAddTarget={() => {
          setMenuOpen(false)
          go('/add-target', 'add a target')
        }}
      />
    </main>
  )
}
