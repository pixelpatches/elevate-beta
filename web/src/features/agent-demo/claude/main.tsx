// The card Claude shows in a chat. Built on its own by
// vite.agent-card.config.ts; the page around it comes from the Go API
// (cardPage in api/internal/httpapi/demo_mcp.go).
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/index.css'
import { ChatCard } from './ChatCard'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={new QueryClient()}>
      <main className="p-2">
        <ChatCard />
      </main>
    </QueryClientProvider>
  </StrictMode>,
)
