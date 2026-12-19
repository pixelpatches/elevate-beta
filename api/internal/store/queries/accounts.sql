-- name: ListAccounts :many
-- Each account's balance is derived from its active targets' funding.
select
  a.id,
  a.name,
  a.sort_order,
  coalesce(sum(tb.funded_cents), 0)::bigint as balance_cents,
  count(t.id)::int as target_count
from accounts a
left join targets t on t.account_id = a.id and t.archived_at is null
left join target_balances tb on tb.target_id = t.id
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
