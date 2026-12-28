import { Button, Card, FundedMark, InlineMessage, Skeleton, SkeletonGroup, SummaryBox, useDelayedFlag } from '@/ds'
import { demoPreview, type DemoLooked, type DemoMove, type DemoProposal } from '@/lib/api'
import { copy } from '../copy'
import { weekLine } from '../format'
import type { Turn } from '../hooks/useAssistant'
import type { Decision } from '../hooks/useProposal'
import { Bot, CardHead, Me } from './Chat'
import { DeclinedCard, DoneCard, StopCard, UndoButton } from './OutcomeCards'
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
    return (
      <>
        <Bot>{copy.stop.reply(p.stop.name, p.stop.available_cents)}</Bot>
        <StopCard stop={p.stop} onElsewhere={last && p.stop.elsewhere ? onElsewhere : undefined} />
      </>
    )
  }
  if (!d) {
    return (
      <>
        <Bot>{copy.propose.reply[p.kind]}</Bot>
        <ProposalCard
          proposal={p}
          checks={{
            key: [p.kind, approved],
            preview: (split) => demoPreview(approved, p.kind, split),
            approve: (split) => demoPreview(approved, p.kind, split, p.amount_cents),
          }}
          onDecide={onDecide}
        />
      </>
    )
  }
  if (d.kind === 'declined') {
    return (
      <>
        <DeclinedCard proposal={p} />
        <Bot>{copy.declined.reply}</Bot>
      </>
    )
  }
  return (
    <>
      <DoneCard proposal={p} decision={d}>
        {last || canUndo ? (
          <div className="flex flex-col gap-2">
            {canUndo ? <UndoButton onClick={onUndo} /> : null}
            {last ? (
              <Button fullWidth variant="text" onClick={onRecord}>
                {copy.seeRecord}
              </Button>
            ) : null}
          </div>
        ) : null}
      </DoneCard>
      <Bot>{d.undone ? copy.done.undoneReply : copy.done.reply(p.kind, d.preview)}</Bot>
    </>
  )
}
