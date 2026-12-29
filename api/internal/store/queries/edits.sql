-- name: LockBillForEdit :one
-- The bill a target belongs to, locked so two phones can't change it at once.
select b.*, t.bill_due_on::date as bill_due_on
from targets t
join bills b on b.id = t.bill_id
where t.household_id = $1 and t.id = $2 and t.archived_at is null
for update of b;

-- name: ListOccurrenceTargets :many
-- The slices of one bill occurrence, earliest first.
select id, name, goal_cents, due_on, slice_number::int as slice_number from targets
where household_id = $1 and bill_id = $2 and bill_due_on = $3 and archived_at is null
order by slice_number;

-- name: ListAllocationsOn :many
-- Every line on these targets, voided entries' too: they can be put back.
select id, entry_id, target_id, amount_cents from allocations
where household_id = $1 and target_id = any(sqlc.arg('ids')::uuid[])
order by id;

-- name: DeleteAllocationsOn :exec
delete from allocations
where household_id = $1 and target_id = any(sqlc.arg('ids')::uuid[]);

-- name: UpdateBill :exec
update bills set
  account_id = $3, name = $4, amount_cents = $5, first_due_on = $6,
  recurrence_unit = $7, recurrence_every = $8
where household_id = $1 and id = $2;

-- name: UpdateBillTargets :exec
-- What all of a bill's targets share.
update targets set account_id = $3, name = $4
where household_id = $1 and bill_id = $2 and archived_at is null;

-- name: UpdateSlice :exec
update targets set goal_cents = $3, due_on = $4, bill_due_on = $5, archived_at = null
where household_id = $1 and id = $2;

-- name: ArchiveTargets :exec
update targets set archived_at = now()
where household_id = $1 and id = any(sqlc.arg('ids')::uuid[]) and archived_at is null;

-- name: CreateBillEdit :one
insert into bill_edits (household_id, bill_id, before, from_account_id, to_account_id, won_entry_id, created_by)
values ($1, $2, sqlc.arg('before')::text::jsonb, $3, $4, $5, $6)
returning id;

-- name: GetBillEdit :one
select e.bill_id, e.before::text as before, e.voided_at,
  -- Money moved on the bill, or it was edited again or paid, since.
  (exists (
    select 1 from allocations a
    join targets t on t.id = a.target_id
    join entries x on x.id = a.entry_id
    where t.bill_id = e.bill_id and (x.created_at > e.created_at or x.voided_at > e.created_at)
  ) or exists (
    select 1 from bill_payments p
    where p.bill_id = e.bill_id and (p.created_at > e.created_at or p.voided_at > e.created_at)
  ) or exists (
    select 1 from bill_edits n
    where n.bill_id = e.bill_id and n.created_at > e.created_at and n.voided_at is null
  ))::bool as used
from bill_edits e
where e.household_id = $1 and e.id = $2;

-- name: VoidBillEdit :exec
update bill_edits set voided_at = now(), voided_by = $3
where household_id = $1 and id = $2;

-- name: BillWins :many
-- The entries that had funded a bill before an edit asked for more.
select won_entry_id::uuid as won_entry_id from bill_edits
where household_id = $1 and bill_id = $2 and voided_at is null and won_entry_id is not null;
