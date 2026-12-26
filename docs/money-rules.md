# Money rules (Phase 2)

How the Go API turns bills and deposits into the numbers Home shows. The
code is `api/internal/money` (pure functions, no database), with a
table-driven test for every rule below. If a rule changes, change the test
first.

## Ground rules

- Money is integer cents. Home shows whole dollars: goals, remaining and pace
  round **up**, saved rounds **down**. "Done" is judged on exact cents.
  Once saved reaches its goal it shows the goal's rounded-up number, so a
  funded target never reads "$193 / $194".
- Dates are calendar days in the household's time zone (default from the
  device, one setting for the whole household). Weeks start on Sunday.
- Every target has a due date.
- Every dollar goes to a target. There is no unallocated pool.

## Splitting a bill into targets

- At or under the household threshold ($400): one target, due on the due date.
- Over it: even weekly slices counting back from the due date, one for every
  weekly due date from today on. Each slice is due on the bill's due weekday.
  Leftover cents go on the last slice.
- Under a week of runway: one slice. The preview flags it as `short_runway`
  so the UI can show the amber heads-up.
- "Already set aside" (starting amount) is saved as an add entry noted
  "Starting amount" on slice 1. Surplus rolls forward, so it fills slice 1
  first and then slice 2. It counts toward the actual pace.
- The preview's `head_starts` are the quick picks on that sheet ("2 slices ·
  $1,572"): the first n slices' goals added up, rounded up to whole dollars so
  the pick really covers them, never past the total. One per slice count short
  of the whole bill; none for a single target (D105).

## Surplus and catch-up

- **Surplus rolls forward**: money beyond a slice's goal counts toward the
  next slice. Money left after the last slice first fills earlier open slices
  that are still short; only then is it bill surplus (`surplus_cents`, which
  rolls to the next cycle of a recurring bill in Phase 6).
