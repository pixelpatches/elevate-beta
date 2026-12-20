import { Button, CtaFooter, DashedButton, IconButton, ListRow, PagedForm } from '@/ds'
import type { Account } from '@/lib/api'

// Board P3SetupAccounts.
export function AccountsStep({
  accounts,
  freshIds,
  onAddAnother,
  onRename,
  onNext,
}: {
  accounts: Account[]
  freshIds: Set<string>
  onAddAnother: () => void
  onRename: (account: Account) => void
  onNext: () => void
}) {
  return (
    <PagedForm
      step={2}
      total={2}
      eyebrow="Setup · Accounts"
      title="Any other spots?"
      description="Add one for each place you set money aside. One is plenty to start."
      footer={
        <CtaFooter hint="You can add more accounts from the menu later.">
          <Button fullWidth onClick={onNext}>
            Next: your targets
          </Button>
        </CtaFooter>
      }
    >
      <div className="flex flex-col gap-3">
        {accounts.map((a) => (
          <ListRow
            key={a.id}
            icon="wallet"
            title={a.name ?? ''}
            meta={freshIds.has(a.id ?? '') ? 'Just added' : undefined}
            fresh={freshIds.has(a.id ?? '')}
            action={<IconButton icon="pencil" variant="ghost" label={`Rename ${a.name}`} onClick={() => onRename(a)} />}
          />
        ))}
        <DashedButton onClick={onAddAnother}>Add another account</DashedButton>
      </div>
    </PagedForm>
  )
}
