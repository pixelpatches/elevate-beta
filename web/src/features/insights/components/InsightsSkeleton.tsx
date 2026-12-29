import { Skeleton, SkeletonGroup } from '@/ds'
import { copy } from '../copy'

/** Insights while it loads: bones where the real cards land. */
export function InsightsSkeleton() {
  return (
    <SkeletonGroup label={copy.loading} className="flex flex-col gap-5">
      <Skeleton shape="block" className="h-36 w-full" />
      <Skeleton className="mt-3 h-6 w-32" />
      <Skeleton shape="block" className="h-96 w-full" />
    </SkeletonGroup>
  )
}
