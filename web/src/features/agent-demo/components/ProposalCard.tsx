import { useState } from 'react'
import { AllocationStatus, BarLegend, Button, Card, FundedMark, InlineMessage, TargetRow } from '@/ds'
import type { Allocation, DemoProposal, EntryPreview, PreviewTarget } from '@/lib/api'
import { dueLabel } from '@/lib/dates'
import { formatCents, formatDollars, parseCents } from '@/lib/money'
import { useSettled, useSplit } from '@/lib/split'
import { targetName } from '@/lib/words'
import { copy } from '../copy'
import { useApprove, useDraft, type Checks, type Decision } from '../hooks/useProposal'
import { CardHead } from './Chat'

type Props = {
  proposal: DemoProposal
  checks: Checks
  onDecide: (d: Decision) => void
  /** Leaves the focus alone when the card first shows (in a chat the person may be typing). */
  quiet?: boolean
}

/** A move waiting for a yes: approve it, change it, or say no. */
export function ProposalCard({ proposal: p, checks, onDecide, quiet = false }: Props) {
  const [editing, setEditing] = useState(false)
  const [touched, setTouched] = useState(!quiet)
  const approve = useApprove(checks)

  const send = (allocations: Allocation[], changed: boolean) =>
    approve.mutate(allocations, {
      onSuccess: (preview) => onDecide({ kind: 'approved', at: new Date(), allocations, preview, changed, undone: false }),
    })
  const failed = approve.isError ? <InlineMessage title={copy.failed} live="assertive">{approve.error.message}</InlineMessage> : null
  const shared = { proposal: p, pending: approve.isPending, failed }

  if (editing) {
    return (
      <EditCard
        {...shared}
        checks={checks}
        onSend={send}
        onBack={() => {
          approve.reset()
          setEditing(false)
        }}
      />
    )
  }
  return (
    <Card>
      <CardHead title={copy.propose.title(p.kind, p.amount_cents)} tag={copy.propose.tag} quiet={!touched} />
      {p.preview ? <Changes preview={p.preview} /> : null}
      <p className="m-0 text-meta text-soft-foreground">
        <span className="font-semibold text-foreground">{copy.propose.why}</span> {copy.propose.rule[p.rule]}
      </p>
      {failed}
      <div className="flex flex-col gap-2">
        <Button
          fullWidth
          pending={approve.isPending}
          pendingLabel={copy.propose.approving(p.kind, p.amount_cents)}
          onClick={() => send(p.allocations, false)}
        >
          {copy.propose.approve(p.kind, p.amount_cents)}
        </Button>
        <Button
          fullWidth
          variant="secondary"
          onClick={() => {
            if (approve.isPending) return
            approve.reset()
            setTouched(true)
            setEditing(true)
          }}
        >
          {copy.propose.change}
        </Button>
        <Button fullWidth variant="text" onClick={() => approve.isPending || onDecide({ kind: 'declined', at: new Date() })}>
          {copy.propose.decline}
        </Button>
      </div>
    </Card>
  )
}

const amounts = (t: PreviewTarget) => (
  <>
    {formatDollars(t.before.dollars.saved)} → <span className="font-semibold text-foreground">{formatDollars(t.after.dollars.saved)}</span> / {formatDollars(t.after.dollars.goal)}
  </>
)

/** Each target the move touches, before and after. */
function Changes({ preview }: { preview: EntryPreview }) {
  const add = preview.kind === 'add'
  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {preview.targets.map((t) => {
          const by = Math.abs(t.change_cents)
          return (
            <li key={t.target_id}>
              <TargetRow
                tone="sunken"
                name={targetName(t)}
                change={formatCents(t.change_cents, { signed: true })}
                bar={{
                  totalCents: t.after.goal_cents,
                  segments: [
                    { kind: 'progress', cents: add ? t.before.credited_cents : t.after.credited_cents },
                    { kind: add ? 'adding' : 'removed', cents: by },
                  ],
                  valueText: `${formatDollars(t.before.dollars.saved)} saved, ${add ? 'adding' : 'taking'} ${formatCents(by)}, ${formatDollars(t.after.dollars.saved)} of ${formatDollars(t.after.dollars.goal)} after`,
                }}
                amounts={amounts(t)}
                status={
                  t.after.status === 'funded' ? (
                    <FundedMark />
                  ) : (
                    <span className="font-semibold text-soft-foreground">{copy.propose.toGo(t.after.dollars.remaining)}</span>
                  )
                }
              />
            </li>
          )
        })}
      </ul>
      <BarLegend
        items={
          add
            ? [{ kind: 'progress', label: copy.propose.legend.saved }, { kind: 'adding', label: copy.propose.legend.adding }]
            : [{ kind: 'progress', label: copy.propose.legend.left }, { kind: 'removed', label: copy.propose.legend.taking }]
        }
      />
    </>
  )
}

