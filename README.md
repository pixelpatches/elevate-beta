# Elevate

A calm, playful app for tracking bills and financial goals together.

Architecture decisions live in [docs/adr](docs/adr/README.md).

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
**prod** (branch `main`, after a manual approval). See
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
```

## Ground rules

- Money is **integer cents** (`bigint`, columns end in `_cents`). Never floats.
- Every table has `household_id` and **row level security**.
- Browser clients only read; all writes go through the Go API.
- Colors only through theme tokens (`bg-card`, `text-progress`…), never hex
  codes in components. Themes live in `web/src/index.css`, one block each.
- No secrets in the repo, ever. It's public.
