import { useNavigate } from '@tanstack/react-router'
import { useState, type ComponentProps } from 'react'
import { BottomSheet, Button, haptic, Icon, InlineMessage, MoneyInput, SummaryBox, TextField } from '@/ds'
import { undoAdjustment, type AccountDetails } from '@/lib/api'
import { parseCents } from '@/lib/money'
import { useOnline } from '@/lib/online'
import { useMarkPaid } from '@/lib/paid'
import { useSettled } from '@/lib/split'
import { showEntryToast } from '@/lib/toast'
import { adjustedToast, copy, exact, question, signed, undoneAdjustment } from '../copy'
import { useAdjust, useAdjustmentPreview, useUndoAdjustment } from '../hooks/useAccount'

type Props = { account: AccountDetails; open: boolean; onClose: () => void }

/** What was just saved: the account after it, and what it showed before. */
type Saved = { adjustmentId: string; account: AccountDetails; before: number }

/**
 * Adjust: say what the account really holds (boards P5Adjust*). The gap stays
 * on the account and targets don't change. Once saved, the same sheet asks
 * one thing you can skip: whether the gap comes off or goes to targets, or
 * first, whether a past-due bill got paid (boards P5Align*).
 */
export function AdjustSheet({ account, open, onClose }: Props) {
  const [saved, setSaved] = useState<Saved | null>(null)
  const form = useFormStep(account, onClose, (s) => {
    haptic('success')
    if (question(s.account)) {
      setSaved(s)
      return
    }
    savedToast(s)
    onClose()
  })
  const ask = useAskStep(saved, onClose)
  // One dialog for both steps, so focus goes back to Adjust when it closes.
  return <BottomSheet open={open} {...(ask ?? form)} />
}

type Step = Omit<ComponentProps<typeof BottomSheet>, 'open'>

function savedToast({ adjustmentId, account, before }: Saved) {
  showEntryToast({
    id: adjustmentId,
    undo: () => undoAdjustment(adjustmentId),
    ...adjustedToast(account),
    undone: undoneAdjustment(account.name, before),
  })
}

function useFormStep(account: AccountDetails, onClose: () => void, onSaved: (s: Saved) => void): Step {
  const [value, setValue] = useState('')
  const [note, setNote] = useState('')
  const online = useOnline()
  const adjust = useAdjust(account.id)
  const cents = parseCents(value)
  const settled = useSettled(cents)
  const preview = useAdjustmentPreview(account.id, settled)
  // Only an answer for what's typed now may be saved or shown as the outcome.
  const p = preview.data && preview.data.balance_cents === cents ? preview.data : undefined
  const same = cents === account.balance_cents

  const blocked = cents === null ? copy.form.empty : same ? copy.form.same : !online ? copy.form.offline : undefined
  const save = () => {
    if (blocked || cents === null || adjust.isPending) return
    adjust.mutate(
      { balanceCents: cents, note: note.trim() || undefined },
      { onSuccess: (r) => onSaved({ adjustmentId: r.adjustment_id, account: r.account, before: account.balance_cents }) },
    )
  }

  return {
    onClose: () => !adjust.isPending && onClose(),
    eyebrow: copy.form.eyebrow(account.name),
    title: copy.form.title,
    children: (
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <MoneyInput size="sm" label={copy.form.label} value={value} onValueChange={setValue} placeholder="0.00" enterKeyHint="done" hint={cents === null ? copy.form.hasNow(account.balance_cents) : undefined} />
        {cents !== null ? (
          <>
            <SummaryBox
              tone="sunken"
              rows={[
                { label: copy.form.has, value: exact(p?.current_cents ?? account.balance_cents) },
                { label: copy.form.adjustment, value: p ? signed(p.adjustment_cents) : '…' },
                { label: copy.form.willShow(account.name), value: exact(cents), total: true },
              ]}
            />
            {preview.isError ? (
              <InlineMessage title={copy.form.previewFailed} action={{ label: copy.retry, icon: 'refresh', onClick: () => void preview.refetch(), pending: preview.isFetching }}>
                {preview.error.message}
              </InlineMessage>
            ) : null}
            <TextField label={copy.form.note} optional placeholder={copy.form.notePlaceholder} maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} />
          </>
        ) : null}
        {p && p.short_cents > 0 ? (
          <output className="flex items-start gap-2 text-meta text-attention">
            <Icon name="alert" size={18} strokeWidth={2.2} className="shrink-0" />
            <span>{copy.form.short(p.short_cents)}</span>
          </output>
        ) : null}
        {adjust.isError ? (
          <InlineMessage title={copy.form.failed} live="assertive">
            {adjust.error.message}
          </InlineMessage>
        ) : null}
        <Button type="submit" fullWidth pending={adjust.isPending} pendingLabel={copy.form.saving} blockedReason={blocked}>
          {copy.form.save(cents ?? 0)}
        </Button>
      </form>
    ),
  }
}

