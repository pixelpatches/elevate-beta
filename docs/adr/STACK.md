# Elevate: current tech stack

_Last updated: 2026-12-23. Update this file whenever [CHANGELOG.md](CHANGELOG.md) gets an entry that changes the stack._

| Layer | Choice | Status | ADR |
|---|---|---|---|
| Backend language | **Go** (standard `net/http`, optional `chi`) | Accepted | [0003](0003-go-backend.md) |
| DB access | `pgx` + `sqlc` (SQL first, no ORM); money in integer cents | Accepted | [0003](0003-go-backend.md) |
| API contract | OpenAPI spec → generated TypeScript client (`openapi-typescript` + `openapi-fetch`) | Accepted | [0003](0003-go-backend.md) |
| Database | Supabase Postgres (Free), RLS on every table | Accepted | [0003](0003-go-backend.md) |
| Auth | Supabase Auth (`supabase-js` in the browser, implicit flow); Go verifies the JWT | Accepted | [0003](0003-go-backend.md) |
| Live sync | Supabase Realtime (frontend subscribes directly) | Accepted | [0003](0003-go-backend.md) |
| Migrations | Supabase CLI, plain SQL in `/supabase/migrations` | Accepted | [0003](0003-go-backend.md) |
| Frontend language | TypeScript | Accepted | [0004](0004-frontend.md) |
| UI framework | React, via **Vite SPA** | Accepted | [0004](0004-frontend.md) |
| Routing / server data | TanStack Router + TanStack Query | Accepted | [0009](0009-frontend-architecture-and-design-system.md) |
| Design system | `web/src/ds/`, Storybook 11 as the DS site (Vercel project `elevate-ds`), DTCG `tokens.json`, 8pt grid, WCAG 2.2 AA | Accepted | [0009](0009-frontend-architecture-and-design-system.md) |
| Lint | oxlint + `eslint-plugin-boundaries` + `eslint-plugin-better-tailwindcss` (JS plugins) | Accepted | [0009](0009-frontend-architecture-and-design-system.md) |
| Styling | Tailwind CSS, dark mode first | Accepted | [0004](0004-frontend.md) |
| Fonts | Instrument Sans + Space Grotesk, self-hosted via `@fontsource-variable/*` | Accepted | [0009](0009-frontend-architecture-and-design-system.md) |
| Motion | Motion (formerly Framer Motion) | Accepted | [0004](0004-frontend.md) |
| App shell | PWA via `vite-plugin-pwa` (Workbox) | Accepted | [0004](0004-frontend.md), [0009](0009-frontend-architecture-and-design-system.md) |
| Hosting: frontend | Vercel Hobby (static) | Accepted | [0005](0005-hosting-zero-budget.md) |
| Hosting: Go API | **Vercel Go runtime (Beta)**, fallback Cloud Run | Accepted | [0005](0005-hosting-zero-budget.md) |
| CI | GitHub Actions, Linux runners, path-filtered | Accepted | [0006](0006-ci.md) |
| Repo visibility | **Public** (for free approval gates) | Accepted | [0007](0007-environments-and-promotion.md) |
| Environments | dev (local) / staging / prod, manual promotion to prod (GitHub required reviewer) | Accepted | [0007](0007-environments-and-promotion.md) |
| Infrastructure as code | Terraform (Vercel, Supabase, GitHub providers), state in HCP Terraform Free | Accepted | [0008](0008-terraform.md) | [0006](0006-ci.md) |
| Budget | $0/month | Constraint | — |
