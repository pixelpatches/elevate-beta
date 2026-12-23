import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ActionRow, BottomBar, Celebration, haptic, EmptyState, Gauge, InlineMessage, NoteCard, PaceCard, RunwayCard, ShelfList, Toast, useDelayedFlag } from '@/ds'
import { homeQuery, householdQuery, markFirstWinSeen, type HomeCard } from '@/lib/api'
import { addDays } from '@/lib/dates'
import { formatDollars } from '@/lib/money'
import { useOnline } from '@/lib/online'
import { readPref, writePref } from '@/lib/storage'
import { ComingUp } from '../components/ComingUp'
import { HomeFailed } from '../components/HomeFailed'
import { HomeSkeleton } from '../components/HomeSkeleton'
import { MenuSheet } from '../components/MenuSheet'
import { firstWinBody, fundedLaterLabel, gaugeLabel, headStartLine, headline, homeMode, isFresh, shortTitle, statusWords, weekLabel } from '../copy'
import { useCelebrated } from '../hooks/useCelebrated'

const TIP_KEY = 'home.tip.dismissed'
const timeFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })

const dueIn = (c: HomeCard) => `${c.days_left ?? 0} ${c.days_left === 1 ? 'day' : 'days'}`

const shelfItem = (c: HomeCard) => ({
  id: c.target_id ?? '',
  title: c.name ?? '',
  saved: formatDollars(c.dollars?.saved ?? 0),
  goal: formatDollars(c.dollars?.goal ?? 0),
  savedCents: c.credited_cents ?? 0,
  goalCents: c.goal_cents ?? 0,
  dueIn: dueIn(c),
})

const fundedItem = (c: HomeCard) => ({
  id: c.target_id ?? '',
  title: c.name ?? '',
  detail: `${formatDollars(c.dollars?.goal ?? 0)} funded`,
  goalCents: c.goal_cents ?? 0,
  dueIn: dueIn(c),
})

/**
 * Home: this week at a glance (signed-off Phase 3 boards). One screen, its
 * layout picked by the API's answer: a normal week, a quiet week (runway),
 * or no targets at all. Headline D111, the line under the gauge D112.
 */
