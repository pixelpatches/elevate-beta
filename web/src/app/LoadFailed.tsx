import { useRouter } from '@tanstack/react-router'
import { InlineMessage } from '@/ds'

// A guard couldn't reach the API (offline, or the server hiccuped). Same calm
// words as the signed-off "couldn't load" message, with a retry.
export function LoadFailed() {
  const router = useRouter()
  return (
    <main className="flex min-h-dvh flex-col justify-center bg-background p-6 text-foreground">
      <InlineMessage
        tone="attention"
        title="We couldn’t load Elevate."
        action={{ label: 'Try again', icon: 'refresh', onClick: () => void router.invalidate() }}
      >
        Your money is safe; this is just the connection.
      </InlineMessage>
    </main>
  )
}
