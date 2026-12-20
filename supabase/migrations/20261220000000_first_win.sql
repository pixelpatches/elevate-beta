-- The full-screen first win shows once per household, not once per phone
-- (decision D113). Set when either phone has shown it.
alter table public.households
  add column first_win_seen_at timestamptz;
