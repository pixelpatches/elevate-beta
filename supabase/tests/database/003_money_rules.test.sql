-- Phase 2 schema rules the Go money engine relies on.
begin;
select plan(3);

select col_not_null('public', 'targets', 'due_on', 'every target has a due date');
select col_not_null('public', 'bills', 'starts_on', 'every bill has a start day for pace');

insert into public.households (id, name) values ('10000000-0000-0000-0000-0000000000c1', 'H');
insert into public.accounts (id, household_id, name)
  values ('20000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-0000000000c1', 'A');
select throws_ok(
  $$ insert into public.bills (household_id, account_id, name, amount_cents, first_due_on, starts_on)
     values ('10000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-0000000000c1',
             'Rent', 100000, '2027-01-01', '2027-02-01') $$,
  '23514',
  null,
  'a bill cannot start saving after it is due'
);

select * from finish();
rollback;
