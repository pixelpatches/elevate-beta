import { ActionRow, Button, Card, FundedMark, InlineMessage, Skeleton, SkeletonGroup, SummaryBox, useDelayedFlag } from '@/ds'
import type { DemoLooked, DemoMove, DemoProposal } from '@/lib/api'
import { formatCents } from '@/lib/money'
import { copy } from '../copy'
import type { Decision, Turn } from '../hooks/useAssistant'
import { time, weekLine } from '../format'
import { Bot, CardHead, Me } from './Chat'
import { ProposalCard } from './ProposalCard'

type Props = {
  turn: Turn
  last: boolean
  approved: DemoMove[]
  canUndo: boolean
  onRetry: () => void
  onDecide: (d: Decision) => void
  onUndo: () => void
  onElsewhere: () => void
  onRecord: () => void
}

/** One question and what came of it. */
export function TurnView(props: Props) {
  const { turn, onRetry } = props
  const waiting = !turn.looked && !turn.proposal && !turn.failed
  const showBones = useDelayedFlag(waiting)
  return (
    <div className="flex flex-col gap-4">
      <Me>{turn.ask.text}</Me>
      {turn.failed ? (
        <InlineMessage title={copy.failed} live="assertive" action={{ label: copy.retry, onClick: onRetry, icon: 'refresh' }}>
          {turn.failed}
        </InlineMessage>
      ) : null}
      {waiting && showBones ? (
        <SkeletonGroup label={copy.loading} className="flex flex-col gap-3">
          <Skeleton className="h-5 w-64" />
          <Skeleton shape="block" className="h-64" />
        </SkeletonGroup>
      ) : null}
      {turn.looked ? <Looked looked={turn.looked} /> : null}
      {turn.proposal ? <Answer {...props} proposal={turn.proposal} /> : null}
    </div>
  )
}

function Looked({ looked }: { looked: DemoLooked }) {
  return (
    <>
      <Bot>{copy.look.reply(looked)}</Bot>
      <Card>
        <CardHead title={copy.look.title} tag={copy.look.tag} />
        <SummaryBox
          tone="sunken"
          rows={[
            ...looked.targets.map((t) => ({ label: t.name, value: t.status === 'funded' ? <FundedMark /> : copy.propose.toGo(t.dollars.remaining) })),
            { label: copy.look.week, value: weekLine(looked.week), total: true },
          ]}
        />
      </Card>
    </>
  )
}

function Answer({ turn, last, approved, canUndo, proposal: p, onDecide, onUndo, onElsewhere, onRecord }: Props & { proposal: DemoProposal }) {
  const d = turn.decision
  if (p.stop) {
    const s = p.stop
    return (
      <>
        <Bot>{copy.stop.reply(s.name, s.available_cents)}</Bot>
        <Card>
          <CardHead title={copy.stop.title} tag={copy.stop.tag} />
          <InlineMessage title={copy.stop.why(s.name, s.requested_cents)}>{copy.stop.rule}</InlineMessage>
          <SummaryBox
            tone="sunken"
            rows={[
              { label: copy.stop.asked, value: formatCents(s.requested_cents) },
              { label: copy.stop.saved(s.name), value: formatCents(s.available_cents) },
              { label: copy.stop.short, value: formatCents(s.short_cents), total: true },
            ]}
          />
          {last && s.elsewhere ? <ActionRow title={copy.stop.choose} meta={copy.stop.chooseMeta} onClick={onElsewhere} /> : null}
        </Card>
      </>
    )
  }
  if (!d) {
    return (
      <>
        <Bot>{copy.propose.reply[p.kind]}</Bot>
        <ProposalCard proposal={p} approved={approved} onDecide={onDecide} />
      </>
    )
  }
  if (d.kind === 'declined') {
    return (
      <>
        <Card>
          <CardHead title={copy.declined.title(p.kind, p.amount_cents)} tag={copy.declined.tag} />
        </Card>
        <Bot>{copy.declined.reply}</Bot>
      </>
    )
  }
  return (
    <>
      <Card key={d.undone ? 'undone' : 'saved'}>
        <CardHead title={copy.done.title(p.kind, p.amount_cents)} tag={d.undone ? copy.done.undone : copy.done.tag} />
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
        {last || canUndo ? (
          <div className="flex flex-col gap-2">
            {canUndo ? (
              <Button fullWidth variant="secondary" onClick={onUndo}>
                {copy.done.undo}
              </Button>
            ) : null}
            {last ? (
              <Button fullWidth variant="text" onClick={onRecord}>
                {copy.seeRecord}
              </Button>
            ) : null}
          </div>
        ) : null}
      </Card>
      <Bot>{d.undone ? copy.done.undoneReply : copy.done.reply(p.kind, d.preview)}</Bot>
    </>
  )
}
