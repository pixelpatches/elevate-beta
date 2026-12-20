# Architecture Decision Records (ADRs)

This folder is the single place to look up **what Elevate is built with, and why**.

- **[STACK.md](STACK.md)**: the current tech stack at a glance (always kept up to date).
- **[CHANGELOG.md](CHANGELOG.md)**: the running log of every architecture change, newest first, with date and reason.
- **Numbered ADRs** (below): one file per decision. Once accepted, an ADR is never rewritten. A later ADR *supersedes* it instead, so the history of our thinking stays readable.

## Index

| # | Title | Status | Date |
|---|-------|--------|------|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted | 2026-12-13 |
| [0002](0002-initial-stack-nextjs-supabase.md) | Initial stack: Next.js + TypeScript + Supabase on Vercel | Superseded by 0003 | 2026-12-02 |
| [0003](0003-go-backend.md) | Backend in Go; Supabase kept for Postgres, Auth and Realtime | Accepted | 2026-12-13 |
| [0004](0004-frontend.md) | Frontend: Vite + React + TypeScript + Tailwind + Motion, as a PWA | Accepted | 2026-12-14 |
| [0005](0005-hosting-zero-budget.md) | Hosting on a $0 budget | Accepted | 2026-12-14 |
| [0006](0006-ci.md) | CI: GitHub Actions | Accepted (repo public, 2026-12-14) | 2026-12-14 |
| [0007](0007-environments-and-promotion.md) | Three environments with manual promotion | Accepted | 2026-12-14 |
| [0008](0008-terraform.md) | Terraform for platform configuration | Accepted | 2026-12-14 |
| [0009](0009-frontend-architecture-and-design-system.md) | Frontend architecture, design system and guardrails | Accepted in part (router, data library proposed) | 2026-12-20 |

## Statuses

- **Proposed**: written up, waiting on a decision from Valmé.
- **Accepted**: in force.
- **Superseded by NNNN**: replaced; kept for history.
- **Deprecated**: no longer relevant, not replaced.

## How to add or change a decision

1. Copy [template.md](template.md) to the next number, e.g. `0007-short-title.md`.
2. Fill in Context, Decision, Consequences. Keep it short; link out for detail.
3. If it replaces an older ADR, set the old one's status to `Superseded by 0007` (the only edit allowed to an accepted ADR).
4. Update [STACK.md](STACK.md) if the stack changed.
5. Add a dated entry to the top of [CHANGELOG.md](CHANGELOG.md).
6. Add a row to the index above.
