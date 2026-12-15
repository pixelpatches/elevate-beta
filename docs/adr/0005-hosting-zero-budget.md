# 0005. Hosting on a $0 budget

- **Status:** Accepted (2026-12-14: Vercel for frontend and Go API)
- **Date:** 2026-12-13, accepted 2026-12-14
- **Deciders:** Valmé
- **Pricing checked:** 2026-12-13 (free tiers change often; re-check before relying on a number)

## Context

Three things need a home: the static frontend (0004), the Go API (0003), and Postgres/Auth/Realtime (Supabase). Two users, low traffic, budget $0, and the UX can't tolerate a long "waking up" spinner (ADHD-friendly = instant feedback).

## Supabase (Free plan) — stays

Per [supabase.com/docs/pricing](https://supabase.com/docs/pricing): 2 active projects, 500 MB database, 50,000 monthly active users, 5 GB egress, Realtime with 200 concurrent connections and 2 million messages/month, 1 GB file storage.

**Watch out:** "Free projects are paused after 1 week of inactivity." Daily use by two people keeps it awake; if we take a break, a scheduled CI job can ping it (see 0006). 500 MB is far more than two people's bills and income rows will use.

## Frontend — static hosting

Free on Vercel Hobby, Cloudflare Pages or Netlify. Default: **same place as the Go API** so there's one dashboard.

## Go API — options

| Option | Cost / card | Cold start / sleep | Notes |
|---|---|---|---|
| **A. Vercel, Go runtime** (recommended) | $0, no card | Fast Go cold starts; functions idle for 2+ weeks are archived and the first call after that is ≥1 s slower | Go runtime is **Beta**. Runs a full `net/http` server (chi/gin OK) from `cmd/api/main.go`; Vercel **Services** can deploy it alongside the frontend in one project. Hobby: 1M function invocations, 4 CPU-hours, 100 GB transfer/month; **personal, non-commercial use only**; no overage billing, features pause instead. |
| **B. Google Cloud Run** | Always-free tier (2M requests, 180,000 vCPU-s, 360,000 GB-s per month) but **needs a card** | Scales to zero; Go starts fast | Standard container, most portable. A budget alert does **not** stop spending, so a runaway bug could cost money. |
| C. Render free web service | $0, no card to start | **Sleeps after 15 min idle, ~1 min to wake** | Too slow for the UX; Render itself says not for production. |
| D. Fly.io | $5/month allowance **with a card** | Can stay awake | Going over $5 bills the whole month. |
| E. Koyeb free instance | Not verified for this ADR | Scale-to-zero | Check current terms before choosing. |

Sources: [Vercel Go runtime](https://vercel.com/docs/functions/runtimes/go), [Vercel runtimes](https://vercel.com/docs/functions/runtimes), [free tier comparison, Dec 2026](https://flaviocopes.com/hosting-free-tiers/).

### Decision (2026-12-14): A, Vercel for both frontend and Go API

- No card, so nothing can surprise-bill.
- One platform, preview deployments for every PR, and limits far above two users' traffic.
- Same origin for frontend and API means no CORS setup.

**Limits that do apply** (Valmé asked for Go "with no limitations"; these are the real ones, none expected to matter for two users):

- The Go runtime is **Beta**: behaviour or terms can change, and support is lighter than for Node.js.
- **Hobby plan caps**: 1M function invocations, 4 CPU-hours and 100 GB transfer per month. No surprise bills; over the cap, features pause.
- **Personal, non-commercial use only** on Hobby.
- **Cold starts**: Go starts fast, but a function idle for 2+ weeks is archived and the next call is at least 1 s slower.
- **Request-scoped**: functions have a maximum duration, so no long-lived websockets or background workers in Go. Live sync uses Supabase Realtime instead (0003), and scheduled jobs use Vercel Cron or GitHub Actions.
- Not limited: the language itself. Any Go version in `go.mod`, any module (chi, pgx, sqlc output), and a full `net/http` server all work.

**Risks we accept:** Go runtime is Beta; Hobby is for personal non-commercial use (true today; if Elevate ever becomes a product, revisit). Fallback is **B (Cloud Run)**: the Go API is a normal `net/http` server listening on `$PORT`, so it moves with just a Dockerfile.

## Consequences

- Keep the Go server platform-neutral: listen on `$PORT`, read config from env vars, no Vercel-only APIs.
- Use Supabase's pooled connection string (serverless instances open and close often).
- Pick the Vercel function region closest to the Supabase project region.

## Revisit when

Go runtime leaves Beta or changes terms, we hit a Hobby limit, or the app becomes commercial.