export function HomeScreen() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const home = useQuery(homeQuery)
  const household = useQuery(householdQuery)
  const online = useOnline()
  const showBones = useDelayedFlag(home.isPending)
  const { seen, remember, forget } = useCelebrated()
  const [menuOpen, setMenuOpen] = useState(false)
  const [tipDismissed, setTipDismissed] = useState(() => readPref(TIP_KEY) === '1')
  const [offlineToast, setOfflineToast] = useState<string | null>(null)
  // Set once the takeover is closed: that card then celebrates in place.
  const [firstWinId, setFirstWinId] = useState<string | null>(null)

  const data = home.data
  const comingUp = data?.coming_up ?? []
  // A win is a target funded with logged money; one covered by Setup's
  // starting amount alone just shows as funded (the API's `logged`).
  const funded = comingUp.filter((c) => c.status === 'funded' && c.logged && c.target_id && !seen.has(c.target_id))
  // All funded: the week's cards fold into slim funded rows (board P3HomeAllFunded).
  const newWins = new Set(data?.all_funded ? [] : funded.map((c) => c.target_id ?? ''))
  // The very first funded target ever (D113: once per household).
  const takeover = household.data && !household.data.first_win_seen && firstWinId === null ? funded[0] : undefined
  const winsKey = funded.map((c) => c.target_id).join(',')
  const waiting = takeover !== undefined

  // Celebrated once on this phone; next time they fold into a slim row.
  useEffect(() => {
    if (!waiting && winsKey) {
      haptic('win')
      remember(winsKey.split(','))
    }
  }, [waiting, winsKey, remember])

  // Unfunded again (a mistaken entry was removed): its win goes too (D79), so
  // funding it for real gets its moment.
  const openKey = [...comingUp, ...(data?.shelf ?? [])].filter((c) => c.status !== 'funded').map((c) => c.target_id).join(',')
  useEffect(() => {
    if (openKey) forget(openKey.split(','))
  }, [openKey, forget])

  const seenFirstWin = useMutation({
    mutationFn: markFirstWinSeen,
    onSettled: () => qc.invalidateQueries({ queryKey: householdQuery.queryKey }),
  })

  const open = (id: string) => void navigate({ to: '/targets/$id', params: { id } })

  const go = (to: '/add-funds' | '/deduct', what: string) => {
    if (!online) {
      setOfflineToast(`${what} needs a connection. We’ll be ready when you’re back online.`)
      return
    }
    void navigate({ to })
  }

  let body: React.ReactNode = null
  if (!data) {
    body = home.isError ? <HomeFailed onRetry={() => void home.refetch()} retrying={home.isFetching} /> : showBones ? <HomeSkeleton /> : null
  } else {
    const mode = homeMode(data)
    const fresh = isFresh(data)
    const w = data.week
    const status = statusWords(data)
    const shelf = data.shelf ?? []
    const fundedLater = data.funded_later ?? []
    // Quiet week: the next three weeks go on the runway, the rest under "Later".
    const runwayEnd = addDays(w?.ends_on ?? data.today ?? '', 21)
    const runway = mode === 'quiet' ? shelf.filter((c) => (c.due_on ?? '') <= runwayEnd) : []
    const runwayItems = runway.length > 0 ? runway : shelf.slice(0, 1)
    const later = mode === 'quiet' ? shelf.filter((c) => !runwayItems.includes(c)) : shelf
    const flaggedOnly = comingUp.filter((c) => c.priority === 'flagged')

    body = (
      <div className="flex flex-col gap-5">
        <header className="flex flex-col gap-1">
          <p className="m-0 text-meta text-muted-foreground">{weekLabel(data)}</p>
          <h1 className="m-0 font-display text-page font-semibold tracking-tight">{headline(data, firstWinId !== null)}</h1>
        </header>
        {!online ? (
          <InlineMessage tone="offline" layout="banner" title="You’re offline.">
            Showing your week as of {timeFmt.format(home.dataUpdatedAt)}. Adding and deducting need a connection.
          </InlineMessage>
        ) : null}

        {mode === 'empty' ? (
          <EmptyState title="No targets right now" className="mt-8">
            Every bill is paid off or removed. Add the next one and Elevate will slice it up for you.
          </EmptyState>
        ) : null}

        {mode === 'week' ? (
          <section aria-label="This week’s progress" className="flex flex-col items-center gap-2">
            <Gauge
              madeCents={w?.made_cents ?? 0}
              neededCents={w?.needed_cents ?? 0}
              markCents={data.all_funded ? undefined : (w?.ideal_today_cents ?? 0)}
              funded={data.all_funded}
              value={formatDollars(data.all_funded ? (w?.dollars?.needed ?? 0) : (w?.dollars?.made ?? 0))}
              goal={data.all_funded ? undefined : `of ${formatDollars(w?.dollars?.needed ?? 0)}`}
              caption={data.all_funded ? 'all of this week, funded' : 'due this week'}
              label={gaugeLabel(data)}
            />
            {status.toGo ? (
              <p className="m-0 text-center text-meta text-muted-foreground">
                <span className="text-body font-semibold text-foreground">{status.toGo}</span> {status.rest}
              </p>
            ) : (
              <p className="m-0 text-center text-body text-soft-foreground">{status.rest}</p>
            )}
          </section>
        ) : null}

        {mode === 'quiet' && (runwayItems.length > 0 || fundedLater.length === 0) ? (
          <RunwayCard
            title="Nothing due this week"
            description="Here’s what’s coming. A head start now means a calmer week later."
            items={runwayItems.map((c) => ({ ...shelfItem(c), daysLeft: c.days_left ?? 0 }))}
          />
        ) : null}

        {mode !== 'empty' ? <PaceCard className="mt-1" actual={formatDollars(data.pace?.dollars?.actual_per_day ?? 0)} needed={formatDollars(data.pace?.dollars?.needed_per_day ?? 0)} /> : null}

        {mode === 'week' && fresh && !tipDismissed ? (
          <NoteCard
            variant="tip"
            icon="sparkle"
            title="Got paid? Start here."
            onDismiss={() => {
              writePref(TIP_KEY, '1')
              setTipDismissed(true)
            }}
          >
            Tap Add funds, say how much, and pick which bills it goes to. The blocks fill as you go.
          </NoteCard>
        ) : null}

        {mode === 'week' || flaggedOnly.length > 0 ? (
          <ComingUp cards={mode === 'week' ? comingUp : flaggedOnly} fresh={fresh} firstWinId={firstWinId} newWins={newWins} onOpen={open}>
            {data.all_funded && (data.next_week ?? []).length > 0 ? (
              <ActionRow title="Want a head start?" meta={headStartLine(data.next_week ?? [])} onClick={() => go('/add-funds', 'Adding funds')} />
            ) : null}
          </ComingUp>
        ) : null}

        {later.length > 0 || fundedLater.length > 0 ? (
          <ShelfList
            className="mt-3"
            title={mode === 'quiet' ? 'Later' : 'On the shelf'}
            onOpen={open}
            items={later.map(shelfItem)}
            funded={{ label: fundedLaterLabel(fundedLater.length), items: fundedLater.map(fundedItem) }}
          />
        ) : null}
      </div>
    )
  }

  return (
    <main className="min-h-dvh bg-background px-safe pt-safe pb-32 text-foreground">
      <div className="mx-auto max-w-120 pt-4">{body}</div>

      {offlineToast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-safe pb-safe">
          <div className="pointer-events-auto mx-auto mb-20 max-w-120">
            <Toast key={offlineToast} message={offlineToast} onTimeout={() => setOfflineToast(null)} />
          </div>
        </div>
      ) : null}

      <BottomBar
        dimmed={!online}
        onMenu={() => setMenuOpen(true)}
        onAdd={() => go('/add-funds', 'Adding funds')}
        onDeduct={() => go('/deduct', 'Deducting')}
      />
      <MenuSheet open={menuOpen} onClose={() => setMenuOpen(false)} />

      {takeover ? (
        <Celebration
          eyebrow="Your first funded target"
          title={`${shortTitle(takeover)} is handled.`}
          body={firstWinBody(takeover)}
          actionLabel="Back to Home"
          onAction={() => {
            const id = takeover.target_id ?? ''
            setFirstWinId(id)
            remember([id])
            seenFirstWin.mutate()
          }}
        />
      ) : null}
    </main>
  )
}
