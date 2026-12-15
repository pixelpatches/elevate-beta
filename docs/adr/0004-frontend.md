# 0004. Frontend: React + TypeScript + Tailwind + Motion, as a PWA

- **Status:** Accepted (2026-12-14: Vite + React SPA chosen)
- **Date:** 2026-12-13, accepted 2026-12-14
- **Deciders:** Valmé

## Context

With the backend in Go (0003), the frontend no longer has to run server code. It still needs: dark mode, playful + calm look, lots of microinteractions, multi-step paged forms, installable on phones (PWA), and live updates from Supabase Realtime.

## What's settled

- **TypeScript**: catches mistakes in UI state and API calls; the API client is generated from OpenAPI (0003).
- **React**: needed for **Motion** (formerly Framer Motion), which is the best fit for the gauges, celebrations and page-to-page form transitions the UX calls for.
- **Tailwind CSS**: fast to build a consistent dark theme with design tokens; no runtime cost.
- **PWA**: install to home screen on both phones; no app-store cost.
- **supabase-js** in the browser for login and Realtime subscriptions only.

## Open choice: which React setup

| | **A. Vite + React SPA** (recommended) | **B. Next.js** |
|---|---|---|
| Fit with a Go backend | Pure static site that calls the Go API. Clean split. | Its server features (route handlers, server actions, SSR) mostly duplicate what Go now does. |
| Hosting | Static files: free almost anywhere (Vercel, Cloudflare Pages, Netlify). | Best on Vercel; uses Vercel function invocations for SSR. |
| Complexity | Lower: one mental model (client app + API). | Higher: server vs client components, caching rules. |
| SEO / first paint | Not needed: private, logged-in app. | Better, but irrelevant here. |
| PWA | `vite-plugin-pwa` is mature and simple. | Works, with more setup. |

**Decision (2026-12-14): A, Vite + React SPA**, with a router such as TanStack Router or React Router. Revisit only if we ever need public, indexable pages.

## Consequences

- + Frontend deploys as static files; costs nothing and never sleeps.
- + All logic lives in Go; the frontend is purely presentation and interaction.
- − No server-side rendering (not needed for a private app).

## Revisit when

We need public marketing pages, or Motion/React stop meeting the motion needs.
