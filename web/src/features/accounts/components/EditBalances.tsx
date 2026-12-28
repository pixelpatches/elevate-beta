import { useState, type FormEvent } from 'react'
import { Button, Card, CtaFooter, cx, haptic, IconButton, InlineMessage, MoneyInput, PageHeading, Screen } from '@/ds'
import { undoAdjustments, type Account } from '@/lib/api'
import { parseCents } from '@/lib/money'
import { useOnline } from '@/lib/online'
import { useSettled } from '@/lib/split'
import { showEntryToast } from '@/lib/toast'
import { copy, editedToast, exact } from '../copy'
import { useAdjustAll, useBalancesPreview } from '../hooks/useAccount'

/** What a balance looks like in its field: "1240.00". Below $0 can't be typed, so it starts empty. */
const asTyped = (cents: number) => (cents < 0 ? '' : exact(cents).replace(/[$,]/g, ''))

/**
 * Every balance in one list. Only the ones you change are saved, one
 * adjustment each, all or none, with one Undo. Unlike Adjust it asks nothing
 * afterwards: a gap shows on the account's row.
 */
export function EditBalances({ accounts, onClose }: { accounts: Account[]; onClose: () => void }) {
  // Only what was typed, so an untouched row keeps following the other phone.
  const [typed, setTyped] = useState<Record<string, string>>({})
  const online = useOnline()
  const save = useAdjustAll()

  const rows = accounts.map((a) => {
    const id = a.id ?? ''
    const balance = a.balance_cents ?? 0
    const text = typed[id]
    const cents = text === undefined ? balance : parseCents(text)
    return { id, name: a.name ?? '', balance, text: text ?? asTyped(balance), cents, changed: cents !== null && cents !== balance }
  })
  const changes = rows.flatMap((r) => (r.changed && r.cents !== null ? [{ account_id: r.id, balance_cents: r.cents }] : []))
  const settled = useSettled(JSON.stringify(changes))
  const preview = useBalancesPreview(JSON.parse(settled) as typeof changes)

  const blocked = rows.some((r) => r.cents === null) ? copy.editAll.empty : changes.length === 0 ? copy.editAll.nothing : !online ? copy.editAll.offline : undefined

  function submit(e: FormEvent) {
    e.preventDefault()
    if (blocked || save.isPending) return
    save.mutate(changes, {
      onSuccess: ({ adjustment_ids: ids }) => {
        haptic('success')
        showEntryToast({ id: ids[0] ?? '', undo: () => undoAdjustments(ids), ...editedToast(ids.length) })
        onClose()
      },
    })
  }

  const note = (r: (typeof rows)[number]) => {
    if (!r.changed) return copy.editAll.same
    const p = preview.data?.find((x) => x.account_id === r.id && x.balance_cents === r.cents)
    return p ? copy.editAll.change(p.adjustment_cents, p.current_cents) : copy.editAll.from(r.balance)
  }

  return (
    <form onSubmit={submit} noValidate className="contents">
      <Screen
        topLeft={<IconButton icon="close" label={copy.editAll.close} unavailable={save.isPending} onClick={onClose} />}
        stickyFooter
        footer={
          <CtaFooter
            hint={copy.editAll.hint}
            note={
              save.isError ? (
                <InlineMessage title={copy.form.failed} live="assertive">
                  {save.error.message}
                </InlineMessage>
              ) : undefined
            }
          >
            <Button type="submit" fullWidth pending={save.isPending} pendingLabel={copy.form.saving} blockedReason={blocked}>
              {copy.editAll.save(changes.length)}
            </Button>
          </CtaFooter>
        }
      >
        <PageHeading className="mt-8" title={copy.editAll.title} description={copy.editAll.body} />
        <ul className="m-0 mt-8 flex list-none flex-col gap-2 p-0">
          {rows.map((r) => (
            <li key={r.id}>
              <Card>
                <div className="flex items-center gap-3">
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-body font-semibold break-words">{r.name}</span>
                    <span className={cx('text-meta', r.changed ? 'text-soft-foreground' : 'text-muted-foreground')}>{note(r)}</span>
                  </span>
                  <MoneyInput
                    size="inline"
                    align="end"
                    className="w-32"
                    label={copy.editAll.field(r.name)}
                    value={r.text}
                    error={r.cents === null}
                    placeholder="0.00"
                    enterKeyHint="done"
                    onFocus={(e) => e.target.select()}
                    // The keyboard's Done only closes it: there may be more rows to change.
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter') return
                      e.preventDefault()
                      e.currentTarget.blur()
                    }}
                    onValueChange={(v) => setTyped({ ...typed, [r.id]: v })}
                  />
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </Screen>
    </form>
  )
}
