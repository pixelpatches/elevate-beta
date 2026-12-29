import { useState, type FormEvent, type ReactNode } from 'react'
import { BottomSheet, Button, Card, Chip, DatePicker, InlineMessage, MoneyInput, RadioCardGroup, TextField } from '@/ds'
import type { Account, TargetChange } from '@/lib/api'
import { centsToInput, parseCents } from '@/lib/money'
import { choiceFor, repeatsChoices, repeatsFor } from '@/lib/repeats'
import { exact } from '../copy'
import { dueValue, editCopy, fieldNames, planTitle, repeatsValue, savedWords, type Field } from '../editCopy'
import { useEditPreview } from '../hooks/useEdit'
import { NewSlices } from './PlanChanges'
import { Was } from './Was'

type Props = {
  field: Field
  id: string
  /** What's saved now. */
  saved: TargetChange
  /** With the changes made so far. */
  draft: TargetChange
  slices: number
  accounts: Account[]
  today: string
  online: boolean
  onClose: () => void
  onDone: (change: Partial<TargetChange>) => void
}

/**
 * One field of a target (board P5EditAmountSheet). Done puts it on the page;
 * nothing is saved until the new plan was reviewed. The parent remounts it
 * for every opening, so closing it forgets what was typed.
 */
export function EditFieldSheet({ field, id, saved, draft, slices, accounts, today, online, onClose, onDone }: Props) {
  const [name, setName] = useState(draft.name)
  const [amount, setAmount] = useState(() => centsToInput(draft.amount_cents))
  const [due, setDue] = useState(draft.due_on)
  const [repeats, setRepeats] = useState(draft.repeats)
  const [account, setAccount] = useState(draft.account_id)

  const cents = parseCents(amount)
  const change: Partial<TargetChange> =
    field === 'name' ? { name: name.trim() } : field === 'amount' ? { amount_cents: cents ?? 0 } : field === 'due' ? { due_on: due } : field === 'repeats' ? { repeats } : { account_id: account }
  const next = { ...draft, ...change }
  const replans = (field === 'amount' && Boolean(cents) && cents !== saved.amount_cents) || (field === 'due' && due !== saved.due_on)
  const preview = useEditPreview(id, next, replans && online)

  const blocked = field === 'name' && !name.trim() ? editCopy.sheet.name : field === 'amount' && !cents ? editCopy.sheet.amount : undefined

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!blocked) onDone(change)
  }

  const was = (changed: boolean, value: string) => (changed ? <p className="m-0 text-meta"><Was>{editCopy.sheet.was(value)}</Was></p> : null)
  const p = preview.data
  const plan =
    replans && p && (planTitle(p) || savedWords(p)) ? (
      // Dimmed until it's about what's typed now.
      <Card tone="sunken" className={preview.fresh ? undefined : 'opacity-60'} aria-live="polite" aria-busy={!preview.fresh}>
        {/* The calendar needs the room; the review lists them. */}
        <NewSlices preview={p} each={field === 'amount'} />
      </Card>
    ) : null

  const body: Record<Field, ReactNode> = {
    name: <TextField label={fieldNames.name} autoComplete="off" maxLength={80} value={name} hint={name.trim() !== saved.name ? <Was>{editCopy.sheet.was(saved.name)}</Was> : undefined} onChange={(e) => setName(e.target.value)} />,
    amount: (
      <MoneyInput
        size="sm"
        label={fieldNames.amount}
        labelHidden
        value={amount}
        onValueChange={setAmount}
        placeholder="0.00"
        enterKeyHint="done"
        hint={cents !== saved.amount_cents ? <Was>{editCopy.sheet.was(exact(saved.amount_cents))}</Was> : undefined}
      />
    ),
    due: (
      <>
        <DatePicker label={fieldNames.due} value={due} onValueChange={setDue} today={today} min={today} />
        {was(due !== saved.due_on, dueValue(saved))}
      </>
    ),
    repeats: (
      <>
        <fieldset className="m-0 border-0 p-0">
          <legend className="sr-only">{fieldNames.repeats}</legend>
          <div className="flex flex-wrap gap-2">
            {repeatsChoices.map((c) => (
              <Chip key={c.value} selected={choiceFor(repeats) === c.value} onClick={() => setRepeats(repeatsFor(c.value))}>
                {c.label}
              </Chip>
            ))}
          </div>
        </fieldset>
        <p className="m-0 text-meta text-muted-foreground">{editCopy.sheet.repeats}</p>
        {was(repeatsValue(repeats) !== repeatsValue(saved.repeats), repeatsValue(saved.repeats))}
      </>
    ),
    account: (
      <>
        <RadioCardGroup
          label={fieldNames.account}
          value={account}
          onValueChange={setAccount}
          options={accounts.map((a) => ({ value: a.id ?? '', label: a.name ?? '', meta: a.id === saved.account_id ? 'Kept here now' : undefined }))}
        />
        <p className="m-0 text-meta text-muted-foreground">{editCopy.sheet.account(slices)}</p>
      </>
    ),
  }

  return (
    <BottomSheet open onClose={onClose} title={fieldNames[field]}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {body[field]}
        {plan}
        {replans && preview.isError ? (
          <InlineMessage title={editCopy.previewFailed} action={{ label: editCopy.retry, icon: 'refresh', onClick: () => void preview.refetch(), pending: preview.isFetching }}>
            {preview.error.message}
          </InlineMessage>
        ) : null}
        <Button type="submit" fullWidth blockedReason={blocked}>
          {editCopy.done}
        </Button>
      </form>
    </BottomSheet>
  )
}
