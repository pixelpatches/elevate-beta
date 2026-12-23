import { InlineMessage } from '@/ds'
import { CardBones } from './HomeSkeleton'

/** Home couldn't load and there's nothing cached (signed off, Q4: "Hmm, one sec"). */
export function HomeFailed({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  return (
    <div className="flex flex-col gap-5">
      <h1 className="m-0 font-display text-page font-semibold tracking-tight">Hmm, one sec</h1>
      <InlineMessage
        tone="attention"
        title="We couldn’t load your week."
        action={{ label: 'Try again', icon: 'refresh', onClick: onRetry, pending: retrying }}
      >
        Your money is safe; this is just the connection. Try again in a moment.
      </InlineMessage>
      <div aria-hidden="true" className="flex flex-col gap-4 opacity-50">
        <h2 className="m-0 font-display text-title-sm font-semibold">Coming up</h2>
        <CardBones />
      </div>
    </div>
  )
}
