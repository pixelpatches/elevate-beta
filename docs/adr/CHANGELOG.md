# Architecture change log

Newest first. One entry per change: **date, what changed, why, link to ADR.** Small changes (e.g. swapping a library) can be logged here without a full ADR.

## 2026-12-28

- **A public assistant demo, with no sign-in and no database.** `/agent-demo` in the web app, and `/api/demo/assistant/{look,propose,preview}` in the Go API. They are the only routes besides `/api/health` that need no token. The household is made up and fixed in code (`api/internal/assistant`), nothing is stored, and each request carries the moves approved so far, which Go checks again with the app's own money rules. Why: the case study needs something anyone can try, without real data or a test login. No new dependency. Valmé approved the public demo (2026-12-28). ([0003](0003-go-backend.md))
- **The same demo as a connector for Claude (MCP), written without an SDK.** `POST /api/demo/mcp` in the Go API speaks the Model Context Protocol, so an AI can look at the made-up targets and suggest a move. Its card is `web/src/features/agent-demo/claude`, built from the DS by a second Vite config (`web/vite.agent-card.config.ts`) into `dist/agent-card/` on every `npm run build`. Approving is a tool only the card may call, so the yes comes from a person. Nothing is stored: each approval gives the chat a receipt that Go checks again on every call. Receipts aren't signed, which is only OK because the money is made up; real accounts would need a sign-in and a saved record. Why: the case study should show a real AI using the design system. No new dependency. Valmé approved connecting it to Claude (2026-12-28). ([0003](0003-go-backend.md), [0009](0009-frontend-architecture-and-design-system.md))

## 2026-12-24

- **Instrument Sans replaces Inter.** Dependency `@fontsource-variable/instrument-sans` 5.3 (OFL-1.1, free) added, `@fontsource-variable/inter` removed. Space Grotesk stays for headings and big numbers. Why: it has more character and sits closer to Space Grotesk. Its small letters are lower than Inter's, so the text sizes went up to match (14, 16, 17, 20, 24) and words get 8% more space. Approved by Valmé (2026-12-24). ([0009](0009-frontend-architecture-and-design-system.md))

## 2026-12-23

- **Fonts bundled with the app.** Dependencies `@fontsource-variable/inter` 5.3 and `@fontsource-variable/space-grotesk` 5.3 (both OFL-1.1, free), imported in `web/src/index.css`. Why: only Storybook loaded the fonts, from Google Fonts, so phones showed their own font. Self-hosting needs no outside request and will work offline. Storybook now uses the same files. Approved by Valmé (2026-12-23). ([0009](0009-frontend-architecture-and-design-system.md))

## 2026-12-20

- **Supabase Auth settings in Terraform.** `supabase_settings` per environment: public sign-ups off (one shared login, made by hand), reset links last one hour, and links may only return to that environment's app (staging also allows PR previews and `localhost:5173`). Needs the Supabase token's Auth config read/write scope. ([0008](0008-terraform.md))
- **App plumbing for Phase 3: router, server data, session, typed API client.** Dependencies `@tanstack/react-router` 1.171, `@tanstack/react-query` 5.108 (already accepted in 0009), `@supabase/supabase-js` 2.120 (Supabase Auth in the browser), `openapi-fetch` 0.17 and dev `openapi-typescript` 7.13 (the typed client generated from `api/openapi.yaml`; CI checks `web/src/lib/api/schema.d.ts` is current). Routes are code-based, so `vite.config.ts` (protected) is unchanged. Auth uses the implicit flow, not PKCE, so a reset link asked for in the installed app still works when it opens in Safari. `openapi-typescript` declares TypeScript 5 as a peer; an npm `overrides` entry points it at our TypeScript. New packages approved by Valmé (2026-12-20). ([0003](0003-go-backend.md), [0009](0009-frontend-architecture-and-design-system.md))
- **Storybook 11 set up as the DS site.** Dev dependencies `storybook`, `@storybook/react-vite`, `@storybook/addon-docs`, `@storybook/addon-a11y`, `@storybook/addon-mcp` (all 11.0.7). A separate Vercel project `elevate-ds` (Terraform, `envs/shared`) builds it from `staging`. Tokens are also exported as W3C DTCG `web/ds-site/tokens.json` (generated from `index.css`, checked in CI), plus `llms.txt`. Type scale and easing tokens added; Tailwind's default type sizes removed. Lint enforces the 8pt grid (Valmé, 2026-12-20). ([0009](0009-frontend-architecture-and-design-system.md))
- **Frontend architecture, design system and guardrails.** Feature-based folders; Storybook 11 is the whole DS site (agent-ready, WCAG 2.2 AA); lint via oxlint with `eslint-plugin-boundaries` and `eslint-plugin-better-tailwindcss` (ESLint's TS parser doesn't support TypeScript 7); Tailwind palette removed; CI blocks hex codes and unapproved changes to protected files; `vite-plugin-pwa` rules. Also accepted: TanStack Router + TanStack Query, the fixed bottom bar, the update toast and read-only offline. Why: make "use the DS, keep folders clean" automatic before Phase 3 builds screens. ([0009](0009-frontend-architecture-and-design-system.md))
- **All PRs target `staging`; `staging` becomes the default branch.** Only the `staging` → `main` promotion targets `main`. Dependabot targets `staging` too. Why: Valmé's standing rule. ([0007](0007-environments-and-promotion.md), [0009](0009-frontend-architecture-and-design-system.md))

