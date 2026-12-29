// The public assistant demo (/agent-demo): a made-up household, no sign-in,
// nothing stored. Every request sends the moves approved so far.

import { api, unwrap, type Schemas } from './client'
import type { Allocation, EntryKind } from './entries'

export type DemoMove = Schemas['DemoApproved'][number]
export type DemoLooked = Schemas['DemoLooked']
export type DemoProposal = Schemas['DemoProposal']

/** What's due this week. Looking changes nothing, so it needs no approval. */
export const demoLook = (approved: DemoMove[]) => unwrap(api.POST('/api/demo/assistant/look', { body: { approved } }))

/** A suggested move waiting for a yes, or the rule that stops it. */
export const demoPropose = (approved: DemoMove[], move: { kind: EntryKind; amountCents: number; targetId?: string }) =>
  unwrap(
    api.POST('/api/demo/assistant/propose', {
      body: { approved, kind: move.kind, amount_cents: move.amountCents, ...(move.targetId ? { target_id: move.targetId } : {}) },
    }),
  )

/** Checks and previews a split. With amountCents the lines must add up to it. */
export const demoPreview = (approved: DemoMove[], kind: EntryKind, allocations: Allocation[], amountCents?: number) =>
  unwrap(
    api.POST('/api/demo/assistant/preview', {
      body: { approved, kind, allocations, ...(amountCents === undefined ? {} : { amount_cents: amountCents }) },
    }),
  )
