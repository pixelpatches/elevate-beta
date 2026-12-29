import { useState } from 'react'
import { Button, CtaFooter, PagedForm, RadioCardGroup } from '@/ds'
import type { Account } from '@/lib/api'

const targetsLine = (n: number) => (n === 0 ? 'No targets yet' : n === 1 ? '1 target' : `${n} targets`)

// Board P3SetupWhichAccount. Only shown with 2 or more accounts.
export function WhichAccountStep({
  eyebrow,
  accounts,
  initial,
  onBack,
  onClose,
  onNext,
}: {
  eyebrow: string
  accounts: Account[]
  initial: string | null
  onBack: () => void
  /** Leave out in Setup, which can't be left. */
  onClose?: () => void
  onNext: (accountId: string) => void
}) {
  const [accountId, setAccountId] = useState(initial)
  return (
    <PagedForm
      step={3}
      total={4}
      eyebrow={eyebrow}
      title="Which account is it saved in?"
      description="If it gets split, every slice lives there too."
      onBack={onBack}
      onClose={onClose}
      footer={
        <CtaFooter hint="Next: check it over">
          <Button fullWidth blockedReason={accountId ? undefined : 'Pick an account'} onClick={() => accountId && onNext(accountId)}>
            Continue
          </Button>
        </CtaFooter>
      }
    >
      <RadioCardGroup
        label="Which account is it saved in?"
        value={accountId}
        onValueChange={setAccountId}
        options={accounts.map((a) => ({ value: a.id ?? '', label: a.name ?? '', meta: targetsLine(a.target_count ?? 0) }))}
      />
    </PagedForm>
  )
}