## 2026-12-18

- **Phase 0 foundations built.** Monorepo (`web/`, `api/`, `supabase/`, `infra/`), Terraform for both Supabase projects, the Vercel project and GitHub environments, CI/plan/deploy workflows, first migration. Small deviations, recorded here rather than in new ADRs: Terraform gets a third workspace, `envs/shared`, for things that exist once (the Vercel project, branch rules); the Go API and web app deploy as two **Vercel Services** in one project (`vercel.json`); browser clients get read-only RLS policies, with all writes through Go. ([0005](0005-hosting-zero-budget.md), [0007](0007-environments-and-promotion.md), [0008](0008-terraform.md))
- **ADR 0006 text aligned with the public repo.** Why: the visibility section still read "private (chosen)" after the switch on 2026-12-14. No decision changed. ([0006](0006-ci.md))

## 2026-12-14

- **Repo made public; environments (0007) and Terraform (0008) accepted.** Why: on GitHub Free, required reviewers, environment secrets and branch protection only work on public repos; the code holds no secrets. Also makes CI minutes unmetered. ([0006](0006-ci.md), [0007](0007-environments-and-promotion.md), [0008](0008-terraform.md))
- **Proposed: three environments (local dev, staging, prod) with manual promotion.** Why: safer releases and practice; fits Supabase's 2 free projects because dev runs locally. ([0007](0007-environments-and-promotion.md))
- **Proposed: Terraform for Vercel, Supabase and GitHub config.** Why: Valmé wants Terraform practice, and two hosted environments make shared config worth codifying. ([0008](0008-terraform.md))
- **Reopened: repo visibility.** Why: GitHub Free only offers required reviewers, environment secrets and branch protection on public repos. ([0006](0006-ci.md), [0007](0007-environments-and-promotion.md))
- **Frontend: Vite + React SPA accepted** (not Next.js). Why: Go does the server work, so a static client app is simpler and free to host. ([0004](0004-frontend.md))
- **Hosting: Vercel accepted for frontend and Go API.** Why: $0 with no card, one platform. Recorded the real limits (Go runtime Beta, Hobby caps, non-commercial, no long-lived connections). ([0005](0005-hosting-zero-budget.md))
- **CI: GitHub Actions accepted, repo stays private.** Why: free within ~2,000 Linux min/month, and Valmé wants to learn Actions coming from AWS CodePipeline. ([0006](0006-ci.md))

## 2026-12-13

- **Started the ADR log.** Created `docs/adr/` with index, template, STACK.md and this log. Why: keep the reasons behind stack choices findable for the life of the project. ([0001](0001-record-architecture-decisions.md))
- **Backend moved from Next.js (TypeScript) to Go.** Why: Valmé's choice; Go gives simple explicit code, fast cold starts and tiny memory use on free tiers, and a typed home for the money rules. Supabase is kept for Postgres, Auth and Realtime. ([0003](0003-go-backend.md), supersedes backend part of [0002](0002-initial-stack-nextjs-supabase.md))
- **Proposed: frontend as a Vite + React SPA instead of Next.js.** Why: with Go doing server work, Next.js's server features would duplicate it. Awaiting Valmé's choice. ([0004](0004-frontend.md))
- **Proposed: host frontend and Go API on Vercel Hobby, fallback Google Cloud Run.** Why: $0 with no card, one platform, fast cold starts; Render-style sleeping hosts are too slow to wake for the UX. Awaiting Valmé's choice. ([0005](0005-hosting-zero-budget.md))
- **Proposed: CI on GitHub Actions.** Why: free (public) or ~2,000 Linux min/month included (private); no extra account. Awaiting repo visibility choice. ([0006](0006-ci.md))

## 2026-12-02

- **Initial stack proposed:** Next.js + TypeScript + Tailwind + Supabase (RLS, Realtime) + Framer Motion, PWA, on Vercel. Why: one language end to end, all free tiers. Recorded retroactively. ([0002](0002-initial-stack-nextjs-supabase.md))
