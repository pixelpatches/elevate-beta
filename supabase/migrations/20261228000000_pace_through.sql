-- The month Insights looks through: its pace, its forecast and Home's month
-- pace. Picked for the whole household; null, or a month that's over, is
-- Automatic (the first month that still needs money).
alter table public.households
  add column pace_through date
    constraint households_pace_through_is_a_month check (extract(day from pace_through) = 1);