/** Null until something is saved that leaves a question to ask. */
function useAskStep(saved: Saved | null, onClose: () => void): Step | null {
  const navigate = useNavigate()
  const undo = useUndoAdjustment()
  const paying = useMarkPaid()
  const words = saved ? question(saved.account) : null
  if (!saved || !words) return null
  const { account, adjustmentId, before } = saved
  const gap = account.gap
  const q = gap?.paid_question
  const busy = undo.isPending || paying.marking || paying.savingNotYet

  // Skipping keeps the saved balance; the page's reminder row stays.
  const skip = () => {
    if (busy) return
    savedToast(saved)
    onClose()
  }
  const failed = undo.error?.message ?? paying.error

  return {
    onClose: skip,
    title: words.title,
    lead: (
      <output className="flex items-center gap-3 border-b border-border pb-3">
        <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-soft-foreground">
          <Icon name="check" size={16} strokeWidth={3} />
        </span>
        <span className="flex-1 text-body">
          {copy.ask.shows(account.name)} <span className="font-semibold">{exact(account.balance_cents)}</span>
        </span>
        <Button
          variant="text"
          pending={undo.isPending}
          pendingLabel={copy.ask.undoing}
          onClick={() =>
            !busy &&
            undo.mutate(adjustmentId, {
              onSuccess: () => {
                showEntryToast({ id: `${adjustmentId}-undone`, ...undoneAdjustment(account.name, before) })
                onClose()
              },
            })
          }
        >
          {copy.ask.undo}
        </Button>
      </output>
    ),
    children: (
      <>
        <p className="m-0 -mt-2 text-body text-soft-foreground">{words.body}</p>
        {failed ? (
          <InlineMessage title={copy.ask.failed} live="assertive">
            {failed}
          </InlineMessage>
        ) : null}
        {q ? (
          <div className="flex flex-col gap-2">
            <Button
              fullWidth
              pending={paying.marking}
              pendingLabel={copy.ask.marking}
              onClick={() =>
                !busy &&
                // The balance just typed already leaves it out, so it stays.
                paying.mark({ targetId: q.target_id, name: q.name, accountName: account.name, alreadyOut: true }, () => {
                  haptic('success')
                  onClose()
                })
              }
            >
              {copy.ask.markPaid(q.name)}
            </Button>
            <Button
              variant="text"
              fullWidth
              pending={paying.savingNotYet}
              onClick={() =>
                !busy &&
                paying.notYet(q.target_id, () => {
                  savedToast(saved)
                  onClose()
                })
              }
            >
              {copy.ask.notYet}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Button
              fullWidth
              onClick={() => {
                if (busy) return
                onClose()
                void navigate({ to: gap?.kind === 'short' ? '/deduct' : '/add-funds', search: { adjust: account.id } })
              }}
            >
              {gap?.kind === 'short' ? copy.ask.deduct : copy.ask.add}
            </Button>
            <Button variant="text" fullWidth onClick={skip}>
              {copy.ask.notNow}
            </Button>
          </div>
        )}
      </>
    ),
  }
}
