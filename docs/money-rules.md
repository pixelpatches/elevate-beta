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
  first and then slice 2. It counts toward the target's own pace, not "Your pace" on Home (it isn't a
  deposit).
- The preview's `head_starts` are the quick picks on that sheet ("2 slices ·
  $1,572"): the first n slices' goals added up, rounded up to whole dollars so
  the pick really covers them, never past the total. One per slice count short
  of the whole bill; none for a single target (D105).

Adding a target shows what it does to the pace needed for everything: before
and after, both through the same month, the later of the two Home would show.
Undo takes the target back with its starting amount. It's refused once other
money was logged to it or it was marked paid.

## Editing a target

The whole target, one save for everything (`EditPlan`):

- **New amount, still split**: the dates stay and the amount splits evenly
  again. Slices whose day passed keep their goal. Money saved stays on its
  slice.
- **The amount crosses $400**: one target becomes slices, or slices become one
  target. **New due date**: the slices count back from it, as of today. Both
  times what's saved fills the slices from the first one.
- **Repeats**: this one stays, the new schedule starts after it.
- **Account**: the whole bill goes along with what's saved for it. The old
  account shows less and the new one more from that moment, so the total never
  changes. Entries logged before stay in the old account's history.
- **Funded, and now it asks for more**: it's open again, and the entry that
  funded it still says "funded it".
- **Less than what's saved**: the extra is bill surplus, like above.

One slice (`EditSlice`): only its amount. The bill's total and dates stay, and
the difference spreads evenly over the later slices. The last slice can't
shrink; it can grow, which comes off the earlier slices that aren't funded. No
slice goes below what's saved on it, and one whose day passed can't change.

Undo puts everything back. It's refused once money moved on the target, it was
marked paid or it was edited again. A paid bill can't be edited.

## Surplus and catch-up

- **Surplus rolls forward**: money beyond a slice's goal counts toward the
  next slice. Money left after the last slice first fills earlier open slices
  that are still short; only then is it bill surplus (`surplus_cents`, which
  rolls to the next cycle of a recurring bill in Phase 6).
- **Catch-up**: when a slice's day passes before it's covered, it shows as
  `rolled_over` (never "missed"), and its shortfall spreads over the slices
  left, evenly on top of their planned goals (so slices that were set by hand
  keep their differences). It's rounded down, with the last slice taking the
  rest. Goals always add up to the bill exactly.
- **Final slice missed**: the full remainder stays on it and it is `late`
  (amber), with a negative `days_left` for the "2 days late" label.
- **Standing**: `behind` while funding trails the slices whose days passed;
  `ahead` with `ahead_cents` for money beyond everything due through the
  current slice; `weeks_early` counts later slices already covered.

## Pace

Every pace also comes in whole dollars (`dollars`): needed rounds up, actual
rounds down. Days count today.

**One target** (its details page): needed is what's left ÷ days through the due
date, and past the due date all of it is needed now. Actual is everything saved
for it ÷ days since the bill started. Starting amounts count; deducts lower it.

**Home** (D164, D165):

- **Only money in targets counts.** Money an account holds that no target has
  never lowers the pace. Home offers it instead (see "Covering a month").
- **The month pace** (`month_pace`) is the lowest steady amount per day that
  meets every due date through the end of a month: for each date, everything
  due by then ÷ days until it, and the steepest wins.
- **Which month**: the first one that still needs money. In a month's last 14
  days the next month counts too, so rent on the 1st is never a surprise.
  Months before it with something due and nothing left are `funded_months`
  ("January is fully funded.").
- **A month can be picked** on Insights (`pace_through` on the household, so
  both people see it). It replaces "which month" everywhere the month pace shows:
  Home, Insights and previews. It holds even when that month is covered, and
  goes back to Automatic once the month is over. The Month view keeps its own
  month, and the week still comes first.
- **A split bill counts in the month the whole bill is due**, so a March 1 bill
  stays out of February's pace. Late money counts in today's month.
- **Repeats that haven't started** count at the bill's current amount, whole on
  their due date, so the next month never looks empty. This month's own don't:
  they can't take money yet.
- **The week comes first** (`pace_for: week`): while this week's targets (and
  late ones) need money, the card's needed pace is the week's, by its due dates.
  The month pace is the note under it. Once the week is funded, or has nothing
  due, the month pace is the main number.
- **Your pace, last 4 weeks** = money deposited in the last 28 days ÷ 28.
  Until the first deposit is 28 days old, it divides by the days since that
  deposit instead (today included), and never by fewer than 7 (D170).
  Starting amounts and money an account already held aren't deposits. Deducts
  don't lower it. (Replaces D51.)

Previews of an entry (`pace` with `pace_through`) show the month pace before
and after over the same months, the later of the two, so a deduct never looks
like it lowers the pace.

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

## Insights

