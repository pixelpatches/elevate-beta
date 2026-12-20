import { useState, type FormEvent } from 'react'
import { BottomSheet, Button, InlineMessage, TextField } from '@/ds'
import type { Account } from '@/lib/api'

// Not on a board: the pencil on Setup's account rows. Follows the BottomSheet rules.
export function RenameAccountSheet({
  account,
  onClose,
  onSave,
  pending,
  error,
}: {
  account: Account | null
  onClose: () => void
  onSave: (name: string) => void
  pending: boolean
  error: { field?: string; message?: string } | null
}) {
  const [name, setName] = useState(account?.name ?? '')
  const trimmed = name.trim()

  function submit(e: FormEvent) {
    e.preventDefault()
    if (trimmed && !pending) onSave(trimmed)
  }

  return (
    <BottomSheet open={account !== null} onClose={onClose} title={`Rename ${account?.name ?? 'account'}`}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField
          label="Account nickname"
          autoComplete="off"
          maxLength={80}
          value={name}
          error={error?.field}
          onChange={(e) => setName(e.target.value)}
        />
        {error?.message ? <InlineMessage tone="attention" live="assertive" title={error.message} /> : null}
        <Button type="submit" fullWidth pending={pending} pendingLabel="Saving…" blockedReason={trimmed ? undefined : 'Type a nickname first'}>
          Save
        </Button>
      </form>
    </BottomSheet>
  )
}
