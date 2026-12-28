import { useState, type FormEvent } from 'react'
import { BottomSheet, Button, Chip, haptic, InlineMessage, MoneyInput, TextField } from '@/ds'
import { ApiError } from '@/lib/api'
import { parseCents } from '@/lib/money'
import { useOnline } from '@/lib/online'
import { showEntryToast } from '@/lib/toast'
import { sentence } from '@/lib/words'
import { copy } from '../copy'
import { useAddAccount } from '../hooks/useAccount'

/** A nickname, and what it holds today if you want to say. That's saved as its first adjustment. */
export function AddAccountSheet({ taken, open, onClose }: { taken: string[]; open: boolean; onClose: () => void }) {
  const [name, setName] = useState('')
  const [value, setValue] = useState('')
  const online = useOnline()
  const add = useAddAccount()
  const trimmed = name.trim()
  const used = taken.map((t) => t.toLowerCase())
  const suggestions = copy.add.suggestions.filter((s) => !used.includes(s.toLowerCase()))
  const blocked = !trimmed ? copy.add.empty : !online ? copy.add.offline : undefined
  // The API's words about the name (taken, too long) go next to the name.
  const nameError = add.error instanceof ApiError && add.error.status >= 400 && add.error.status < 500 ? sentence(add.error.message) : undefined

  function submit(e: FormEvent) {
    e.preventDefault()
    if (blocked || add.isPending) return
    add.mutate(
      { name: trimmed, balanceCents: parseCents(value) ?? undefined },
      {
        onSuccess: (made) => {
          haptic('success')
          showEntryToast({ id: `${made.id}-added`, message: `Added ${trimmed}.` })
          onClose()
        },
      },
    )
  }
  const rename = (v: string) => {
    setName(v)
    if (add.isError) add.reset()
  }

  return (
    <BottomSheet open={open} onClose={() => !add.isPending && onClose()} title={copy.add.title}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField label={copy.add.name} placeholder={copy.add.placeholder} autoComplete="off" maxLength={60} value={name} error={nameError} onChange={(e) => rename(e.target.value)} />
        {suggestions.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <Chip key={s} selected={trimmed === s} onClick={() => rename(s)}>
                {s}
              </Chip>
            ))}
          </div>
        ) : null}
        <MoneyInput size="sm" className="mt-2" label={copy.add.balance} value={value} onValueChange={setValue} placeholder="0.00" enterKeyHint="done" />
        {add.isError && !nameError ? (
          <InlineMessage title={copy.form.failed} live="assertive">
            {add.error.message}
          </InlineMessage>
        ) : null}
        <Button type="submit" fullWidth pending={add.isPending} pendingLabel={copy.add.adding} blockedReason={blocked}>
          {copy.add.cta(trimmed)}
        </Button>
      </form>
    </BottomSheet>
  )
}
