import { Skeleton, SkeletonGroup } from '@/ds'

/** One "Coming up" card's bones, matching TargetCard's layout. */
export function CardBones() {
  return (
    <div className="flex gap-3">
      <div className="flex w-12 shrink-0 flex-col items-center gap-2 pt-1">
        <Skeleton className="h-6 w-6" />
        <Skeleton className="h-2 w-6" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 rounded-lg border border-input bg-card p-4">
        <div className="flex justify-between">
          <Skeleton className="h-4 w-30" />
          <Skeleton className="h-4 w-20" />
        </div>
        <Skeleton shape="block" className="h-4 w-full" />
        <Skeleton className="h-3 w-36" />
      </div>
    </div>
  )
}

/**
 * Home while the week loads (board FbSkeletonHome): bones in the real layout,
 * shown only after ~300ms so a fast load never flashes. Known text (the
 * section headings) stays real.
 */
export function HomeSkeleton() {
  return (
    <SkeletonGroup label="Loading your week" className="flex flex-col gap-5">
      <Skeleton className="h-8 w-56" />
      <div className="flex h-48 flex-col items-center justify-end gap-2">
        <Skeleton className="h-10 w-30" />
        <Skeleton className="h-4 w-36" />
      </div>
      <Skeleton className="mx-auto h-4 w-52" />
      <div className="mt-1 flex items-center gap-4 rounded-lg bg-card p-4">
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-6 w-18" />
          </div>
        ))}
      </div>
      <h2 className="m-0 mt-3 font-display text-title-sm font-semibold">Coming up</h2>
      <CardBones />
      <CardBones />
      <h2 className="m-0 mt-3 font-display text-title-sm font-semibold">On the shelf</h2>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex min-h-12 flex-col justify-center gap-2">
          <div className="flex justify-between">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-18" />
          </div>
          <Skeleton shape="block" className="h-1 w-full" />
        </div>
      ))}
    </SkeletonGroup>
  )
}
