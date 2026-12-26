import { BottomSheet, Button, haptic, InlineMessage } from '@/ds'
import { useMarkPaid } from '@/lib/paid'
import { copy } from '../copy'

type Props = {
  targetId: string
  name: string
  accountName: string
  adjustedOn: string
  open: boolean
  onClose: () => void
}

/**
 * Marking a bill paid after its account was adjusted: the adjusted balance may
 * already leave its money out, and taking it out twice would be wrong (D153).
 */
export function AlreadyOutSheet({ targetId, name, accountName, adjustedOn, open, onClose }: Props) {
  const yes = useMarkPaid()
  const no = useMarkPaid()
  const busy = yes.marking || no.marking
  const answer = (which: typeof yes, alreadyOut: boolean) => () => {
    if (busy) return
    which.mark({ targetId, name, accountName, alreadyOut }, () => {
      haptic('success')
      onClose()
    })
  }
  const error = yes.error ?? no.error
  return (
    <BottomSheet open={open} onClose={() => !busy && onClose()} eyebrow={copy.alreadyOut.eyebrow(name)} title={copy.alreadyOut.title}>
      <p className="m-0 text-body text-soft-foreground">{copy.alreadyOut.body(accountName, adjustedOn)}</p>
      {error ? (
        <InlineMessage title={copy.ask.failed} live="assertive">
          {error}
        </InlineMessage>
      ) : null}
      <div className="flex flex-col gap-2">
        <Button fullWidth pending={yes.marking} pendingLabel={copy.ask.marking} onClick={answer(yes, true)}>
          {copy.alreadyOut.yes}
        </Button>
        <Button variant="secondary" fullWidth pending={no.marking} pendingLabel={copy.ask.marking} onClick={answer(no, false)}>
          {copy.alreadyOut.no}
        </Button>
      </div>
    </BottomSheet>
  )
}
