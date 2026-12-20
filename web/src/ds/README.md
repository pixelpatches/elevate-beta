# ds/ — the Elevate design system

Every shared piece of UI lives here, and Storybook is its website
(ADR 0009). Features import from `@/ds` (this folder's `index.ts`) only.

```
ds/
  docs/        site pages: Getting started, Foundations, Governance, Changelog
  tokens/      theme CSS, spacing, radius, type scale, motion, z-index
  primitives/  Text, Icon, Button, IconButton, Stack, Surface
  components/  Chip, AmountField, ProgressBar, Gauge, Blocks, StepDots, BottomSheet, Toast,
               Skeleton, InlineMessage, EmptyState
  patterns/    PagedForm, CtaFooter, PreviewStep, UndoToast, BottomBar
  index.ts     public entry
```

Each component ships with: a story for every state, a docs page with the
same headings (Use when, Don't use when, Anatomy, States, Accessibility,
Related), typed props with a one-line description each, and a status
(proposed, beta, stable).

Rules:

- The DS imports nothing from `features/`, `app/` or `lib/`.
- Colors only through role tokens. Color roles are fixed (see
  `src/index.css`): progress = money made, funded = wins, needed = plan
  marker, attention = due soon or short (never red), info = neutral facts.
- WCAG 2.2 AA: 4.5:1 text contrast, touch targets at least 44 x 44px (48px in
  the bottom bar), visible focus, Reduce Motion fallback for every animation.
- New components are proposed first (name, purpose, props, states, where
  used), mocked and signed off by Valmé, then built here with a story.

Tokens: `src/index.css` is the source of truth (Tailwind reads it).
`npm run tokens` writes `ds-site/tokens.json` (W3C DTCG) from it for agents,
Storybook's theme and design tools; CI fails if it's stale. Site-wide docs
pages (Getting started, Foundations, Governance, Changelog) live in `docs/`.

Run the site: `npm run storybook` (http://localhost:6006; MCP at /mcp).
