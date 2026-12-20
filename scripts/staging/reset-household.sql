-- STAGING ONLY. Run in the Supabase SQL editor of the STAGING project, never prod.
-- Wipes one login's household (accounts, targets, entries, everything) so the
-- next sign-in starts first-run Setup again. The login itself stays.
-- 1. Put the shared login's email between the quotes on BOTH lines below.
-- 2. Run. Then reload Elevate in the browser.
begin;
delete from public.entries
where household_id in (
  select m.household_id from public.household_members m
  join auth.users u on u.id = m.user_id
  where u.email = 'PUT-EMAIL-HERE'
);
delete from public.households
where id in (
  select m.household_id from public.household_members m
  join auth.users u on u.id = m.user_id
  where u.email = 'PUT-EMAIL-HERE'
);
commit;
