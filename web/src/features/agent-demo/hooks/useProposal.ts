import { useMutation, useQuery } from '@tanstack/react-query'
import type { Allocation, EntryPreview } from '@/lib/api'

export type Decision =
  | { kind: 'approved'; at: Date; allocations: Allocation[]; preview: EntryPreview; changed: boolean; undone: boolean }
  | { kind: 'declined'; at: Date }

/**
 * How a card reaches Go's money rules. The page calls the API; inside a chat
 * the chat app passes the calls on (claude/). The card doesn't know which.
 */
export type Checks = {
  /** Names what the previews depend on, for caching. */
  key: unknown
  preview: (allocations: Allocation[]) => Promise<EntryPreview>
  approve: (allocations: Allocation[]) => Promise<EntryPreview>
}

/** Approving: Go checks the exact split once more before it counts as saved. */
export const useApprove = (checks: Checks) => useMutation({ mutationFn: checks.approve, networkMode: 'always' })

/** What an unfinished split would change, while typing. */
export const useDraft = (checks: Checks, allocations: Allocation[]) =>
  useQuery({
    queryKey: ['demo', 'preview', checks.key, allocations],
    queryFn: () => checks.preview(allocations),
    enabled: allocations.length > 0,
    networkMode: 'always',
    placeholderData: (before) => before,
  })
