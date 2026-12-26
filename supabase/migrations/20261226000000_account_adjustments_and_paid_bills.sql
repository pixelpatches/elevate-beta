-- Account adjustments (D121, D151) and paid bills (D150, D153).
--
-- An account's balance stays derived: replay its targets' money, its paid
-- bills and its adjustments in time order (package money, BuildLedger).
-- Nothing here stores a balance that has to be kept in step.

-- "What does it really hold?" The person states a balance; the gap to what
-- the account's money adds up to is worked out, so it shrinks by itself when
-- money dated before it turns up later.
create table public.account_adjustments (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  account_id    uuid not null,
  -- What the account really held at occurred_at. $0 is fine, less isn't.
  balance_cents bigint not null check (balance_cents >= 0),
  note          text check (char_length(note) <= 280),
  occurred_at   timestamptz not null default now(),
  created_by    uuid references auth.users (id) on delete set null,
  voided_at     timestamptz,
  voided_by     uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (household_id, id),
  foreign key (household_id, account_id) references public.accounts (household_id, id),
  check (voided_by is null or voided_at is not null)
);

create index account_adjustments_account_idx
  on public.account_adjustments (account_id, occurred_at desc)
  where voided_at is null;

-- One occurrence of a bill that was paid. What was saved for it leaves the
-- account; its targets stay funded.
create table public.bill_payments (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  bill_id       uuid not null,
  bill_due_on   date not null,
  -- Set when the money was already out of the balance stated by this
  -- adjustment, so it isn't taken off twice.
  adjustment_id uuid,
  occurred_at   timestamptz not null default now(),
  created_by    uuid references auth.users (id) on delete set null,
  voided_at     timestamptz,
  voided_by     uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (household_id, id),
  foreign key (household_id, bill_id) references public.bills (household_id, id),
  foreign key (household_id, adjustment_id) references public.account_adjustments (household_id, id),
  check (voided_by is null or voided_at is not null)
);

create unique index bill_payments_live_idx
  on public.bill_payments (bill_id, bill_due_on)
  where voided_at is null;

-- "Not yet" on "Did it get paid?": hides the question for the rest of that
-- day, on every phone in the household.
create table public.bill_not_yet_paid (
  household_id uuid not null references public.households (id) on delete cascade,
  bill_id      uuid not null,
  bill_due_on  date not null,
  answered_on  date not null,
  primary key (bill_id, bill_due_on),
  foreign key (household_id, bill_id) references public.bills (household_id, id)
);

-- An add or deduct that sorts out an adjustment's gap: the targets change,
-- the account's stated balance doesn't.
alter table public.entries add column adjustment_id uuid;
alter table public.entries
  add constraint entries_adjustment_fkey
    foreign key (household_id, adjustment_id) references public.account_adjustments (household_id, id),
  add constraint entries_adjustment_no_source
    check (adjustment_id is null or income_source_id is null);

alter table public.account_adjustments enable row level security;
alter table public.bill_payments       enable row level security;
alter table public.bill_not_yet_paid   enable row level security;

create policy "members read account adjustments" on public.account_adjustments
  for select to authenticated using (public.is_household_member(household_id));
create policy "members read bill payments" on public.bill_payments
  for select to authenticated using (public.is_household_member(household_id));
create policy "members read not yet paid answers" on public.bill_not_yet_paid
  for select to authenticated using (public.is_household_member(household_id));

-- Browser clients only read; writes go through the Go API.
revoke all on public.account_adjustments, public.bill_payments, public.bill_not_yet_paid from anon, authenticated;
grant select on public.account_adjustments, public.bill_payments, public.bill_not_yet_paid to authenticated;
