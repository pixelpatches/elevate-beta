import { useMutation, useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { InlineMessage, Skeleton, SkeletonGroup, useDelayedFlag } from '@/ds'
import type { DemoProposal, EntryPreview } from '@/lib/api'
import { formatCents } from '@/lib/money'
import { DeclinedCard, DoneCard, StopCard, UndoButton } from '../components/OutcomeCards'
import { ProposalCard } from '../components/ProposalCard'
import { chatCopy, copy } from '../copy'
import type { Decision } from '../hooks/useProposal'
import { connect, type Host } from './host'

/** What suggest_move answers (Suggestion in api/internal/assistant/tools.go). */
type Suggestion = DemoProposal & { approved: string[] }
/** A decision, plus the receipt the AI holds for an approved one. */
type Outcome = { decision: Decision; receipt?: string }

let host: Promise<Host> | undefined

/** One suggestion inside a chat: the same card as /agent-demo, with the chat app in between. */
export function ChatCard() {
  const { data, isError } = useQuery({
    queryKey: ['suggestion'],
    queryFn: async () => {
      const h = await (host ??= connect())
      const r = await h.opened
      if (r.isError || !r.structuredContent) throw new Error('no suggestion')
      return { host: h, suggestion: r.structuredContent as Suggestion }
    },
    networkMode: 'always',
    staleTime: Infinity,
    retry: false,
  })
  const showBones = useDelayedFlag(!data && !isError)
  if (isError) return <InlineMessage title={chatCopy.loadFailed}>{chatCopy.loadFailedBody}</InlineMessage>
  if (data) return <Suggested {...data} />
  return showBones ? (
    <SkeletonGroup label={copy.loading}>
      <Skeleton shape="block" className="h-64" />
    </SkeletonGroup>
  ) : null
}

function Suggested({ host: h, suggestion: s }: { host: Host; suggestion: Suggestion }) {
  const [outcome, setOutcome] = useState(() => restore(h.saved))
  // Focus moves only after the person has done something here.
  const [touched, setTouched] = useState(false)
  const settle = (o: Outcome) => {
    setTouched(true)
    setOutcome(o)
    h.save({ outcome: o })
  }
  const what = `${s.kind === 'add' ? 'Add' : 'Take'} ${formatCents(s.amount_cents)}`

  const say = useMutation({ mutationFn: () => h.say(chatCopy.elsewhere(s.amount_cents)), networkMode: 'always' })
  const undo = useMutation({
    mutationFn: (o: Outcome) => h.tell(`The person undid "${what}". The money is back. Leave the receipt "${o.receipt}" out of approved from now on.`),
    onSuccess: (_, o) => {
      if (o.decision.kind === 'approved') settle({ ...o, decision: { ...o.decision, undone: true } })
    },
    networkMode: 'always',
  })
  // Known only after an approval; the card reads it in onDecide.
  const receipt = useRef<string>(undefined)

  if (s.stop) return <StopCard quiet stop={s.stop} onElsewhere={s.stop.elsewhere && h.canMessage && !say.isSuccess ? () => say.isPending || say.mutate() : undefined} />
  if (!s.allocations.length) return <InlineMessage title={chatCopy.nothing.title}>{chatCopy.nothing.body}</InlineMessage>

  if (!outcome) {
    const base = { kind: s.kind, approved: s.approved }
    return (
      <div className="flex flex-col gap-3">
        <ProposalCard
          quiet
          proposal={s}
          checks={{
            key: base,
            preview: async (allocations) => (await h.callTool('preview_split', { ...base, allocations })) as EntryPreview,
            approve: async (allocations) => {
              const r = (await h.callTool('approve_split', { ...base, amount_cents: s.amount_cents, allocations })) as { preview: EntryPreview; receipt: string }
              const lines = r.preview.targets.map((t) => `${t.name} ${formatCents(t.change_cents, { signed: true })}`).join(', ')
              // Nothing is stored, so it only counts once the AI has the receipt.
              await h.tell(`The person approved "${what}": ${lines}. Receipt: "${r.receipt}". Add it to the end of approved in later calls.`)
              receipt.current = r.receipt
              return r.preview
            },
          }}
          onDecide={(decision) => {
            if (decision.kind === 'declined') h.tell(`The person said no to "${what}". Nothing changed.`).catch(() => {})
            settle({ decision, receipt: receipt.current })
          }}
        />
        {s.left_cents > 0 ? <InlineMessage tone="info" title={chatCopy.noFit(s.left_cents)} /> : null}
      </div>
    )
  }
  const { decision } = outcome
  if (decision.kind === 'declined') return <DeclinedCard quiet={!touched} proposal={s} />
  return (
    <DoneCard quiet={!touched} proposal={s} decision={decision}>
      {undo.isError ? <InlineMessage title={copy.failed} live="assertive">{copy.retry}</InlineMessage> : null}
      {decision.undone ? null : <UndoButton pending={undo.isPending} onClick={() => undo.mutate(outcome)} />}
    </DoneCard>
  )
}

/** A chat opened again shows what was decided, not the question. Dates come back as text. */
function restore(saved: unknown): Outcome | undefined {
  const o = (saved as { outcome?: Outcome } | undefined)?.outcome
  return o ? { ...o, decision: { ...o.decision, at: new Date(o.decision.at) } } : undefined
}
