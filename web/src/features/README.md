# features/

One folder per user flow, named in the product's words:
`auth`, `setup`, `home`, `add-funds`, `deduct`, `targets`, `accounts`, `cover`,
`insights`, `agent-demo` (public, made-up numbers; its
`claude/` folder is the same card inside an AI chat).

```
features/<name>/
  routes/      screens the router shows
  components/  pieces only this feature uses (built from the DS)
  hooks/       TanStack Query hooks around the API client
  index.ts     the only file other code may import
```

Rules (lint-enforced):

- A feature never imports another feature. If two features need the same
  thing, it moves to `ds/` (visual) or `lib/` (logic).
- Features build UI from `@/ds` only. No raw UI libraries, no hex codes, no
  arbitrary Tailwind values. Missing a component? Propose it for the DS.
- No money math. The Go API computes; features format with `lib/money`.
