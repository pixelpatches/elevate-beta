import { BlockBar, FundedRow, ProgressBar, TargetCard } from '@/ds'
import type { HomeCard } from '@/lib/api'
import { formatDollars } from '@/lib/money'
import { cardFootnote, cardTitle } from '../copy'

export type ComingUpProps = {
  cards: HomeCard[]
  /** Nothing logged yet: cards with money show where it came from. */
  fresh: boolean
  /** The household's very first win, celebrating in its card with a badge. */
  firstWinId: string | null
  /** Funded targets this phone hasn't celebrated yet. */
  newWins: ReadonlySet<string>
  /** Opens a target's details. */
  onOpen: (targetId: string) => void
  children?: React.ReactNode
}

/** Home's "Coming up": this week's targets, late ones and flagged ones. */
export function ComingUp({ cards, fresh, firstWinId, newWins, onOpen, children }: ComingUpProps) {
  return (
    <section aria-labelledby="coming-up" className="flex flex-col gap-4">
      <h2 id="coming-up" className="m-0 font-display text-title-sm font-semibold">
        Coming up
      </h2>
      {cards.map((c) => {
        const id = c.target_id ?? ''
        const d = c.dollars
        const saved = formatDollars(d?.saved ?? 0)
        const goal = formatDollars(d?.goal ?? 0)
        const bar = (funded: boolean) => (
          <BlockBar
            blocks={c.blocks ?? 1}
            goalCents={c.goal_cents ?? 0}
            creditedCents={c.credited_cents ?? 0}
            label={cardTitle(c)}
            valueText={`${saved} of ${goal} saved`}
            funded={funded}
          />
        )
        if (c.status === 'funded') {
          if (id === firstWinId || newWins.has(id)) {
            return (
              <TargetCard
                key={id}
                tone="win"
                onOpen={() => onOpen(id)}
                badge={id === firstWinId ? 'Your first funded target' : undefined}
                title={cardTitle(c)}
                saved={goal}
                goal={goal}
                bar={bar(true)}
                footnote={id === firstWinId ? 'Funded. One down, plenty of runway.' : undefined}
              />
            )
          }
          return <FundedRow key={id} title={cardTitle(c)} detail={`${goal} funded`} onOpen={() => onOpen(id)} />
        }
        return (
          <TargetCard key={id} title={cardTitle(c)} saved={saved} goal={goal} daysLeft={c.days_left ?? 0} bar={bar(false)} onOpen={() => onOpen(id)} footnote={cardFootnote(c)}>
            {fresh && (c.credited_cents ?? 0) > 0 ? <span className="text-caption font-semibold text-soft-foreground">Started with {saved} you already had</span> : null}
            {c.bill ? (
              <div className="flex flex-col gap-2 border-t border-border pt-3">
                <div className="flex justify-between text-caption">
                  <span className="text-muted-foreground">Whole bill</span>
                  <span className="text-soft-foreground">
                    {formatDollars(c.bill.dollars?.credited ?? 0)} <span className="text-muted-foreground">/ {formatDollars(c.bill.dollars?.total ?? 0)}</span>
                  </span>
                </div>
                <ProgressBar
                  size="xs"
                  totalCents={c.bill.total_cents ?? 0}
                  segments={[{ kind: 'progress', cents: c.bill.credited_cents ?? 0 }]}
                  label={`${c.name ?? ''}, whole bill`}
                  valueText={`${formatDollars(c.bill.dollars?.credited ?? 0)} of ${formatDollars(c.bill.dollars?.total ?? 0)}`}
                />
              </div>
            ) : null}
          </TargetCard>
        )
      })}
      {children}
    </section>
  )
}
