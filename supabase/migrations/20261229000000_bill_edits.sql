-- Editing a target after it was saved.
--
-- One row per saved edit: what the bill looked like before (so Undo can put
-- it back) and, when the bill changed accounts, where it was kept.
create table public.bill_edits (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households (id) on delete cascade,
  bill_id         uuid not null,
  -- The bill, its targets and their allocations before the edit. Only Undo
  -- reads it (package store, editSnapshot).
  before          jsonb not null,
  -- Set together when the bill is kept in another account from here on.
  from_account_id uuid,
  to_account_id   uuid,
  -- The entry that had funded the bill, when the edit un-funded it: the win
  -- stays in its history.
  won_entry_id    uuid,
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  voided_at       timestamptz,
  voided_by       uuid references auth.users (id) on delete set null,
  unique (household_id, id),
  foreign key (household_id, bill_id) references public.bills (household_id, id),
  foreign key (household_id, from_account_id) references public.accounts (household_id, id),
  foreign key (household_id, to_account_id) references public.accounts (household_id, id),
  foreign key (household_id, won_entry_id) references public.entries (household_id, id),
  check ((from_account_id is null) = (to_account_id is null)),
  check (from_account_id <> to_account_id),
  check (voided_by is null or voided_at is not null)
);

create index bill_edits_bill_idx
  on public.bill_edits (bill_id, created_at)
  where voided_at is null;

alter table public.bill_edits enable row level security;

create policy "members read bill edits" on public.bill_edits
  for select to authenticated using (public.is_household_member(household_id));

-- Browser clients only read; writes go through the Go API.
revoke all on public.bill_edits from anon, authenticated;
grant select on public.bill_edits to authenticated;

-- The account a bill was kept in at some moment. Money logged before a bill
-- changed accounts stays in the old account's history; what was saved by then
-- leaves it, and turns up in the new one, at the moment of the edit.
create function public.bill_account_at(p_bill_id uuid, p_account_now uuid, p_at timestamptz)
returns uuid
language sql stable
set search_path = ''
as $$
  select coalesce(
    (select m.from_account_id from public.bill_edits m
     where m.bill_id = p_bill_id and m.voided_at is null
       and m.from_account_id is not null and m.created_at > p_at
     order by m.created_at
     limit 1),
    p_account_now)
$$;

-- An edit can leave fewer slices, or more again later. Only the ones in use
-- need their own number.
drop index public.targets_bill_slice_idx;
create unique index targets_bill_slice_idx
  on public.targets (bill_id, bill_due_on, slice_number)
  where bill_id is not null and archived_at is null;
