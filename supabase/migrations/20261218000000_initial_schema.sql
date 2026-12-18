-- Elevate: initial schema (Phase 0).
--
-- Ground rules for every migration in this folder:
--   * Money is integer cents in a bigint column whose name ends in _cents.
--     Never numeric, real or float.
--   * Every table carries household_id, and RLS is on for every table.
--   * The Go API is the writer. It connects as the database owner, which
--     bypasses RLS. Browser clients (supabase-js, Realtime) only get SELECT,
--     and only on rows of a household they belong to.
--   * Migrations are expand-then-contract so the running app never breaks
--     while a deploy is in progress (ADR 0007).
--
-- Vocabulary (see project decisions):
--   bill    = the real-world obligation (rent, phone). Mostly hidden in the UI.
--   target  = a slice the user funds. A bill <= the household split threshold
--             is one target; a bigger bill is split into even weekly targets
--             counting back from its due date. Goals can be targets with no bill.
--   account = a named place money sits ("Checking A", "cash box"). Each target
--             belongs to exactly one account; an account's balance is derived.
--   entry   = one money event (add funds, deduct, move between targets),
--             split across targets by allocations.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Households and membership
-- ---------------------------------------------------------------------------

create table public.households (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null check (char_length(name) between 1 and 80),
  -- Household-wide setting; the app fills it from the device at first run.
  time_zone             text not null default 'UTC',
  -- 0 = Sunday ... 6 = Saturday. Weeks start on Sunday.
  week_starts_on        smallint not null default 0 check (week_starts_on between 0 and 6),
  -- Bills at or under this amount are one target; larger bills split weekly.
  split_threshold_cents bigint not null default 40000 check (split_threshold_cents > 0),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  role         text not null default 'member' check (role in ('owner', 'member')),
  created_at   timestamptz not null default now(),
  primary key (household_id, user_id)
);

create index household_members_user_id_idx on public.household_members (user_id);

