import { EmptyState } from '@/ds'

// Placeholder so the router has somewhere to land. The signed-off screen
// replaces it in a later Phase 3 PR.
export function NewPasswordScreen() {
  return (
    <main className="flex min-h-dvh flex-col justify-center bg-background p-6 text-foreground">
      <EmptyState art="none" title="New password">
        This screen is on its way.
      </EmptyState>
    </main>
  )
}
