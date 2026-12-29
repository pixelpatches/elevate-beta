import type { ReactNode } from 'react'
import { ActionRow, Button, Card, InlineMessage, SummaryBox } from '@/ds'
import type { DemoProposal } from '@/lib/api'
import { formatCents } from '@/lib/money'
import { copy } from '../copy'
import { time, weekLine } from '../format'
import type { Decision } from '../hooks/useProposal'
import { CardHead } from './Chat'

type Stop = NonNullable<DemoProposal['stop']>

/** A money rule said no. onElsewhere offers a way on, when there is one. */
export function StopCard({ stop: s, onElsewhere, quiet }: { stop: Stop; onElsewhere?: () => void; quiet?: boolean }) {
  return (
    <Card>
      <CardHead title={copy.stop.title} tag={copy.stop.tag} quiet={quiet} />
      <InlineMessage title={copy.stop.why(s.name, s.requested_cents)}>{copy.stop.rule}</InlineMessage>
      <SummaryBox
        tone="sunken"
        rows={[
          { label: copy.stop.asked, value: formatCents(s.requested_cents) },
          { label: copy.stop.saved(s.name), value: formatCents(s.available_cents) },
          { label: copy.stop.short, value: formatCents(s.short_cents), total: true },
        ]}
      />
      {onElsewhere ? <ActionRow title={copy.stop.choose} meta={copy.stop.chooseMeta} onClick={onElsewhere} /> : null}
    </Card>
  )
}

export function DeclinedCard({ proposal: p, quiet }: { proposal: DemoProposal; quiet?: boolean }) {
  return (
    <Card>
      <CardHead title={copy.declined.title(p.kind, p.amount_cents)} tag={copy.declined.tag} quiet={quiet} />
    </Card>
  )
}

type DoneProps = {
  proposal: DemoProposal
  decision: Extract<Decision, { kind: 'approved' }>
  quiet?: boolean
  /** Buttons under the summary, and an error if one of them failed. */
  children?: ReactNode
}

/** Approved, or approved and then undone. */
export function DoneCard({ proposal: p, decision: d, quiet, children }: DoneProps) {
  return (
    <Card key={d.undone ? 'undone' : 'saved'}>
      <CardHead title={copy.done.title(p.kind, p.amount_cents)} tag={d.undone ? copy.done.undone : copy.done.tag} quiet={quiet} />
      {d.undone ? null : (
        <>
          <SummaryBox
            tone="sunken"
            rows={[
              ...d.preview.targets.map((t) => ({ label: t.name, value: formatCents(t.change_cents, { signed: true }) })),
              { label: copy.look.week, value: weekLine(d.preview.week.after), total: true },
            ]}
          />
          <p className="m-0 text-meta text-muted-foreground">{copy.done.by(d.changed, time(d.at))}</p>
        </>
      )}
      {children}
    </Card>
  )
}

export const UndoButton = ({ onClick, pending }: { onClick: () => void; pending?: boolean }) => (
  <Button fullWidth variant="secondary" pending={pending} pendingLabel={copy.done.undoing} onClick={onClick}>
    {copy.done.undo}
  </Button>
)
