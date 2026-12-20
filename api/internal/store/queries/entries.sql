-- name: LockTargets :many
-- Locks the targets an entry touches so two phones can't overdraw one
-- target at the same moment. Returns only targets that exist and are active.
select id from targets
where household_id = $1 and id = any(sqlc.arg('ids')::uuid[]) and archived_at is null
order by id
for update;

-- name: TargetFunding :many
select target_id, funded_cents from target_balances
where household_id = $1 and target_id = any(sqlc.arg('ids')::uuid[]);

-- name: CreateEntry :one
insert into entries (household_id, kind, amount_cents, income_source_id, note, occurred_at, created_by)
values ($1, $2, $3, $4, $5, coalesce(sqlc.narg('occurred_at')::timestamptz, now()), $6)
returning id, kind, amount_cents, income_source_id, note, occurred_at;

-- name: CreateAllocation :exec
insert into allocations (household_id, entry_id, target_id, amount_cents)
values ($1, $2, $3, $4);

-- name: GetEntryForUpdate :one
select id, kind, voided_at from entries
where household_id = $1 and id = $2
for update;

-- name: VoidEntry :exec
update entries set voided_at = now(), voided_by = $3
where household_id = $1 and id = $2 and voided_at is null;

-- name: EntryTargetIDs :many
select target_id from allocations where entry_id = $1 order by target_id;

-- name: IncomeSourceExists :one
select exists (
  select 1 from income_sources where household_id = $1 and id = $2 and archived_at is null
);

-- name: ListIncomeSources :many
select id, name from income_sources
where household_id = $1 and archived_at is null
order by lower(name);

-- name: CreateIncomeSource :one
insert into income_sources (household_id, name)
values ($1, $2)
returning id, name;

-- name: LastAddAmount :one
-- The newest live add entry's amount, for the "Last added" chip. Starting
-- amounts saved at setup don't count as something that came in.
select amount_cents from entries
where household_id = $1 and kind = 'add' and voided_at is null
  and note is distinct from 'Starting amount'
order by occurred_at desc, created_at desc
limit 1;
