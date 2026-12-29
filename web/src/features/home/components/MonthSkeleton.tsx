import type { ReactNode } from 'react'
import { Skeleton, SkeletonGroup } from '@/ds'

/**
 * A month while it loads (board P7MonthLoading). The month name and arrows are
 * real from the start; the bones around them wait ~300ms, holding their space.
 */
export function MonthSkeleton({ label, switcher, bones }: { label: string; switcher: ReactNode; bones: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col gap-5">
      <div className="h-8">{bones ? <Skeleton className="h-8 w-56" /> : null}</div>
      {switcher}
      {bones ? (
        <SkeletonGroup label={label} className="flex flex-col gap-5">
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
          <Skeleton className="mt-3 h-6 w-36" />
          <div className="rounded-lg bg-card">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex h-16 items-center gap-3 px-4">
                <Skeleton className="h-8 w-8" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <Skeleton className="h-4 w-14" />
              </div>
            ))}
          </div>
        </SkeletonGroup>
      ) : null}
    </div>
  )
}
