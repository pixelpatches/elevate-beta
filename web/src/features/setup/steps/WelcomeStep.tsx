import { Button, CtaFooter, InlineMessage, IntroList, PagedForm } from '@/ds'

// Board P3SetupWelcome.
export function WelcomeStep({ onNext, pending, failed }: { onNext: () => void; pending: boolean; failed: string | null }) {
  return (
    <PagedForm
      eyebrow="Setup"
      title="Let’s set up your household"
      description="You can change any of it later."
      footer={
        <CtaFooter note={failed ? <InlineMessage tone="attention" live="assertive" title={failed} /> : undefined}>
          <Button fullWidth pending={pending} pendingLabel="Getting things ready…" onClick={onNext}>
            Let’s go
          </Button>
        </CtaFooter>
      }
    >
      <IntroList
        className="mt-4"
        items={[
          { icon: 'wallet', title: 'Name where the money lives', body: 'An account is just a nickname, like Checking or Cash box.' },
          {
            icon: 'target',
            title: 'Add what you’re saving for',
            body: 'Bills, or anything else, like a new mattress. Big ones get split into weekly bites.',
          },
          { icon: 'sparkle', title: 'Watch the blocks fill', body: 'Every dollar you log moves a bar. That’s the fun part.' },
        ]}
      />
    </PagedForm>
  )
}
