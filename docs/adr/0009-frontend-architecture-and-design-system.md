# 0009. Frontend architecture, design system and guardrails

- **Status:** Accepted (2026-12-19)
- **Date:** 2026-12-20
- **Deciders:** Valmé

## Context

Before Phase 3 builds real screens, Valmé asked for: modular, feature-based
code; a design system (DS) built and documented like industry ones, that
agents can read; Storybook (and lessons in using it); the build to use the DS
and tokens instead of rebuilding things; mobile-safe layout rules; and
deterministic guardrails for Claude and for the PWA. Advice and options:
"Elevate build guardrails and design system advice" (Claude Doc).

## Decision

**Accepted (Valmé, 2026-12-19):**

1. **Feature-based folders** in `web/src`: `app/`, `features/<flow>/`, `ds/`,
   `lib/`. No `components/` folder; shared UI is the DS. Features never import
   each other; outside code uses a feature's or the DS's `index.ts` only.
2. **Storybook 11 is the whole DS site**: branded, with Getting started,
   Foundations, Components, Patterns, Governance and Changelog pages next to
   the live stories (option A; a separate docs site was option B). Hosted as
   its own Vercel project. Each Storybook PR includes a short lesson for Valmé.
3. **Agent-ready DS**: Storybook MCP addon, W3C DTCG `tokens.json` generated
   from the theme CSS, the same headings on every component page, typed props
   with descriptions and a status, `llms.txt`.
4. **WCAG 2.2 AA** for the DS and the app.
5. **Everything merges into `staging`**; only the `staging` → `main`
   promotion targets `main`. `staging` becomes the default branch.

**Accepted with this ADR's PR (guardrails, review in the PR):**

6. **Lint through oxlint, not ESLint.** typescript-eslint 8.76 supports
   TypeScript up to 6.0 and we're on 7. oxlint loads `eslint-plugin-boundaries`
   (folder rules) and `eslint-plugin-better-tailwindcss` (unknown classes,
   arbitrary values) as JS plugins. That layer is alpha; fallback is
   dependency-cruiser in CI.
7. **Tokens only**: Tailwind's default palette is removed (`--color-*: initial`),
   arbitrary values fail lint, and CI fails on hex codes outside `index.css`.
8. **Protected files** (`.github/protected-paths.txt`) need the
   `protected-approved` label; a Claude Code hook asks before editing them.
9. **PWA via vite-plugin-pwa**: shell precache only, `/api` NetworkOnly, no
   service worker in dev, update toast that never reloads mid-flow, offline
   read-only.
10. **No raw browser storage**: `localStorage` only through `lib/storage` for
    small prefs.

**Accepted (Valmé, 2026-12-19, after the guardrails PR opened):**

11. **TanStack Router** (typed routes and URL params) over React Router, which
    ADR 0004 left open.
12. **TanStack Query** for all API data and Realtime refreshes.
13. **Fixed bottom bar** (Add, Deduct, Menu): always visible on top-level
    screens, mostly opaque with content scrolling behind, page padded so the
    last card clears it, hidden inside flows and while the keyboard is open.
    Its final look is confirmed on the Home mocks before it's built.
14. **App updates**: a calm "New version ready" toast; the update applies on
    the next launch, never in the middle of a flow.
15. **Offline is read-only**: last-known data, clearly labeled; adding or
    deducting money needs a connection (no offline write queue).

## Consequences

- + Architecture and token rules fail CI instead of relying on memory.
- + One DS site; guidance can't drift from the components; agents read it.
- − oxlint JS plugins are alpha; a breaking oxlint release could need the
  dependency-cruiser fallback.
- − Storybook adds dev dependencies and a minute or two of CI on web changes.

## Revisit when

typescript-eslint supports TypeScript 7 (ESLint becomes an option again), a
second app wants the DS (move it to its own package), or Storybook stops
covering a DS-site need (move docs to a separate site; MDX carries over).
