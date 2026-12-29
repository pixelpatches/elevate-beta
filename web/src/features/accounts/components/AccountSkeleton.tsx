import { Skeleton, SkeletonGroup } from '@/ds'

/** An account's page while it loads: bones where the real things land. */
export function AccountSkeleton() {
  return (
    <SkeletonGroup label="Loading this account" className="flex flex-col gap-4">
      <Skeleton className="h-8 w-44" />
      <div className="flex items-center justify-between">
        <Skeleton className="h-11 w-48" />
        <Skeleton shape="block" className="h-11 w-24" />
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="mt-4 h-6 w-32" />
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} shape="block" className="h-22 w-full" />
      ))}
    </SkeletonGroup>
  )
}
