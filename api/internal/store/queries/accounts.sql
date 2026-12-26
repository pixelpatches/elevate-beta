-- name: ListAccounts :many
-- Balances come from the ledger (ledger.sql), not from here.
select a.id, a.name, a.sort_order, count(t.id)::int as target_count
from accounts a
left join targets t on t.account_id = a.id and t.archived_at is null
where a.household_id = $1 and a.archived_at is null
group by a.id
order by a.sort_order, a.created_at;

-- name: CreateAccount :one
insert into accounts (household_id, name, sort_order)
values ($1, $2, (select coalesce(max(sort_order), 0) + 1 from accounts where household_id = $1))
returning id, name, sort_order;

-- name: RenameAccount :one
update accounts set name = $3
where household_id = $1 and id = $2 and archived_at is null
returning id, name, sort_order;

-- name: AccountExists :one
select exists (
  select 1 from accounts where household_id = $1 and id = $2 and archived_at is null
);
