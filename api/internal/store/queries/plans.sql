-- name: CreateBill :one
insert into bills (household_id, account_id, name, amount_cents, first_due_on,
                   recurrence_unit, recurrence_every, starts_on)
values ($1, $2, $3, $4, $5, $6, $7, $8)
returning *;

-- name: CreateTarget :one
insert into targets (household_id, account_id, bill_id, bill_due_on, slice_number,
                     name, goal_cents, due_on)
values ($1, $2, $3, $4, $5, $6, $7, $8)
returning id;

-- name: ListActiveTargets :many
-- Every active target with its live funding and its bill's plan details.
-- Rows of one plan (bill occurrence) come out together, earliest first.
select
  t.id,
  t.account_id,
  t.bill_id,
  t.bill_due_on,
  coalesce(t.slice_number, 1)::int as slice_number,
  t.name,
  t.goal_cents,
  t.due_on,
  t.user_priority,
  coalesce(b.amount_cents, t.goal_cents)::bigint as plan_total_cents,
  coalesce(b.starts_on, (t.created_at at time zone h.time_zone)::date)::date as plan_starts_on,
  b.recurrence_unit,
  coalesce(b.recurrence_every, 1)::int as recurrence_every,
  b.first_due_on as bill_first_due_on,
  b.ends_on as bill_ends_on,
  ac.name as account_name,
  coalesce(tb.funded_cents, 0)::bigint as funded_cents,
  -- Money logged after Setup (not a starting amount): only then is a
  -- funded target a win worth celebrating.
  exists (
    select 1 from allocations a
    join entries e on e.id = a.entry_id and e.household_id = a.household_id
    where a.target_id = t.id and a.household_id = t.household_id and a.amount_cents > 0
      and e.kind = 'add' and e.voided_at is null and e.note is distinct from 'Starting amount'
  ) as logged
from targets t
join households h on h.id = t.household_id
join accounts ac on ac.id = t.account_id
left join bills b on b.id = t.bill_id
left join target_balances tb on tb.target_id = t.id
where t.household_id = $1 and t.archived_at is null
order by t.bill_id nulls last, t.bill_due_on, t.id, t.due_on, slice_number;

-- name: GetTargetPlanKey :one
select id, bill_id, bill_due_on from targets
where household_id = $1 and id = $2 and archived_at is null;

-- name: SetTargetPriority :one
update targets set user_priority = $3
where household_id = $1 and id = $2 and archived_at is null
returning id;

-- name: LockBill :one
-- Locks a bill so it can't change under an undo. Says if it's archived.
select (archived_at is not null)::bool as archived from bills
where household_id = $1 and id = $2
for update;

-- name: LockBillTargets :exec
-- Waits for any entry being saved to these targets.
select id from targets
where household_id = $1 and bill_id = $2 and archived_at is null
order by id
for update;

-- name: BillUsed :one
-- Money other than its starting amount was logged to the bill, or it was paid.
select (exists (
  select 1 from allocations a
  join targets t on t.id = a.target_id
  join entries e on e.id = a.entry_id
  where t.household_id = $1 and t.bill_id = sqlc.arg('bill_id')::uuid
    and e.voided_at is null and e.note is distinct from 'Starting amount'
) or exists (
  select 1 from bill_payments p
  where p.household_id = $1 and p.bill_id = sqlc.arg('bill_id')::uuid and p.voided_at is null
))::bool as used;

-- name: VoidBillEntries :exec
update entries e set voided_at = now(), voided_by = $3
where e.household_id = $1 and e.voided_at is null and exists (
  select 1 from allocations a
  join targets t on t.id = a.target_id
  where a.entry_id = e.id and t.bill_id = $2
);

-- name: ArchiveBillTargets :exec
update targets set archived_at = now()
where household_id = $1 and bill_id = $2 and archived_at is null;

-- name: ArchiveBill :exec
update bills set archived_at = now()
where household_id = $1 and id = $2;
