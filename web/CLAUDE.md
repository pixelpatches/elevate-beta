# web/: rules for the app

Root rules in [../CLAUDE.md](../CLAUDE.md) apply too.

## Folders (lint-enforced by `.oxlintrc.json`)

```
src/
  app/        start-up, router, app shell, bottom bar, pwa/
  features/   one folder per flow: auth, setup, home, add-funds, deduct, targets, accounts, settings
  ds/         design system (Storybook documents it)
  lib/        API client, money/date formatting, Supabase client, storage/
```

- Features never import each other. Shared visual → `ds/`; shared logic → `lib/`.
- Outside code imports a feature or the DS through its `index.ts` only (`@/ds`).
- `ds/` and `lib/` import nothing from `features/` or `app/`.
- UI libraries (Radix, Base UI, sheets) are imported only inside `ds/`.
- Each folder's README has the details.

## Mobile layout

- Page height: `min-h-dvh`, never `100vh` or `h-screen`. Let the page scroll;
  avoid fixed-height scroll boxes.
- On-screen keyboard: phones draw it over the page. Build full pages and
  sheets from `PagedForm`, `Screen` or `BottomSheet`, which keep the CTA just
  above the keyboard (`useKeyboardInset`). Don't hand-roll it per screen.
- Safe areas: the app shell and bottom bar pad with
  `max(env(safe-area-inset-*), 12px)`. Screens don't add their own. Needs
  `viewport-fit=cover` in `index.html` (not there yet; it lands with the app
  shell, as `index.html` is protected).
- 8pt grid: whole Tailwind steps only (`gap-2` = 8px; odd steps are 4px
  half steps). No `gap-1.5`-style fractions except `0.5` for hairlines.
- Touch targets at least 44 x 44px; bottom-bar buttons 48px. Small icons get
  an invisible 44px hit area. DS components own this.
- Inputs use 16px text or larger (iPhone zooms on smaller).
- Bottom bar (Add, Deduct, Menu): fixed and always visible on top-level
  screens; content scrolls behind it; pages get bottom padding of bar height +
  safe area, and `scroll-padding-bottom` so focus is never hidden under it
  (WCAG 2.4.11). Hidden inside flows (they have their own CTA footer) and
  while the keyboard is open.
- Every animation has a Reduce Motion version (fade or none).

## System feedback (every screen, every action)

Something always answers the user: loading, working, done, or what went wrong.
Built from DS pieces (`Skeleton`, button pending state, `Toast`, `InlineMessage`,
`EmptyState`), never ad hoc.

- **Loading content**: skeletons shaped like the real layout, so nothing
  jumps when data arrives. Show them only after ~300ms so fast loads don't
  flash. No full-screen spinners. Shimmer stops under Reduce Motion.
- **Working on an action**: the button that started it shows its own pending
  state (`aria-busy`) and stays disabled only while its own request runs.
  Money changes are confirmed after the API says OK, not faked in advance.
- **Done**: the signed-off confirm (label morphs into a check, then Home with
  the undo toast).
- **Errors**: plain, calm words that say what happened and what to do, with a
  Retry where it helps. Attention color plus an icon, never red. Field
  problems sit next to the field. Offline gets one quiet banner.
- **Empty**: every list has a designed empty state.
- **Screen readers**: toasts and status lines use a polite live region
  (WCAG 4.1.3 Status Messages).
- **Page changes**: `app/pageChange.ts` titles every page and moves focus to its
  `h1`. A new route needs one `h1` and a name in that file.

## Data

- Server data: TanStack Query hooks in each feature's `hooks/`, calling the
  generated client in `lib/`. No hand-written `fetch` in components.
- No `localStorage`/`sessionStorage` (lint blocks it). Small prefs only, via
  `lib/storage`. supabase-js manages its own session storage; leave it.
- No money math. Format with `lib/money` (targets round up, saved amounts
  round down, exact cents only on Target details).

## PWA (vite-plugin-pwa)

- Service worker off in dev (plugin default). Test with `npm run build && npm run preview`.
- Precache the app shell only (hashed JS/CSS, fonts, icons).
- `/api/*` and Supabase are **NetworkOnly**. Never cache money data in the
  service worker; no `CacheFirst` on GET requests.
- `navigateFallback: index.html`, with `/api` on the deny list.
- Updates: show a calm "New version ready" toast; apply on next launch. Never
  reload during a flow.
- Offline: read-only, clearly labeled. Money changes need a connection; no
  offline write queue.
- `index.html`: status bar `black-translucent`, `theme-color` `#111318`,
  180px `apple-touch-icon`. Manifest lives in the plugin config
  (`id`, `start_url`, `display: standalone`, 192/512 + maskable icons,
  background and theme `#111318`).
- `sw.js` and the manifest are served with `Cache-Control: no-cache` (vercel.json).
- Service worker code lives only in `src/app/pwa/` (lint blocks
  `navigator.serviceWorker` elsewhere).
