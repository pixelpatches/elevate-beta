-- name: LockAccount :one
-- Serializes changes that depend on an account's balance.
select id, name from accounts
where household_id = $1 and id = $2 and archived_at is null
for update;

-- name: LedgerFlows :many
-- Every live line of money in or out of active targets, with the account its
-- bill was kept in then and the bill occurrence it belongs to. Oldest first.
select
  e.id as entry_id, e.kind, e.note, e.occurred_at, e.adjustment_id,
  s.name as source_name, f.name as from_account_name,
  a.amount_cents as change_cents,
  t.id as target_id, t.name as target_name,
  bill_account_at(t.bill_id, t.account_id, e.created_at)::uuid as account_id, t.bill_id, t.bill_due_on
from allocations a
join entries e on e.id = a.entry_id
join targets t on t.id = a.target_id
left join income_sources s on s.id = e.income_source_id
left join accounts f on f.id = e.from_account_id
where a.household_id = $1 and e.voided_at is null and t.archived_at is null
  and (sqlc.narg('account_id')::uuid is null
    or bill_account_at(t.bill_id, t.account_id, e.created_at) = sqlc.narg('account_id')::uuid)
order by e.occurred_at, e.created_at, e.id, t.due_on, t.id;

-- name: LedgerMoves :many
-- Every live line that took money no target had out of an account, for a
-- target kept in another one. Oldest first.
select
  e.id as entry_id, e.occurred_at, e.from_account_id::uuid as from_account_id,
  a.amount_cents, t.id as target_id, t.name as target_name, ac.name as to_account_name
from entries e
join allocations a on a.entry_id = e.id
join targets t on t.id = a.target_id
join accounts ac on ac.id = bill_account_at(t.bill_id, t.account_id, e.created_at)
where e.household_id = $1 and e.voided_at is null and e.from_account_id is not null
  and ac.id <> e.from_account_id
  and (sqlc.narg('account_id')::uuid is null or e.from_account_id = sqlc.narg('account_id')::uuid)
order by e.occurred_at, e.created_at, e.id, t.due_on, t.id;

-- name: LedgerPayments :many
select p.id, p.bill_id, p.bill_due_on, p.adjustment_id, p.occurred_at,
  bill_account_at(b.id, b.account_id, p.created_at)::uuid as account_id,
  b.name as bill_name, b.amount_cents as total_cents
from bill_payments p
join bills b on b.id = p.bill_id
where p.household_id = $1 and p.voided_at is null
  and (sqlc.narg('account_id')::uuid is null or bill_account_at(b.id, b.account_id, p.created_at) = sqlc.narg('account_id')::uuid)
order by p.occurred_at, p.created_at, p.id;

-- name: LedgerRehomes :many
-- Every bill that changed accounts, with what was saved for it by then: that
-- leaves the old account and turns up in the new one. A bill paid by then had
-- nothing left to bring along.
select
  m.id, m.created_at, m.from_account_id::uuid as from_account_id, m.to_account_id::uuid as to_account_id,
  f.name as from_account_name, ac.name as to_account_name,
  b.name as bill_name, t.bill_id::uuid as bill_id, t.bill_due_on::date as bill_due_on,
  min(t.id::text)::text as target_id, sum(a.amount_cents)::bigint as saved_cents
from bill_edits m
join bills b on b.id = m.bill_id
join accounts f on f.id = m.from_account_id
join accounts ac on ac.id = m.to_account_id
join targets t on t.bill_id = m.bill_id and t.archived_at is null
join allocations a on a.target_id = t.id
join entries e on e.id = a.entry_id and e.voided_at is null and e.created_at < m.created_at
where m.household_id = $1 and m.voided_at is null
  and (sqlc.narg('account_id')::uuid is null
    or sqlc.narg('account_id')::uuid in (m.from_account_id, m.to_account_id))
  and not exists (
    select 1 from bill_payments p
    where p.bill_id = t.bill_id and p.bill_due_on = t.bill_due_on
      and p.voided_at is null and p.created_at < m.created_at)
group by m.id, f.name, ac.name, b.name, t.bill_id, t.bill_due_on
order by m.created_at, m.id, t.bill_due_on;

-- name: LedgerAdjustments :many
select id, account_id, balance_cents, note, occurred_at
from account_adjustments
where household_id = $1 and voided_at is null
  and (sqlc.narg('account_id')::uuid is null or account_id = sqlc.narg('account_id')::uuid)
order by occurred_at, created_at, id;

-- name: CreateAdjustment :one
insert into account_adjustments (household_id, account_id, balance_cents, note, created_by)
values ($1, $2, $3, $4, $5)
returning id;

-- name: GetAdjustmentForUpdate :one
select id, account_id, voided_at from account_adjustments
where household_id = $1 and id = $2
for update;

-- name: VoidAdjustment :exec
update account_adjustments set voided_at = now(), voided_by = $3
where household_id = $1 and id = $2 and voided_at is null;

-- name: RestoreAdjustment :exec
update account_adjustments set voided_at = null, voided_by = null
where household_id = $1 and id = $2;

-- name: BillOccurrence :one
-- The bill occurrence a target belongs to, locked so it can't be paid twice.
select b.id as bill_id, b.name, b.account_id, t.bill_due_on
from targets t
join bills b on b.id = t.bill_id
where t.household_id = $1 and t.id = $2 and t.archived_at is null
for update of b;

-- name: CreatePayment :one
insert into bill_payments (household_id, bill_id, bill_due_on, adjustment_id, created_by)
values ($1, $2, $3, $4, $5)
returning id;

-- name: GetPaymentForUpdate :one
select p.id, p.voided_at, b.account_id from bill_payments p
join bills b on b.id = p.bill_id
where p.household_id = $1 and p.id = $2
for update of p;

-- name: VoidPayment :exec
update bill_payments set voided_at = now(), voided_by = $3
where household_id = $1 and id = $2 and voided_at is null;

-- name: RestorePayment :exec
update bill_payments set voided_at = null, voided_by = null
where household_id = $1 and id = $2;

-- name: ListNotYetPaid :many
select bill_id, bill_due_on, answered_on from bill_not_yet_paid
where household_id = $1;

-- name: SetNotYetPaid :exec
insert into bill_not_yet_paid (household_id, bill_id, bill_due_on, answered_on)
values ($1, $2, $3, $4)
on conflict (bill_id, bill_due_on) do update set answered_on = excluded.answered_on;

-- name: PaidTargetsAmong :many
-- Which of these targets belong to a bill that's already paid.
select t.id from targets t
join bill_payments p on p.bill_id = t.bill_id and p.bill_due_on = t.bill_due_on and p.voided_at is null
where t.household_id = $1 and t.id = any(sqlc.arg('ids')::uuid[]);

-- name: CountTargetsInAccount :one
select count(*) from targets
where household_id = $1 and account_id = $2 and id = any(sqlc.arg('ids')::uuid[]);