- **Catch-up**: when a slice's day passes before it's covered, it shows as
  `rolled_over` (never "missed"), and its shortfall spreads over the slices
  left. Each open slice's goal is `max(planned goal, remaining ÷ slices
  left)`, capped at what remains, rounded down, with the last slice taking
  the rest. Goals always add up to the bill exactly.
- **Final slice missed**: the full remainder stays on it and it is `late`
  (amber), with a negative `days_left` for the "2 days late" label.
- **Standing**: `behind` while funding trails the slices whose days passed;
  `ahead` with `ahead_cents` for money beyond everything due through the
  current slice; `weeks_early` counts later slices already covered.

## Pace

- **Needed per day** = what's left ÷ days from today through the due date
  (today included). Home adds up every active plan's needed pace, so every
  due date is respected. Past the due date the whole remainder is needed now.
- Pace also comes in whole dollars (`dollars`): needed rounds up, actual
  rounds down.
- **Actual per day** = net money saved ÷ days since saving started (today
  counts as day 1). Starting amounts count; deducts lower it. Per target it's
  measured since the bill started; on Home, since the oldest active bill
  started. A plan finished before this week stops counting.

## Home

- **Coming up**: targets due this week (including ones already funded this
  week, so they can celebrate and condense), late final slices, and targets
  the user flagged (until funded or unflagged).
- **Shelf**: each other plan's next open slice, soonest first. A split bill
  shows one card, with a "Whole bill" progress object.
- **Funded for later** (`funded_later`): each fully funded plan with nothing
  in Coming up, as its next target due after this week, soonest first. Home
  folds these into one line at the end of the shelf (D130).
- **Gauge** (`week`): totals of this week's due and late targets. Today's
  mark assumes each one is saved evenly from Sunday to its due day.
  `to_todays_mark_cents` is positive for "$X to today's mark" and negative
  for "$X past today's mark". Flagged targets due later are not in the gauge.
  The "Whole bill" bar has `bill.dollars` (total up, credited down). `remaining_cents` is "$X to go this week". `standing` is `on_pace` within
  $5 of today's mark either way, otherwise `ahead` or `behind` (D112).
- **Wins**: a card's `logged` is true once money was logged to that target
  after Setup. A target funded only by a starting amount never celebrates.
- **Quiet week**: nothing due this week, so `next_up` holds the soonest shelf
  target for the runway view. **All funded**: `all_funded` is true and
  `next_week` lists next week's open slices to offer first.

## Month view

`GET /api/month?month=2027-01`, one calendar month (this month when left out).
It's the same money as Home's week, zoomed out.

- **In the month**: every slice and target due in it, one item per name (all
  of a bill's slices together). This month also holds late targets from
  earlier months. Nothing goes on a shelf.
- **Rolled-over slices**: when the shortfall is already in the goals of other
  slices in the month, the slice counts only what it got. In a past month, a
  shortfall that went to a later month stays in that month's total and shows
  as `moved`, with the month that took it over. A late target counts as moved
  to today's month. Nothing is ever "missed".
- **Today's mark**: everything due before this week, plus this week's own
  mark. So Week and Month agree.
- **Actual pace**: net money saved this month ÷ days so far. The first month
  counts from the day saving started. A month still ahead shows this month's.
- **Needed pace**: the lowest steady amount per day that meets every due date
  left this month: for each date, everything due by then ÷ days until it, and
  the steepest wins. Past and future months: the month's total ÷ its days.
- **Repeats that haven't started** are planned at the bill's current amount and
  split as usual, counting back to the day after the occurrence before. A
  future month counts them in its total. This month lists them apart
  (`planned`), because they can't take money yet.
- **Range**: back to the month saving started, forward 12 months.
- Past months show today's knowledge: undoing an old entry changes them.

## Target details

- One target, or with `view=bill` a whole split bill. Exact cents.
- **Today's mark** is an even walk from the day saving started to the due
  date. A slice's own walk starts the day after the slice before it was due.
  Within $5 of it is `on_pace`. Not shown once funded, late or rolled over.
- **History** lists every entry that touched the target, newest first, with
  its own part of the entry. Money that rolled in from another slice isn't an
  entry here; it comes as `carried_in_cents`.
- **Funded on** is the day of the entry that reached the goal and kept it
  there. `days_to_spare` counts from it to the due date.
- **Removing an entry** voids all of it, on every target it touched, and
  shows each target before and after first. It's refused when it would leave
  a target below $0 (some of the money was deducted since). Undo puts the
  same entry back.

## Blocks (D110)

Home's cards fill a row of even blocks: one block per $25 of the goal,
at least 1 and at most 12. `to_next_block_cents` is what fills the next
block: the smallest block edge (k × goal / blocks, rounded up to a cent)
past what's saved. It's 0 once the target is funded.

## Money entries

- Add funds and deduct both take a total and per-target amounts that must add
  up to it exactly. Choosing a target implies its account.
- A deduct can't take more than a target holds right now: the money
  allocated straight to it (`deductible_cents`). Typing more is capped in
  the form; only Suggest spills over to other targets (signed off, Phase 4).
- **Picker** (`GET /api/entries/targets`): Add funds offers each active
  plan's first slice that still needs money (catch-up and roll-forward
  handle the rest), never a funded plan. Deduct offers every active target
  holding money of its own. Both soonest due first.
- **Suggest a split** (`POST /api/entries/suggest`): Add funds fills this
  week's targets first (due this week or late), then soonest due, each only
  up to what it still needs. Deduct is the reverse: due last first, with
  this week's and funded targets last, each giving at most what it holds.
  Whatever can't be placed comes back as `left_cents`. An account filter
  limits the targets.
- **Preview** (`POST /api/entries/preview`): every touched target before
  and after, the week's gauge and Home pace before and after, each plan's
  pace before and after, and for a deduct that un-funds a split-bill slice
  (not the last), each later slice's goal now and if the slice's day passes
  without a top-up. When all targets share one account it's named as the
  account the entry is from.
- **Last added**: Home's `last_add_cents` is the newest live add, not
  counting setup's starting amounts.
- Undo marks the entry voided; nothing is deleted. Undo is refused if it would
  leave a target below $0 (undo the later deduct first).
