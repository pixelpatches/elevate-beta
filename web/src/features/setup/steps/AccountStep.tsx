import { useState, type FormEvent } from 'react'
import { Button, Chip, CtaFooter, InlineMessage, PagedForm, TextField } from '@/ds'

const suggestions = ['Checking', 'Savings', 'Cash box', 'Joint']

// Board P3SetupAccount. Also used for "Add another account".
export function AccountStep({
  onBack,
  onSave,
  pending,
  error,
}: {
  onBack?: () => void
  onSave: (name: string) => void
  pending: boolean
  /** A field problem (taken name) or a failed save. */
  error: { field?: string; message?: string } | null
}) {
  const [name, setName] = useState('')
  const trimmed = name.trim()

  function submit(e: FormEvent) {
    e.preventDefault()
    if (trimmed && !pending) onSave(trimmed)
  }

  return (
    <form onSubmit={submit} noValidate className="contents">
      <PagedForm
        step={1}
        total={2}
        eyebrow="Setup · Accounts"
        title="Where do you keep the money?"
        description="Give it a nickname. No bank details, ever."
        onBack={onBack}
        locked={pending}
        footer={
          <CtaFooter note={error?.message ? <InlineMessage tone="attention" live="assertive" title={error.message} /> : undefined}>
            <Button type="submit" fullWidth pending={pending} pendingLabel="Saving…" blockedReason={trimmed ? undefined : 'Type a nickname first'}>
              Continue
            </Button>
          </CtaFooter>
        }
      >
        <TextField
          label="Account nickname"
          placeholder="Like Checking or Cash box"
          autoComplete="off"
          maxLength={80}
          value={name}
          error={error?.field}
          onChange={(e) => setName(e.target.value)}
        />
        <span className="mt-8 text-body font-medium text-foreground">Suggestions</span>
        <div className="mt-3 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <Chip key={s} selected={trimmed === s} onClick={() => setName(s)}>
              {s}
            </Chip>
          ))}
        </div>
      </PagedForm>
    </form>
  )
}
