# lib/

Non-visual helpers shared by features: the API client generated from
`api/openapi.yaml`, money and date formatting, the Supabase client, and
`storage/` (the only code allowed to touch browser storage).

Imports nothing from `features/`, `ds/` or `app/`.

`money/`: `parseCents(text)` (typed amount to integer cents, or null),
`formatCents(cents, { cents: 'auto' | 'always', signed })`,
`formatDollars(dollars)` for the API's pre-rounded whole dollars, and
`centsToInput(cents)`. No floats and no money math; tests run with
`npm run test:unit`.

`words/`: `namesList`, `targetName`, `shortName`, wording shared by Add
funds and Deduct. `dates/`: `dueLabel`, `byLabel`, `weekdayOf`.

`paid/`: `useMarkPaid`, one way to mark a bill paid from any screen, with its
undo toast. `sheets/`: `openMoneySheet`, for sheets more than one feature
opens; `app/MoneySheets` shows them. `toast/`: the undo toast's hand-off.

`repeats/`: how often a bill can repeat, the picks and the API's way of saying them.

`nav/`: `useGoBack`, back to the screen this one was opened from, or Home.
`useFlowSteps`, a flow's steps kept in the URL so the phone's back gesture
goes back one step.
`online/`: `useOnline`, and `useOfflineMessage`, a message that clears itself
once the phone is back online.
