import { Button, CtaFooter, DashedButton, InlineMessage, ListRow, PagedForm } from '@/ds'

export type SavedTarget = { id: string; name: string; meta: string }

// Board P3SetupBills. No pencil until target editing ships (D104).
export function TargetsStep({
  targets,
  onAddAnother,
  onDone,
  pending = false,
  failed = null,
}: {
  targets: SavedTarget[]
  onAddAnother: () => void
  onDone: () => void
  /** Saving that Setup is finished. */
  pending?: boolean
  /** Why finishing didn't save; the button then tries again. */
  failed?: string | null
}) {
  return (
    <PagedForm
      eyebrow="Setup · Targets"
      title="Nice. Anything else to save for?"
      description="Add as many as you like now, or just the big ones. The rest can wait."
      footer={
        <CtaFooter
          hint={failed ? undefined : 'Next time: Menu, then Add a target.'}
          note={failed ? <InlineMessage tone="attention" live="assertive" title="That didn’t save. Nothing changed.">{failed}</InlineMessage> : undefined}
        >
          <Button fullWidth onClick={onDone} pending={pending} pendingLabel="Finishing…">
            {failed ? 'Try again' : 'Take me Home'}
          </Button>
        </CtaFooter>
      }
    >
      <div className="flex flex-col gap-3">
        {targets.map((t, i) => (
          <ListRow key={t.id} icon="target" title={t.name} meta={t.meta} fresh={i === targets.length - 1} />
        ))}
        <DashedButton onClick={onAddAnother}>Add another target</DashedButton>
      </div>
    </PagedForm>
  )
}
