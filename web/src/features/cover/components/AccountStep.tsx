import { Button, CtaFooter, EmptyState, InlineMessage, PagedForm, RadioCardGroup, Skeleton, SkeletonGroup, useDelayedFlag } from '@/ds'
import { useOnline } from '@/lib/online'
import { accountMeta, copy } from '../copy'
import { useCoverOffer } from '../hooks/useCover'

type Props = {
  picked: string | null
  onPick: (accountId: string) => void
  onNext: (accountId: string) => void
  onClose: () => void
}

/** Step 1: "Which account should it come from?" Nothing starts picked. */
export function AccountStep({ picked, onPick, onNext, onClose }: Props) {
  const offer = useCoverOffer()
  const online = useOnline()
  const showBones = useDelayedFlag(offer.isPending)
  const c = offer.data?.cover
  const chosen = c?.accounts.find((a) => a.account_id === picked)?.account_id

  return (
    <PagedForm
      step={1}
      total={copy.steps}
      eyebrow={c ? copy.flow(c.month) : copy.flowLoading}
      amount={c ? copy.toGo(c.needed_cents) : undefined}
      title={copy.account.title}
      description={copy.account.description}
      onClose={onClose}
      footer={
        <CtaFooter>
          {offer.data && !c ? (
            <Button fullWidth onClick={onClose}>
              {copy.home}
            </Button>
          ) : (
            <Button fullWidth blockedReason={chosen ? undefined : copy.account.blocked} onClick={() => chosen && onNext(chosen)}>
              {copy.next}
            </Button>
          )}
        </CtaFooter>
      }
    >
      {c ? (
        <RadioCardGroup
          label={copy.account.title}
          options={c.accounts.map((a) => ({ value: a.account_id, label: a.name, meta: accountMeta(a, c.month) }))}
          value={picked}
          onValueChange={onPick}
        />
      ) : offer.data ? (
        <EmptyState title={copy.account.none.title}>{copy.account.none.body}</EmptyState>
      ) : offer.isError ? (
        <InlineMessage title={copy.account.loadFailed} action={{ label: copy.retry, onClick: () => void offer.refetch(), icon: 'refresh', pending: offer.isFetching }}>
          {offer.error.message}
        </InlineMessage>
      ) : !online ? (
        <InlineMessage tone="offline" title={copy.offline.title}>
          {copy.offline.body}
        </InlineMessage>
      ) : showBones ? (
        <SkeletonGroup label="Loading your accounts" className="flex flex-col gap-3">
          <Skeleton shape="block" className="h-20" />
          <Skeleton shape="block" className="h-20" />
        </SkeletonGroup>
      ) : null}
    </PagedForm>
  )
}
