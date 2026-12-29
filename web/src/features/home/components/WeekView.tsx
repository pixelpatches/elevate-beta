import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { ActionRow, Button, Celebration, haptic, EmptyState, Gauge, PaceCard, RunwayCard, ShelfList } from '@/ds'
import { householdQuery, markFirstWinSeen, type Home, type HomeCard } from '@/lib/api'
import { addDays } from '@/lib/dates'
import { formatCents, formatDollars } from '@/lib/money'
import { coverWords } from '@/lib/words'
import { firstWinBody, fundedLaterLabel, gaugeLabel, headStartLine, headline, homeMode, isFresh, paceWords, shortTitle, statusWords } from '../copy'
import { useCelebrated } from '../hooks/useCelebrated'
import { ComingUp } from './ComingUp'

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

export type WeekViewProps = {
  data: Home
  /** The offline banner, when there's no connection. */
  offline: ReactNode
  /** Opens a target's details. */
  onOpen: (targetId: string) => void
  onAddFunds: () => void
  onAddTarget: () => void
  /** Opens Insights, from the pace card. */
  onInsights: () => void
  /** Opens "Put it on January". */
  onCover: () => void
}

/**
 * Home's Week view, its layout picked by the API's answer: a normal week, a
 * quiet week (runway), or no targets at all. Wins celebrate here only.
 * Headline D111, the line under the gauge D112.
 */
export function WeekView({ data, offline, onOpen, onAddFunds, onAddTarget, onInsights, onCover }: WeekViewProps) {
  const qc = useQueryClient()
  const household = useQuery(householdQuery)
  const { seen, remember, forget } = useCelebrated()
  // Set once the takeover is closed: that card then celebrates in place.
  const [firstWinId, setFirstWinId] = useState<string | null>(null)

  const comingUp = data.coming_up ?? []
  // A win is a target funded with logged money; one covered by Setup's
  // starting amount alone just shows as funded (the API's `logged`).
  const funded = comingUp.filter((c) => c.status === 'funded' && c.logged && c.target_id && !seen.has(c.target_id))
  // All funded: the week's cards fold into slim funded rows (board P3HomeAllFunded).
  const newWins = new Set(data.all_funded ? [] : funded.map((c) => c.target_id ?? ''))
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
  const openKey = [...comingUp, ...(data.shelf ?? [])].filter((c) => c.status !== 'funded').map((c) => c.target_id).join(',')
  useEffect(() => {
    if (openKey) forget(openKey.split(','))
  }, [openKey, forget])

  const seenFirstWin = useMutation({
    mutationFn: markFirstWinSeen,
    onSettled: () => qc.invalidateQueries({ queryKey: householdQuery.queryKey }),
  })

  const mode = homeMode(data)
  const fresh = isFresh(data)
  const w = data.week
  const status = statusWords(data)
  const pace = paceWords(data)
  const shelf = data.shelf ?? []
  const fundedLater = data.funded_later ?? []
  // Quiet week: the next three weeks go on the runway, the rest under "Later".
  const runwayEnd = addDays(w?.ends_on ?? data.today ?? '', 21)
  const runway = mode === 'quiet' ? shelf.filter((c) => (c.due_on ?? '') <= runwayEnd) : []
  const runwayItems = runway.length > 0 ? runway : shelf.slice(0, 1)
  const later = mode === 'quiet' ? shelf.filter((c) => !runwayItems.includes(c)) : shelf
  // One at a time, oldest first; the next one shows once this is answered.
  const question = data.paid_questions?.[0]
  const flaggedOnly = comingUp.filter((c) => c.priority === 'flagged')

  return (
    <>
      <div className="flex flex-col gap-5">
        <h1 className="m-0 font-display text-page font-semibold tracking-tight">{headline(data, firstWinId !== null)}</h1>
        {offline}

        {mode === 'empty' ? (
          <EmptyState
            title="No targets right now"
            className="mt-8"
            action={
              <Button icon="plus" fullWidth onClick={onAddTarget}>
                Add a target
              </Button>
            }
          >
            Add a bill or a goal. Anything over {formatCents(household.data?.split_threshold_cents ?? 40000)} is split into weekly slices.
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
              <p className="m-0 text-center text-meta text-balance text-muted-foreground">
                <span className="text-body font-semibold text-foreground">{status.toGo}</span> {status.rest}
              </p>
            ) : (
              <p className="m-0 text-center text-body text-balance text-soft-foreground">{status.rest}</p>
            )}
          </section>
        ) : null}

        {mode === 'quiet' && (runwayItems.length > 0 || (fundedLater.length === 0 && !question)) ? (
          <RunwayCard
            title="Nothing due this week"
            description="Here’s what’s coming. A head start now means a calmer week later."
            items={runwayItems.map((c) => ({ ...shelfItem(c), daysLeft: c.days_left ?? 0 }))}
          />
        ) : null}

        {mode !== 'empty' ? (
          <PaceCard
            className="mt-1"
            onOpen={onInsights}
            openLabel="Open Insights"
            actual={formatDollars(data.pace?.dollars?.actual_per_day ?? 0)}
            actualLabel={pace.actual}
            actualWords={pace.actualWords}
            needed={formatDollars(data.pace?.dollars?.needed_per_day ?? 0)}
            neededLabel={pace.needed}
            neededWords={pace.neededWords}
            note={
              pace.monthNote ? (
                <>
                  {pace.monthNote.through}: <span className="font-semibold text-needed">{pace.monthNote.pace}</span>/day
                </>
              ) : (
                pace.fundedNote
              )
            }
          />
        ) : null}

        {data.cover ? <ActionRow {...coverWords(data.cover)} onClick={onCover} /> : null}

        {mode === 'week' && fresh ? (
          <ActionRow title="Got paid? Start here." meta="Say how much, then pick where it goes." onClick={onAddFunds} />
        ) : null}

        {mode === 'week' || flaggedOnly.length > 0 || question ? (
          <ComingUp cards={mode === 'week' ? comingUp : flaggedOnly} question={question} fresh={fresh} firstWinId={firstWinId} newWins={newWins} onOpen={onOpen}>
            {data.all_funded && (data.next_week ?? []).length > 0 ? (
              <ActionRow title="Want a head start?" meta={headStartLine(data.next_week ?? [])} onClick={onAddFunds} />
            ) : null}
          </ComingUp>
        ) : null}

        {later.length > 0 || fundedLater.length > 0 ? (
          <ShelfList
            className="mt-3"
            title={mode === 'quiet' ? 'Later' : 'On the shelf'}
            onOpen={onOpen}
            items={later.map(shelfItem)}
            funded={{ label: fundedLaterLabel(fundedLater.length), items: fundedLater.map(fundedItem) }}
          />
        ) : null}
      </div>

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
    </>
  )
}
