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
insert into entries (household_id, kind, amount_cents, income_source_id, note, occurred_at, created_by, adjustment_id, from_account_id)
values ($1, $2, $3, $4, $5, coalesce(sqlc.narg('occurred_at')::timestamptz, now()), $6, $7, $8)
returning id, kind, amount_cents, income_source_id, note, occurred_at;

-- name: CreateAllocation :exec
insert into allocations (household_id, entry_id, target_id, amount_cents)
values ($1, $2, $3, $4);

-- name: GetEntryForUpdate :one
select e.id, e.kind, e.voided_at, d.account_id as adjusted_account_id
from entries e
left join account_adjustments d on d.id = e.adjustment_id
where e.household_id = $1 and e.id = $2
for update of e;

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
-- amounts saved at setup and money found by an adjustment don't count as
-- something that came in.
select amount_cents from entries
where household_id = $1 and kind = 'add' and voided_at is null
  and note is distinct from 'Starting amount' and adjustment_id is null
order by occurred_at desc, created_at desc
limit 1;

-- name: ListTargetEntries :many
-- Live allocations of every entry that touches these targets, oldest entry
-- first. One row per allocation.
select
  e.id, e.kind, e.amount_cents, e.note, e.occurred_at, e.adjustment_id,
  s.name as source_name, f.name as from_account_name,
  a.target_id,
  a.amount_cents as change_cents
from allocations a
join entries e on e.id = a.entry_id
left join income_sources s on s.id = e.income_source_id
left join accounts f on f.id = e.from_account_id
where a.household_id = $1 and a.target_id = any(sqlc.arg('ids')::uuid[]) and e.voided_at is null
order by e.occurred_at, e.created_at, e.id, a.target_id;

-- name: GetEntryLines :many
-- One live entry with its allocations, soonest due target first.
select
  e.id, e.kind, e.amount_cents, e.note, e.occurred_at, e.adjustment_id,
  s.name as source_name, f.name as from_account_name,
  a.target_id,
  a.amount_cents as change_cents
from entries e
join allocations a on a.entry_id = e.id
join targets t on t.id = a.target_id
left join income_sources s on s.id = e.income_source_id
left join accounts f on f.id = e.from_account_id
where e.household_id = $1 and e.id = $2 and e.voided_at is null
order by t.due_on, t.name, t.id;

-- name: RestoreEntry :exec
update entries set voided_at = null, voided_by = null
where household_id = $1 and id = $2;

-- name: DepositedBetween :one
-- Money logged as coming in from one calendar day through another, in the
-- household's time zone. Money already had doesn't count: starting amounts,
-- and what an account held that went to a target.
select coalesce(sum(e.amount_cents), 0)::bigint as deposited_cents
from entries e
join households h on h.id = e.household_id
where e.household_id = $1 and e.kind = 'add' and e.voided_at is null
  and e.note is distinct from 'Starting amount' and e.adjustment_id is null
  and (e.occurred_at at time zone h.time_zone)::date
      between sqlc.arg('from_day')::date and sqlc.arg('to_day')::date;

-- name: FirstDepositDay :one
-- The day of the household's first deposit up to a day, by the same rules as
-- DepositedBetween, or the given day when there is none.
select coalesce(min((e.occurred_at at time zone h.time_zone)::date), sqlc.arg('or_day')::date)::date as first_day
from entries e
join households h on h.id = e.household_id
where e.household_id = $1 and e.kind = 'add' and e.voided_at is null
  and e.note is distinct from 'Starting amount' and e.adjustment_id is null
  and (e.occurred_at at time zone h.time_zone)::date <= sqlc.arg('to_day')::date;

-- name: ListDeposits :many
-- What came in per day and source, by the same rules as DepositedBetween.
select
  (e.occurred_at at time zone h.time_zone)::date as deposited_on,
  e.income_source_id, s.name as source_name,
  sum(e.amount_cents)::bigint as deposited_cents
from entries e
join households h on h.id = e.household_id
left join income_sources s on s.id = e.income_source_id
where e.household_id = $1 and e.kind = 'add' and e.voided_at is null
  and e.note is distinct from 'Starting amount' and e.adjustment_id is null
  and (e.occurred_at at time zone h.time_zone)::date
      between sqlc.arg('from_day')::date and sqlc.arg('to_day')::date
group by 1, 2, 3
order by 1, 3;
