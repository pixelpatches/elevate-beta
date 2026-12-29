# Elevate

A calm, playful app for tracking bills and financial goals together.

Architecture decisions live in [docs/adr](docs/adr/README.md). Rules for
Claude and other agents (and a good summary for people): [CLAUDE.md](CLAUDE.md).

## Repo layout

| Folder | What | Stack |
|---|---|---|
| [`web/`](web) | The app people use | Vite + React + TypeScript + Tailwind |
| [`api/`](api) | Business rules and money logic | Go (`net/http`) |
| [`supabase/`](supabase) | Database schema (migrations) and pgTAP tests | Postgres on Supabase |
| [`infra/`](infra) | Vercel, Supabase and GitHub setup | Terraform, state in HCP Terraform |
| [`.github/workflows/`](.github/workflows) | CI and deploys | GitHub Actions |
| [`vercel.json`](vercel.json) | Routes `/api/*` to Go, everything else to the web app | Vercel Services |

Environments: **local dev** (your laptop), **staging** (branch `staging`),
**prod** (branch `main`, after a manual approval). **Every pull request
targets `staging`**; only the `staging` → `main` promotion targets `main`. See
[infra/README.md](infra/README.md) for how a change gets to prod and the
one-time setup.

## Run it locally

```sh
# API on :8080
cd api && go run ./cmd/api

# Web app on :5173 (proxies /api to :8080)
cd web && npm install && npm run dev

# Local database (needs Docker): Postgres + Auth + Studio, migrations applied
supabase start
supabase test db                     # RLS and money-type tests

# API against the local stack (keys from `supabase status`)
cd api && DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54322/postgres \
  SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_JWT_SECRET=<jwt secret> go run ./cmd/api

# API tests; database tests run when TEST_DATABASE_URL points at any Postgres
cd api && TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54322/postgres go test ./...

# After changing a query in api/internal/store/queries or a migration
cd api && sqlc generate
```

The money rules (splitting, catch-up, surplus, pace, Home) are written up in
[docs/money-rules.md](docs/money-rules.md); the routes are in
[api/openapi.yaml](api/openapi.yaml).

## Ground rules

- Money is **integer cents** (`bigint`, columns end in `_cents`). Never floats.
- Every table has `household_id` and **row level security**.
- Browser clients only read; all writes go through the Go API.
- Colors only through theme tokens (`bg-card`, `text-progress`…), never hex
  codes in components. Themes live in `web/src/index.css`, one block each.
  Lint and CI enforce it.
- UI comes from the design system in `web/src/ds/` (Storybook is its site).
  Missing a component? Propose it; don't build a one-off.
- Accessibility: WCAG 2.2 AA.
- Files in `.github/protected-paths.txt` need the `protected-approved` label.
- No secrets in the repo, ever. It's public.
