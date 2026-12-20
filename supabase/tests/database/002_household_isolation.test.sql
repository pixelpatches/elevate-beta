-- RLS: a signed-in user reads only their own household, and browser roles
-- cannot write. Runs with `supabase test db` (pgTAP).
begin;
select plan(8);

-- Two households, one user each. Inserted as the owner, like the Go API.
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b');

insert into public.households (id, name) values
  ('10000000-0000-0000-0000-00000000000a', 'Household A'),
  ('10000000-0000-0000-0000-00000000000b', 'Household B');

insert into public.household_members (household_id, user_id, role) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'owner'),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'owner');

insert into public.accounts (id, household_id, name) values
  ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', 'Checking A'),
  ('20000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b', 'Cash box');

insert into public.targets (id, household_id, account_id, name, goal_cents, due_on) values
  ('30000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a',
   '20000000-0000-0000-0000-00000000000a', 'Phone', 6500, '2027-01-15'),
  ('30000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b',
   '20000000-0000-0000-0000-00000000000b', 'Rent', 120000, '2027-01-01');

insert into public.entries (id, household_id, kind, amount_cents) values
  ('40000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', 'add', 2500);
insert into public.allocations (household_id, entry_id, target_id, amount_cents) values
  ('10000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-00000000000a',
   '30000000-0000-0000-0000-00000000000a', 2500);

-- A target can't point at another household's account.
select throws_ok(
  $$ insert into public.targets (household_id, account_id, name, goal_cents, due_on)
     values ('10000000-0000-0000-0000-00000000000a',
             '20000000-0000-0000-0000-00000000000b', 'Sneaky', 100, '2027-01-01') $$,
  '23503',
  null,
  'targets cannot use an account from another household'
);

-- Act as user A, the way PostgREST and Realtime do.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select results_eq(
  'select name from public.households',
  $$ values ('Household A') $$,
  'user A sees only household A'
);

select results_eq(
  'select name from public.targets',
  $$ values ('Phone') $$,
  'user A sees only household A targets'
);

select results_eq(
  'select funded_cents from public.target_balances',
  $$ values (2500::bigint) $$,
  'target_balances respects RLS and sums allocations'
);

select throws_ok(
  $$ insert into public.accounts (household_id, name)
     values ('10000000-0000-0000-0000-00000000000a', 'New') $$,
  '42501',
  null,
  'browser clients cannot insert; writes go through the Go API'
);

select throws_ok(
  $$ update public.targets set goal_cents = 1 $$,
  '42501',
  null,
  'browser clients cannot update'
);

-- Signed-in user with no household sees nothing.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ff","role":"authenticated"}', true);
select is_empty('select 1 from public.targets', 'a user outside any household sees no targets');

-- Anonymous role gets nothing.
reset role;
set local role anon;
select throws_ok('select 1 from public.targets', '42501', null, 'anon cannot read tables');

select * from finish();
rollback;
