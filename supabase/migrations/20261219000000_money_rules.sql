-- Elevate: Phase 2 money rules.
--
-- * Every target needs a due date (decided 2026-12-19): slicing, catch-up,
--   pace and Home all count days to it. No rows exist yet, so this is safe
--   to apply in one step.
-- * bills.starts_on is the day saving for a bill began. Weekly slices are
--   planned from it, and the actual pace ("saved per day since the bill
--   started") counts from it.

alter table public.targets alter column due_on set not null;

alter table public.bills
  add column starts_on date not null default current_date;

alter table public.bills
  add constraint bills_starts_on_before_due check (starts_on <= first_due_on);
