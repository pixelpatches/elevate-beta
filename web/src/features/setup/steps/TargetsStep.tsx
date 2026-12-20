import { Button, CtaFooter, DashedButton, ListRow, PagedForm } from '@/ds'

export type SavedTarget = { id: string; name: string; meta: string }

// Board P3SetupBills. No pencil until target editing ships (D104).
export function TargetsStep({
  targets,
  onAddAnother,
  onDone,
}: {
  targets: SavedTarget[]
  onAddAnother: () => void
  onDone: () => void
}) {
  return (
    <PagedForm
      eyebrow="Setup · Targets"
      title="Nice. Anything else to save for?"
      description="Add as many as you like now, or just the big ones. The rest can wait."
      footer={
        <CtaFooter hint="Next time: Menu, then Add target.">
          <Button fullWidth onClick={onDone}>
            Take me Home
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
