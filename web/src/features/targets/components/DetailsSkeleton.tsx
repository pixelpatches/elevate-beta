import { Skeleton, SkeletonGroup } from '@/ds'

/** Target details while it loads: bones where the real things land. */
export function DetailsSkeleton() {
  return (
    <SkeletonGroup label="Loading this target" className="flex flex-col gap-4">
      <Skeleton className="h-8 w-44" />
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-4 w-60" />
      <Skeleton className="mt-3 h-11 w-60" />
      <Skeleton shape="block" className="h-3 w-full" />
      <div className="flex justify-between">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-36" />
      </div>
      <div className="flex items-center gap-4 rounded-lg bg-card p-4">
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-6 w-18" />
          </div>
        ))}
      </div>
      <h2 className="m-0 mt-4 font-display text-title-sm font-semibold">History</h2>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton shape="circle" className="size-9" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-36" />
          </div>
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </SkeletonGroup>
  )
}
