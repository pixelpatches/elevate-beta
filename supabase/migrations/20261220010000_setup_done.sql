-- Setup is done when someone taps "Take me Home" (D114, replaces D107's
-- "done once there's an account"), so leaving Setup half-way (browser back,
-- a reload, signing out) brings you back to it. Households that already
-- saved a target count as done.
alter table public.households
  add column setup_done_at timestamptz;

update public.households h
set setup_done_at = now()
where exists (select 1 from public.bills b where b.household_id = h.id);