-- True when the signed-in user belongs to the household. SECURITY DEFINER so
-- policies on other tables can call it without recursing through the
-- household_members policy.
create or replace function public.is_household_member(target_household uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members m
    where m.household_id = target_household
      and m.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_household_member(uuid) from public;
grant execute on function public.is_household_member(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Accounts
-- ---------------------------------------------------------------------------

create table public.accounts (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),
  sort_order   integer not null default 0,
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  -- Lets child tables check they point at an account in the same household.
  unique (household_id, id)
);

create unique index accounts_active_name_idx
  on public.accounts (household_id, lower(name))
  where archived_at is null;

-- ---------------------------------------------------------------------------
-- Bills
-- ---------------------------------------------------------------------------

create table public.bills (
  id                uuid primary key default gen_random_uuid(),
  household_id      uuid not null references public.households (id) on delete cascade,
  account_id        uuid not null,
  name              text not null check (char_length(name) between 1 and 80),
  amount_cents      bigint not null check (amount_cents > 0),
  -- Due date of the first (or only) occurrence.
  first_due_on      date not null,
  -- null = one-time bill. Exact recurrence rules are settled in Phase 2/6.
  recurrence_unit   text check (recurrence_unit in ('week', 'month', 'year')),
  recurrence_every  smallint not null default 1 check (recurrence_every between 1 and 52),
  ends_on           date,
  archived_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (household_id, id),
  foreign key (household_id, account_id) references public.accounts (household_id, id),
  check (ends_on is null or ends_on >= first_due_on)
);

create index bills_account_id_idx on public.bills (account_id);

-- ---------------------------------------------------------------------------
-- Targets
-- ---------------------------------------------------------------------------

create table public.targets (
  id             uuid primary key default gen_random_uuid(),
  household_id   uuid not null references public.households (id) on delete cascade,
  account_id     uuid not null,
  -- Set when the target is (a slice of) a bill; null for a standalone goal.
  bill_id        uuid,
  -- Which occurrence of a recurring bill this slice belongs to.
  bill_due_on    date,
  -- 1-based position of the slice within that occurrence (1 for unsplit bills).
  slice_number   smallint check (slice_number >= 1),
  name           text not null check (char_length(name) between 1 and 80),
  goal_cents     bigint not null check (goal_cents > 0),
  -- A weekly slice is due on the bill's due weekday.
  due_on         date,
  -- User-flagged priority; lasts until funded or unflagged.
  user_priority  boolean not null default false,
  sort_order     integer not null default 0,
  archived_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (household_id, id),
  foreign key (household_id, account_id) references public.accounts (household_id, id),
  foreign key (household_id, bill_id) references public.bills (household_id, id),
  check ((bill_id is null) = (bill_due_on is null)),
  check ((bill_id is null) = (slice_number is null))
);

create index targets_account_id_idx on public.targets (account_id);
create index targets_bill_id_idx on public.targets (bill_id) where bill_id is not null;
create index targets_household_due_idx on public.targets (household_id, due_on) where archived_at is null;
create unique index targets_bill_slice_idx
  on public.targets (bill_id, bill_due_on, slice_number)
  where bill_id is not null;

-- ---------------------------------------------------------------------------
-- Income sources (saved, editable list)
-- ---------------------------------------------------------------------------

create table public.income_sources (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (household_id, id)
);

create unique index income_sources_active_name_idx
  on public.income_sources (household_id, lower(name))
  where archived_at is null;

-- ---------------------------------------------------------------------------
-- Money ledger: entries and their allocations
-- ---------------------------------------------------------------------------
-- Balances are never stored. A target's funded amount is the sum of its
-- allocations on entries that are not voided. Undo voids an entry instead of
-- deleting it, so history stays intact.

create table public.entries (
  id               uuid primary key default gen_random_uuid(),
  household_id     uuid not null references public.households (id) on delete cascade,
  -- add = income in; deduct = unexpected spend; move = reallocate between targets.
  kind             text not null check (kind in ('add', 'deduct', 'move')),
  -- Size of the event, always positive. For add/deduct, the allocations sum to
  -- +amount / -amount. For move they sum to zero. The Go API checks this
  -- inside the same transaction that writes the rows.
  amount_cents     bigint not null check (amount_cents > 0),
  income_source_id uuid,
  note             text check (char_length(note) <= 280),
  occurred_at      timestamptz not null default now(),
  created_by       uuid references auth.users (id) on delete set null,
  voided_at        timestamptz,
  voided_by        uuid references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  unique (household_id, id),
  foreign key (household_id, income_source_id) references public.income_sources (household_id, id),
  check (income_source_id is null or kind = 'add'),
  check (voided_by is null or voided_at is not null)
);

create index entries_household_occurred_idx on public.entries (household_id, occurred_at desc);

create table public.allocations (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  entry_id     uuid not null,
  target_id    uuid not null,
  -- Positive funds the target, negative takes money out of it.
  amount_cents bigint not null check (amount_cents <> 0),
  created_at   timestamptz not null default now(),
  foreign key (household_id, entry_id) references public.entries (household_id, id) on delete cascade,
  foreign key (household_id, target_id) references public.targets (household_id, id),
  unique (entry_id, target_id)
);

create index allocations_target_id_idx on public.allocations (target_id);

-- Funded amount per target, from live (not voided) entries.
-- security_invoker makes the view obey the caller's RLS.
create view public.target_balances
with (security_invoker = true)
as
select
  t.id            as target_id,
  t.household_id,
  t.account_id,
  t.goal_cents,
  coalesce(sum(a.amount_cents) filter (where e.voided_at is null), 0)::bigint as funded_cents
from public.targets t
left join public.allocations a on a.target_id = t.id
left join public.entries e on e.id = a.entry_id
group by t.id;

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

create trigger households_updated_at before update on public.households
  for each row execute function public.set_updated_at();
create trigger accounts_updated_at before update on public.accounts
  for each row execute function public.set_updated_at();
create trigger bills_updated_at before update on public.bills
  for each row execute function public.set_updated_at();
create trigger targets_updated_at before update on public.targets
  for each row execute function public.set_updated_at();
create trigger income_sources_updated_at before update on public.income_sources
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row level security: browser clients may read their own household only.
-- No insert/update/delete policies on purpose: writes go through the Go API.
-- ---------------------------------------------------------------------------

alter table public.households        enable row level security;
alter table public.household_members enable row level security;
alter table public.accounts          enable row level security;
alter table public.bills             enable row level security;
alter table public.targets           enable row level security;
alter table public.income_sources    enable row level security;
alter table public.entries           enable row level security;
alter table public.allocations       enable row level security;

create policy "members read their household" on public.households
  for select to authenticated using (public.is_household_member(id));

create policy "members read household members" on public.household_members
  for select to authenticated using (public.is_household_member(household_id));

create policy "members read accounts" on public.accounts
  for select to authenticated using (public.is_household_member(household_id));

create policy "members read bills" on public.bills
  for select to authenticated using (public.is_household_member(household_id));

create policy "members read targets" on public.targets
  for select to authenticated using (public.is_household_member(household_id));

create policy "members read income sources" on public.income_sources
  for select to authenticated using (public.is_household_member(household_id));

create policy "members read entries" on public.entries
  for select to authenticated using (public.is_household_member(household_id));

create policy "members read allocations" on public.allocations
  for select to authenticated using (public.is_household_member(household_id));

-- Belt and braces: the anonymous role gets nothing at all, and signed-in
-- browser clients can only SELECT.
revoke all on all tables in schema public from anon;
revoke insert, update, delete, truncate on all tables in schema public from authenticated;
grant select on all tables in schema public to authenticated;

-- Same rule for tables that later migrations create.
alter default privileges for role postgres in schema public
  revoke all on tables from anon;
alter default privileges for role postgres in schema public
  revoke insert, update, delete, truncate on tables from authenticated;