`GET /api/insights`, opened from Home's pace card. Everything on it looks
through one month: the picked one, or the one Automatic chose.

- **Pace**: Home's "Your pace", and the month pace through that month, never the
  week's.
- **Months to pick**: from the first that needs money to six months ahead, each
  with everything still needed through it, earlier months included.
- **Forecast**: does today's money cover everything due through the month?
  `free - missing - bills`. Income that hasn't come in never makes a month
  covered.
  - `free` is money no target has, in the accounts that count. Leaving an
    account out leaves out only that. Its bills still count.
  - `missing` is how much accounts hold less than their targets count on. It
    counts even for an account that's left out.
  - `bills` is what's still needed through the month's end. Late bills count
    today. A split bill counts in the month the whole bill is due, by its weekly
    dates.
- **Verdict**: `covered` when today's money is enough, else `short`. `funded`
  when nothing through the month needs money. `runs_out_on` is the first due
  date today's money doesn't reach.
- **With expected income** (`with_income`), only when it's short: the same sum
  on every due date, plus your pace × the days from tomorrow through that date,
  rounded down to whole dollars. `in_time` when every date is covered, and it
  shows the month's last day. Otherwise it shows the first date still short.
  Before the first deposit there's nothing to estimate from.
- **Pace and forecast can disagree**: the forecast counts money that isn't in a
  target, the pace doesn't.
- **Deposits**: the same ones "Your pace" counts, per day: the last four 7-day
  weeks, or calendar months. This month divides by its days so far.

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
- **Actual pace**: money deposited this month ÷ days so far. The first month
  counts from the day saving started. A month still ahead shows this month's.
- **Needed pace**: Home's month pace, through the end of the shown month, so
  earlier months are in it and the two views agree. `pace_covered` when nothing
  through that month needs money. When only slices of a later bill are left in
  the month, it's the pace through that bill's month (`pace_through` says
  which). A past month's is an average: its total ÷ its days.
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

## Accounts: balance and adjustments

An account's balance is never stored. The API replays what happened to it, in
time order (`money.BuildLedger`), and it always holds that
**balance = in targets + adjusted**.

- **Adds and deducts** move its targets and the balance together.
- **Adjustment** (D121): you say what the account really holds. The gap to what
  came before is the adjustment. It changes the balance only: targets, slices,
  pace and wins stay. $0 is fine, less isn't.
- An adjustment states the balance at its moment. An entry dated before it
  makes the gap smaller; one dated after it counts as usual. So nothing counts
  twice, and a removed entry never breaks the balance you stated.
- **Sorting out the gap** (D151) is optional. `gap` on the account says which
  way it goes: `short` when targets count on more than it holds, `extra` when it
  holds money no target has. An add or deduct sent with `adjustment_id` changes
  targets in that account and leaves its balance alone, so the gap shrinks by
  it. It can't be more than the gap, and only the account's newest adjustment
  takes one. Gaps shrink newest first. An adjustment with nothing left isn't
  listed in the account's history: what it became is.
- **Several at once** (Edit balances): one adjustment per account that changed,
  all saved or none, and one Undo takes them all back. Accounts that already
  match are left alone.
- **A new account** can say what it holds today; that's its first adjustment.
- Removing an adjustment turns what was assigned from it into ordinary entries.

## Covering a month with money no target has

`cover` on Home, `/api/cover` and `/api/cover/preview` (D165).

- **The offer**: an account's `extra` is money no target has. When the first
  short month has targets that need money, Home offers what they need, or all
  there is.
- **One account at a time.** Its money goes on that month's targets, soonest
  due first. If it can't cover all of it, Home offers again for the rest.
- It's saved as one add tied to the account's newest adjustment, so one Undo
  takes all of it back. It's never a deposit.
- **Targets kept in another account**: the money leaves the first account
  (`from_account_id`, a `move` in its history) and lands in the other. The app
  says to move it at the bank too, since Elevate can't.
- Saving sends back the month and amount from the preview. If anything changed
  since, nothing is saved (409).
- An adjustment can't be removed while its money is on another account's targets.

## Paid bills

- **Money leaves when a bill is marked paid**, never on the due date alone
  (D150). What leaves is what was saved for it, at most its total.
- The whole bill is paid, not one slice. Its targets stay funded and keep
  their win. They leave the Add and Deduct lists, and can't take entries.
- **Paid while short**: it asks for nothing more. Home, Month and pace count
  only what was saved, and the bill says how short it was.
- **"Did it get paid?"** (`paid_questions`): from the day after the due date,
  for every bill not marked paid, oldest first. "Not yet" hides it until the
  next day for the whole household.
- **Already out**: when the account was adjusted on or after the due date, the
  app asks if the money was already gone by then. If so the payment is tied to
  that adjustment: the balance stays and the gap shrinks by the bill.
- Undo and restore work like entries: marked voided, never deleted.
