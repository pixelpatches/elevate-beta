import { Button, Card, EmptyState, IconButton, PageHeading, Screen, SummaryBox, Tag, type SummaryBoxProps } from '@/ds'
import type { Allocation, DemoProposal } from '@/lib/api'
import { formatCents } from '@/lib/money'
import { copy } from '../copy'
import type { Turn } from '../hooks/useAssistant'

type Rows = SummaryBoxProps['rows']
type Props = { turns: Turn[]; undoable: number | undefined; onUndo: (id: number) => void; onBack: () => void }

/** The record: what was asked, the rule that applied, and what the person decided. Newest first. */
export function Activity({ turns, undoable, onUndo, onBack }: Props) {
  const answered = turns.filter((t) => t.looked ?? t.proposal).toReversed()
  return (
    <Screen topLeft={<IconButton icon="back" label={copy.record.back} onClick={onBack} />}>
      <div className="mx-auto flex w-full max-w-120 flex-1 flex-col pb-10">
        <PageHeading className="mt-8" title={copy.record.title} description={copy.record.description} />
        {answered.length ? (
          <ul className="m-0 mt-6 flex list-none flex-col gap-3 p-0">
            {answered.map((t) => (
              <li key={t.id}>
                <Card>
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="m-0 text-body font-semibold">{t.ask.title}</h2>
                    <Tag className="shrink-0">{outcome(t)}</Tag>
                  </div>
                  <SummaryBox tone="sunken" rows={facts(t)} />
                  {t.id === undoable ? (
                    <Button size="sm" variant="secondary" className="self-start" onClick={() => onUndo(t.id)}>
                      {copy.done.undo}
                    </Button>
                  ) : null}
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState size="inline" title={copy.record.empty.title}>
            {copy.record.empty.body}
          </EmptyState>
        )}
        <h2 className="m-0 mt-8 mb-3 font-display text-title-sm font-semibold">{copy.record.can}</h2>
        <SummaryBox rows={copy.record.powers} />
      </div>
    </Screen>
  )
}

function outcome(t: Turn): string {
  if (t.looked) return copy.look.tag
  if (t.proposal?.outcome === 'stopped') return copy.stop.title
  if (!t.decision) return copy.record.waiting
  if (t.decision.kind === 'declined') return copy.declined.tag
  return t.decision.undone ? copy.done.undone : copy.record.approved
}

function facts(t: Turn): Rows {
  const rows: Rows = [{ label: copy.record.asked, value: `“${t.ask.text}”` }]
  const p = t.proposal
  if (!p) return [...rows, { label: copy.record.result, value: copy.record.noApproval }]
  if (p.stop) {
    return [...rows, { label: copy.record.rule, value: copy.record.rules[p.rule] }, { label: copy.record.result, value: copy.stop.tag }]
  }
  rows.push({ label: copy.record.suggested, value: copy.record.targets(p.allocations.length) }, { label: copy.record.rule, value: copy.record.rules[p.rule] })
  return t.decision?.kind === 'approved' ? [...rows, ...differences(p, t.decision.allocations)] : rows
}

/** Where the approved split differs from the suggested one, in words. */
function differences(p: DemoProposal, final: Allocation[]): Rows {
  const name = (id: string) => p.targets.find((t) => t.target_id === id)?.name ?? ''
  const suggested = new Map(p.allocations.map((a) => [a.target_id, a.amount_cents]))
  const kept = new Set(final.map((a) => a.target_id))
  const row = (label: string, lines: string[]): Rows =>
    lines.length ? [{ label, value: lines.map((l) => <span key={l} className="block">{l}</span>) }] : []
  return [
    ...row(copy.record.changed, final.flatMap((a) => {
      const was = suggested.get(a.target_id)
      return was !== undefined && was !== a.amount_cents ? [`${name(a.target_id)}, ${formatCents(was)} → ${formatCents(a.amount_cents)}`] : []
    })),
    ...row(copy.record.added, final.filter((a) => !suggested.has(a.target_id)).map((a) => `${name(a.target_id)}, ${formatCents(a.amount_cents)}`)),
    ...row(copy.record.removed, p.allocations.filter((a) => !kept.has(a.target_id)).map((a) => `${name(a.target_id)}, ${formatCents(a.amount_cents)}`)),
  ]
}
