import { InlineMessage } from '@/ds'
import { useOnline } from '@/lib/online'
import { copy } from '../copy'

/** On every step while there's no connection: what was typed stays, and why saving waits. */
export function OfflineNote() {
  if (useOnline()) return null
  return (
    <InlineMessage className="mb-4" tone="offline" layout="banner" title={copy.offline.title}>
      {copy.offline.body}
    </InlineMessage>
  )
}
