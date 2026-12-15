# Elevate: current tech stack

_Last updated: 2026-12-14. Update this file whenever [CHANGELOG.md](CHANGELOG.md) gets an entry that changes the stack._

| Layer | Choice | Status | ADR |
|---|---|---|---|
| Backend language | **Go** (standard `net/http`, optional `chi`) | Accepted | [0003](0003-go-backend.md) |
| DB access | `pgx` + `sqlc` (SQL first, no ORM); money in integer cents | Accepted | [0003](0003-go-backend.md) |
| API contract | OpenAPI spec → generated TypeScript client | Accepted | [0003](0003-go-backend.md) |
| Database | Supabase Postgres (Free), RLS on every table | Accepted | [0003](0003-go-backend.md) |
| Auth | Supabase Auth; Go verifies the JWT | Accepted | [0003](0003-go-backend.md) |
| Live sync | Supabase Realtime (frontend subscribes directly) | Accepted | [0003](0003-go-backend.md) |
| Migrations | Supabase CLI, plain SQL in `/supabase/migrations` | Accepted | [0003](0003-go-backend.md) |
| Frontend language | TypeScript | Accepted | [0004](0004-frontend.md) |
| UI framework | React, via **Vite SPA** (React Router or TanStack Router) | Accepted | [0004](0004-frontend.md) |
| Styling | Tailwind CSS, dark mode first | Accepted | [0004](0004-frontend.md) |
| Motion | Motion (formerly Framer Motion) | Accepted | [0004](0004-frontend.md) |
| App shell | PWA (install to home screen) | Accepted | [0004](0004-frontend.md) |
| Hosting: frontend | Vercel Hobby (static) | Accepted | [0005](0005-hosting-zero-budget.md) |
| Hosting: Go API | **Vercel Go runtime (Beta)**, fallback Cloud Run | Accepted | [0005](0005-hosting-zero-budget.md) |
| CI | GitHub Actions, Linux runners, path-filtered | Accepted | [0006](0006-ci.md) |
| Repo visibility | **Public** (for free approval gates) | Accepted | [0007](0007-environments-and-promotion.md) |
| Environments | dev (local) / staging / prod, manual promotion to prod (GitHub required reviewer) | Accepted | [0007](0007-environments-and-promotion.md) |
| Infrastructure as code | Terraform (Vercel, Supabase, GitHub providers), state in HCP Terraform Free | Accepted | [0008](0008-terraform.md) | [0006](0006-ci.md) |
| Budget | $0/month | Constraint | — |
