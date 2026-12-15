# 0007. Three environments with manual promotion

- **Status:** Accepted (2026-12-14: repo made public, GitHub required reviewers used)
- **Date:** 2026-12-14
- **Deciders:** Valmé
- **Limits checked:** 2026-12-14

## Context

Valmé wants a dev/staging/prod setup with a manual approval before production, both for safety and as practice. Budget is still $0. Two hard limits shape this:

- **Supabase Free allows 2 active projects.** So at most two *hosted* databases.
- **Vercel Hobby has Production and Preview environments only.** Named custom environments (e.g. `staging`) are Pro/Enterprise. Hobby *does* support a persistent `staging` branch with branch-specific Preview env vars, and "staged production deployments" that wait for a manual Promote. ([Vercel environments](https://vercel.com/docs/deployments/environments))

## Decision

Three environments, all $0. Three is not excessive here: the first one is just your laptop.

| Env | Runs where | Database | Deploys when | Purpose |
|---|---|---|---|---|
| **dev** (local) | Laptop: `go run`, `vite dev` | Supabase CLI local stack (Docker) | On save | Build and break things freely. |
| **staging** | Vercel Preview, branch `staging`, branch-scoped env vars | Supabase project `elevate-staging` | Merge to `staging` | Test real deploys and migrations with fake data. |
| **prod** | Vercel Production, branch `main` | Supabase project `elevate-prod` | Merge to `main` **+ manual approval** | What you and your partner use. |

PR preview deployments (any other branch) also use the staging database.

### Promotion flow

```
feature branch --PR + CI--> staging --PR + CI + approval--> main (prod)
```

1. Open a PR into `staging`. CI runs (tests, lint, `terraform plan`).
2. Merge. Vercel deploys staging; a workflow applies DB migrations to `elevate-staging`.
3. Open a PR `staging` → `main`. CI runs again, including `terraform plan` for prod.
4. **Approval gate**, then merge. Migrations apply to `elevate-prod`, then the app is promoted.

Migrations run **before** the app is promoted and must be backward-compatible (expand, then contract), so the old app version keeps working during deploy.

### Approval gate (depends on repo visibility)

On GitHub Free, **required reviewers, environment secrets and branch protection work only on public repos** ([GitHub docs](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)).

- **Public repo (chosen 2026-12-14):** a GitHub Environment `production` with Valmé as required reviewer. The prod deploy job pauses until approved in the Actions UI. Closest match to a CodePipeline manual approval action.
- **Private repo:** no enforced GitHub gate. Approval is merging the `staging`→`main` PR plus Vercel's **staged production deployment** (auto-assign of production domains off; click Promote after checking the build). Works, but nothing stops a direct push to `main`.

## Consequences

- + Real promotion practice with no cost.
- + Prod data never touched by tests.
- − Supabase's 2 free projects are both used; no room for another hosted environment.
- − Staging Supabase project may pause after a week without use; the weekly keep-alive job from 0006 covers both.
- − Env vars live per environment in Vercel and GitHub; Terraform (0008) keeps them consistent.

## Revisit when

We need a third hosted environment (needs Supabase Pro or a different DB host), or Vercel Pro for named custom environments.
