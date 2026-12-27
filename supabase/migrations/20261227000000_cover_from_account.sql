-- Putting money no target has on another account's targets (D165).
--
-- An add with from_account_id takes its money from what that account holds
-- outside targets (the gap of the adjustment it's tied to). Lines on targets
-- in other accounts leave from_account and land there; lines on its own
-- targets just stop being loose. The balance stays derived, as before.
alter table public.entries add column from_account_id uuid;
alter table public.entries
  add constraint entries_from_account_fkey
    foreign key (household_id, from_account_id) references public.accounts (household_id, id),
  add constraint entries_from_account_is_assigned
    check (from_account_id is null or (kind = 'add' and adjustment_id is not null));

create index entries_from_account_idx
  on public.entries (from_account_id)
  where from_account_id is not null and voided_at is null;