type EditProps = {
  proposal: DemoProposal
  checks: Checks
  pending: boolean
  failed: React.ReactNode
  onSend: (allocations: Allocation[], changed: boolean) => void
  onBack: () => void
}

const same = (a: Allocation[], b: Allocation[]) =>
  a.length === b.length && a.every((x) => b.some((y) => x.target_id === y.target_id && x.amount_cents === y.amount_cents))

/** The suggestion, open for changes. It starts filled in. */
function EditCard({ proposal: p, checks, pending, failed, onSend, onBack }: EditProps) {
  const add = p.kind === 'add'
  const split = useSplit(p.amount_cents, p.targets.map((t) => t.target_id), p.allocations)
  const draft = useDraft(checks, useSettled(split.allocations))
  const after = new Map(draft.data?.targets.map((t) => [t.target_id, t]))
  const blocked = split.leftCents > 0 ? copy.edit.left(split.leftCents) : split.leftCents < 0 ? copy.edit.over(-split.leftCents) : undefined

  return (
    <Card>
      <CardHead title={copy.edit.title} tag={copy.propose.tag} />
      <AllocationStatus verb={copy.edit.verb[p.kind]} placed={formatCents(split.placedCents)} total={formatCents(p.amount_cents)} done={split.done} />
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {p.targets.map((t) => {
          const line = split.line(t.target_id)
          const typed = line.selected ? (parseCents(line.value) ?? 0) : 0
          const a = typed > 0 ? after.get(t.target_id) : undefined
          const name = targetName(t)
          return (
            <li key={t.target_id}>
              <TargetRow
                name={name}
                pick={{
                  selected: line.selected,
                  onSelectedChange: (on) => split.setSelected(t.target_id, on),
                  value: line.value,
                  onValueChange: (v) => split.setValue(t.target_id, v, add ? undefined : t.deductible_cents),
                  negative: !add,
                  invalid: line.capped && split.leftCents > 0,
                }}
                bar={{
                  totalCents: t.goal_cents,
                  segments: add
                    ? [{ kind: 'progress', cents: t.credited_cents }, { kind: 'adding', cents: typed }]
                    : a
                      ? [{ kind: 'progress', cents: a.after.credited_cents }, { kind: 'removed', cents: Math.abs(a.change_cents) }]
                      : [{ kind: 'progress', cents: t.credited_cents }],
                  valueText: `${formatDollars(t.dollars.saved)} of ${formatDollars(t.dollars.goal)} saved${typed ? `, ${add ? 'adding' : 'taking'} ${formatCents(typed)}` : ''}`,
                }}
                amounts={
                  a ? (
                    amounts(a)
                  ) : (
                    <>
                      <span className="font-medium text-soft-foreground">{formatDollars(t.dollars.saved)}</span> / {formatDollars(t.dollars.goal)}
                    </>
                  )
                }
                status={(a ? a.after.status : t.status) === 'funded' ? <FundedMark /> : dueLabel(t.due_on, t.days_left, t.this_week)}
                note={line.capped && split.leftCents > 0 ? { tone: 'attention', text: copy.edit.holds(name, t.deductible_cents) } : undefined}
              />
            </li>
          )
        })}
      </ul>
      {failed}
      <div className="flex flex-col gap-2">
        <Button
          fullWidth
          pending={pending}
          pendingLabel={copy.propose.approving(p.kind, p.amount_cents)}
          blockedReason={blocked}
          onClick={() => onSend(split.allocations, !same(split.allocations, p.allocations))}
        >
          {copy.propose.approve(p.kind, p.amount_cents)}
        </Button>
        <Button fullWidth variant="text" onClick={() => pending || onBack()}>
          {copy.edit.back}
        </Button>
      </div>
    </Card>
  )
}
