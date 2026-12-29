-- name: GetHouseholdForUser :one
-- A user's household. One shared login today; two members later.
select h.*
from households h
join household_members m on m.household_id = h.id
where m.user_id = $1
order by m.created_at
limit 1;

-- name: CreateHousehold :one
insert into households (name, time_zone)
values ($1, $2)
returning *;

-- name: AddHouseholdMember :exec
insert into household_members (household_id, user_id, role)
values ($1, $2, $3);

-- name: UpdateHousehold :one
update households
set name      = coalesce(sqlc.narg('name'), name),
    time_zone = coalesce(sqlc.narg('time_zone'), time_zone)
where id = sqlc.arg('id')
returning *;

-- name: EnsureAuthUser :exec
-- Only for local tests on plain Postgres; Supabase Auth owns auth.users.
insert into auth.users (id) values ($1) on conflict do nothing;

-- name: MarkFirstWinSeen :exec
-- Keeps the first time it was seen.
update households
set first_win_seen_at = coalesce(first_win_seen_at, now())
where id = $1;

-- name: MarkSetupDone :exec
-- Keeps the first time Setup was finished.
update households
set setup_done_at = coalesce(setup_done_at, now())
where id = $1;

-- name: SetPaceThrough :exec
-- The month Insights and Home's month pace look through; null is Automatic.
update households
set pace_through = sqlc.narg('month')::date
where id = sqlc.arg('id');
