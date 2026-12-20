import { Button, EmptyState } from '@/ds'
import { signOut } from '@/lib/auth'
import { useState } from 'react'

// Placeholder so the router has somewhere to land. The signed-off Home
// replaces it in a later Phase 3 PR. Sign out is here only so the
// sign-in plumbing can be tried on staging.
export function HomeScreen() {
  const [pending, setPending] = useState(false)
  return (
    <main className="flex min-h-dvh flex-col justify-center bg-background p-6 text-foreground">
      <EmptyState
        art="none"
        title="Home"
        action={
          <Button
            variant="secondary"
            pending={pending}
            pendingLabel="Signing out…"
            onClick={() => {
              setPending(true)
              void signOut().finally(() => setPending(false))
            }}
          >
            Sign out
          </Button>
        }
      >
        This screen is on its way.
      </EmptyState>
    </main>
  )
}
