# Elevate: rules for Claude and other agents

Elevate is a calm, playful PWA for two people tracking bills and money goals
together. Read this before changing anything. Area rules: [web/CLAUDE.md](web/CLAUDE.md),
[api/CLAUDE.md](api/CLAUDE.md). Why things are the way they are: [docs/adr](docs/adr/README.md).

## Branches: everything goes into `staging`

- Open every pull request against **`staging`**. Never target `main`.
- The only PR into `main` is the `staging` → `main` promotion, which Valmé
  opens or asks for, and which waits for her approval before prod deploys.
- Never push to `staging` or `main` directly.

## Stack (exact; don't swap or add without asking)

| Area | Choice |
|---|---|
| Web | Vite 8 + React 19 + TypeScript 7, Tailwind CSS 4, Motion |
| Routing / server data | TanStack Router, TanStack Query (ADR 0009) |
| Design system | `web/src/ds/`, documented in Storybook 11 (the DS site) |
| PWA | `vite-plugin-pwa` (Workbox). No other PWA or service-worker plugin |
| Lint | oxlint, with `eslint-plugin-boundaries` and `eslint-plugin-better-tailwindcss` as JS plugins. Not ESLint (no TypeScript 7 support yet) |
| API | Go (`net/http`, pgx + sqlc), OpenAPI → generated TS client |
| Data / auth | Supabase Postgres (RLS on every table), Supabase Auth, Realtime |
| Hosting / infra | Vercel Hobby, Terraform (HCP), GitHub Actions |

A new dependency needs Valmé's OK first, plus a line in
[docs/adr/CHANGELOG.md](docs/adr/CHANGELOG.md).

## Design system first

- Build UI from `@/ds` only. Never restyle or rebuild something the DS has.
- **If the DS lacks what you need, stop and propose it**: name, purpose,
  props, states, where it's used. After Valmé signs it off, build it in
  `web/src/ds/` with a story and docs page, then use it.
- Every screen is mocked and signed off before it's built. Follow the
  signed-off mocks and the decision log; don't invent copy, colors or flows.
- Colors only through role tokens (`bg-card`, `text-progress`, `bg-funded-tint`).
  No hex codes, no Tailwind palette colors, no arbitrary values (`p-[13px]`).
  Lint and CI fail on all three.
- Accessibility target: **WCAG 2.2 AA**.
- Every design and build follows the Laws of UX and our principles (DS site:
  Foundations → Principles). Spacing and sizes sit on an **8pt grid** (4px
  half steps where needed); lint blocks off-grid steps.
- Always give system feedback (skeletons, button pending state, calm errors,
  empty states). Details in [web/CLAUDE.md](web/CLAUDE.md).

## Protected files (ask first)

Paths in [.github/protected-paths.txt](.github/protected-paths.txt) (PWA
config, `index.html`, `public/`, `vercel.json`, the guardrails) change only
with Valmé's OK. CI fails a PR that touches them until she adds the
`protected-approved` label. A Claude Code hook asks before editing them.

## Ground rules

- Money is integer cents everywhere. Money rules live in Go only; the web app
  never calculates money, it formats what the API returns.
- All writes go through the Go API. Browser clients read only.
- No secrets in the repo, ever. It's public. Use fake data in stories, tests
  and screenshots, never Valmé's real bills.
- Every product, design or process decision gets a row in the Elevate
  decision log; stack decisions also get an ADR or a CHANGELOG entry, and
  [docs/adr/STACK.md](docs/adr/STACK.md) is updated to match.
- A PR that adds or changes Storybook includes a short lesson for Valmé
  (what changed and how to try it); she is learning Storybook.

## Before you finish

- Web: `cd web && npm run lint && npm run typecheck && npm run test:contrast && npm run build`
- API: `cd api && gofmt -l . && go vet ./... && go test ./...`
- Re-run only what failed while fixing; CI runs everything on the PR.
