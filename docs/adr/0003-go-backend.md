# 0003. Backend in Go; Supabase kept for Postgres, Auth and Realtime

- **Status:** Accepted
- **Date:** 2026-12-13
- **Deciders:** Valmé
- **Supersedes:** backend part of [0002](0002-initial-stack-nextjs-supabase.md)

## Context

Valmé wants the backend written in **Go (Golang)**. The rest of the constraints are unchanged: $0 budget, two users sharing one household, realtime updates between their phones, schema ready for two logins later.

Moving the backend out of Next.js raises three questions this ADR answers: what Go owns, what Supabase still owns, and how the two connect.

## Why Go

- **Simple, explicit code.** Small language, one formatter (`gofmt`), easy to read months later.
- **Single static binary.** Fast cold starts (tens of milliseconds), tiny memory use. This matters on free tiers that sleep or bill by CPU-second.
- **Strong standard library.** `net/http` (with Go 1.22+ method/path routing) covers most API needs without a framework.
- **Good fit for money logic.** Static types and explicit errors suit the bill-splitting, catch-up and allocation rules, which are the heart of the app.
- **Learning goal.** Valmé chose it, which is reason enough for a personal project.

Trade-off: we lose "one language everywhere". The frontend stays TypeScript, so API types must be shared another way (see below).

## Decision

### Responsibility split

| Concern | Owner | Notes |
|---|---|---|
| Database | **Supabase Postgres** | Schema + migrations live in the repo (`supabase/migrations`). |
| Login / sessions | **Supabase Auth** | Frontend signs in with `supabase-js`; it gets a JWT. |
| Business logic + writes | **Go API** | Bill → weekly-target splitting ($400 threshold), catch-up spreading, surplus roll-forward, add/deduct funds, reallocation, account changes. All in Postgres transactions. |
| Reads for screens | **Go API** (default) | Home view, target details, accounts. Keeps pace metrics and countdowns in one place. |
| Live updates between the two phones | **Supabase Realtime** | Frontend subscribes directly (Postgres Changes). RLS limits each user to their household's rows. Go does not have to run websockets. |
| Security backstop | **Postgres RLS** | Enabled on every table even though Go is the main writer, so a leaked anon key can't read another household's data. |

### How Go talks to Supabase

- Go connects to Postgres directly with **`pgx`** through Supabase's **connection pooler** (transaction mode), which suits short-lived serverless instances.
- Go **verifies the Supabase JWT** on every request (Supabase's JWKS / asymmetric signing keys) and reads the user id from it; `household_id` is looked up from that.
- Queries are written in SQL and compiled to typed Go with **`sqlc`** (no ORM). Migrations are plain SQL managed with the Supabase CLI.
- Money is stored as **integer cents** (`bigint`), never floats.

### Sharing types with the TypeScript frontend

Define the API in an **OpenAPI** spec in the repo. Generate the TypeScript client from it (e.g. `openapi-typescript`) and validate Go handlers against it. This replaces the "shared TS types" benefit we gave up.

### Suggested repo layout (monorepo)

```
/api            Go module (cmd/api/main.go, internal/…)
/web            Frontend (see 0004)
/supabase       migrations, seed, config
/docs/adr       these records
/.github        CI workflows
```

## Consequences

- + Core rules are in one typed, testable place, independent of the UI framework.
- + Fast, cheap backend that fits free tiers.
- − Two languages and two build pipelines.
- − Must keep RLS policies and Go authorisation in step (defence in depth, but two places to update).
- − Supabase Edge Functions (Deno/TypeScript) are not used for core logic; we may still use them for small jobs if handy.

## Revisit when

- Realtime needs logic Postgres Changes can't express (then consider Go-side websockets or Supabase Broadcast from Go).
- Free-tier limits of the chosen Go host bite (see 0005).
