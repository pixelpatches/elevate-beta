-- Account adjustments and paid bills: who can read them, and what the
-- database itself refuses.
begin;
select plan(7);

insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000d1');
insert into public.households (id, name) values
  ('10000000-0000-0000-0000-0000000000d1', 'Household D'),
  ('10000000-0000-0000-0000-0000000000d2', 'Household E');
insert into public.household_members (household_id, user_id, role) values
  ('10000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d1', 'owner');
insert into public.accounts (id, household_id, name) values
  ('20000000-0000-0000-0000-0000000000d1', '10000000-0000-0000-0000-0000000000d1', 'Checking'),
  ('20000000-0000-0000-0000-0000000000d2', '10000000-0000-0000-0000-0000000000d2', 'Cash box');
insert into public.bills (id, household_id, account_id, name, amount_cents, first_due_on, starts_on) values
  ('50000000-0000-0000-0000-0000000000d1', '10000000-0000-0000-0000-0000000000d1',
   '20000000-0000-0000-0000-0000000000d1', 'Phone', 26000, '2027-01-15', '2027-01-01');
insert into public.account_adjustments (household_id, account_id, balance_cents) values
  ('10000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d1', 0),
  ('10000000-0000-0000-0000-0000000000d2', '20000000-0000-0000-0000-0000000000d2', 500);
insert into public.bill_payments (household_id, bill_id, bill_due_on) values
  ('10000000-0000-0000-0000-0000000000d1', '50000000-0000-0000-0000-0000000000d1', '2027-01-15');

select throws_ok(
  $$ insert into public.account_adjustments (household_id, account_id, balance_cents)
     values ('10000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d1', -1) $$,
  '23514', null, 'an account cannot hold less than $0'
);
select throws_ok(
  $$ insert into public.account_adjustments (household_id, account_id, balance_cents)
     values ('10000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d2', 1) $$,
  '23503', null, 'an adjustment cannot use another household''s account'
);
select throws_ok(
  $$ insert into public.bill_payments (household_id, bill_id, bill_due_on)
     values ('10000000-0000-0000-0000-0000000000d1', '50000000-0000-0000-0000-0000000000d1', '2027-01-15') $$,
  '23505', null, 'a bill occurrence is paid once'
);
select throws_ok(
  $$ insert into public.entries (household_id, kind, amount_cents, from_account_id)
     values ('10000000-0000-0000-0000-0000000000d1', 'add', 100, '20000000-0000-0000-0000-0000000000d1') $$,
  '23514', null, 'money can only come from an account through its adjustment'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
select results_eq(
  'select balance_cents from public.account_adjustments',
  $$ values (0::bigint) $$,
  'a member sees only their household''s adjustments'
);
select throws_ok(
  $$ update public.bill_payments set voided_at = now() $$,
  '42501', null, 'browser clients cannot change payments'
);

reset role;
set local role anon;
select throws_ok('select 1 from public.bill_payments', '42501', null, 'anon cannot read payments');

select * from finish();
rollback;
