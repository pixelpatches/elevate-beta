import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { useEffect } from 'react'
import { setHapticsEnabled } from '@/ds'
import { onAuthChange } from '@/lib/auth'
import { readPref } from '@/lib/storage'
import { followPages } from './pageChange'
import { queryClient } from './queryClient'
import { router } from './router'

// Haptics are on unless this phone turned them off (pref "haptics" = "off").
// The Menu's Haptics switch writes it.
setHapticsEnabled(readPref('haptics') !== 'off')

followPages(router)

export function App() {
  // Keep screens in step with the session: a reset link goes to the new
  // password screen; signing out forgets every cached answer.
  useEffect(
    () =>
      onAuthChange((event) => {
        if (event === 'PASSWORD_RECOVERY') {
          void router.navigate({ to: '/new-password', replace: true })
        } else if (event === 'SIGNED_OUT') {
          queryClient.clear()
          void router.navigate({ to: '/sign-in', replace: true })
        } else if (event === 'SIGNED_IN') {
          void router.invalidate()
        }
      }),
    [],
  )

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}
