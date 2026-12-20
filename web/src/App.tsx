import { useEffect, useState } from 'react'

type Health = { status: string; version: string }

// Placeholder shell for Phase 0: proves the frontend builds and can reach the
// Go API on the same origin. Real screens start in Phase 3.
export default function App() {
  const [health, setHealth] = useState<Health | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    fetch('/api/health')
      .then((res) => (res.ok ? (res.json() as Promise<Health>) : Promise.reject(res)))
      .then(setHealth)
      .catch(() => setFailed(true))
  }, [])

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-background text-foreground">
      <h1 className="font-display text-step font-semibold tracking-tight">Elevate</h1>
      <p className="text-muted-foreground">
        {health
          ? `API is up (${health.version.slice(0, 7)})`
          : failed
            ? 'API is not reachable yet'
            : 'Checking the API…'}
      </p>
    </main>
  )
}
