#!/usr/bin/env bash
# Tries the database rules with made-up people on a throwaway local Postgres: who can see and change what.
# Usage: supabase/test-rules.sh   (needs psql and a local superuser connection in PGHOST/PGUSER...)
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); DB=rules_test_$$
trap 'dropdb --if-exists $DB' EXIT; createdb $DB
q() { psql -d $DB -XAtq -v ON_ERROR_STOP=1 "$@"; }
for r in anon authenticated service_role; do q -c "do \$\$ begin create role $r; exception when duplicate_object then null; end \$\$"; done
q <<'SQL'
create schema auth; create schema storage;
create table auth.users (id uuid primary key, email text, raw_app_meta_data jsonb, created_at timestamptz default now(), last_sign_in_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, unique (bucket_id, name));
alter table storage.objects enable row level security;
grant usage on schema auth, storage, public to anon, authenticated, service_role; grant all on storage.objects to authenticated, anon;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
SQL
q < "$HERE/schema.sql" > /dev/null; q < "$HERE/schema.sql" > /dev/null; echo "ok: runs twice"
A=00000000-0000-0000-0000-00000000000a B=00000000-0000-0000-0000-00000000000b C=00000000-0000-0000-0000-00000000000c
q -c "insert into auth.users (id, email) values ('$A','a@x'),('$B','b@x'),('$C','c@x')"
as() { local who=$1; shift; q -c "set role authenticated" -c "set request.jwt.claim.sub = '$who'" "$@"; }
anon() { q -c "set role anon" "$@"; }
N=0
is() { local what=$1 want=$2 got; shift 2; got=$("$@" | tail -1); [ "$got" = "$want" ] || { echo "FAIL: $what: wanted '$want', got '$got'"; exit 1; }; N=$((N+1)); echo "ok: $what"; }
no() { local what=$1; shift; if "$@" >/dev/null 2>&1; then echo "FAIL: $what was allowed"; exit 1; fi; N=$((N+1)); echo "ok: $what refused"; }

# receipts
as $A -c "insert into storage.objects (bucket_id, name) values ('receipts', '$A/1.jpg')"
is 'own photo is readable' 1 as $A -c "select count(*) from storage.objects"
is "someone else's photo is not" 0 as $B -c "select count(*) from storage.objects"
is 'signed out: no photos' 0 anon -c "select count(*) from storage.objects"
no "writing into someone else's folder" as $B -c "insert into storage.objects (bucket_id, name) values ('receipts', '$A/2.jpg')"
is "deleting someone else's photo does nothing" 1 bash -c "true; psql -d $DB -XAtq -c 'set role authenticated' -c \"set request.jwt.claim.sub='$B'\" -c 'delete from storage.objects' -c 'reset role' -c 'select count(*) from storage.objects'"
q -c "insert into storage.objects (bucket_id, name) select 'receipts', '$C/' || n || '.jpg' from generate_series(1, 500) n"
no 'photo number 501' as $C -c "insert into storage.objects (bucket_id, name) values ('receipts', '$C/501.jpg')"

# push
EP=https://fcm.googleapis.com/fcm/send/abc
as $A -c "select public.push_save('$EP', 'k', 'a', 'Asia/Dubai')" >/dev/null
no 'an address that is not a push service' as $A -c "select public.push_save('https://evil.test/x', 'k', 'a', 'Asia/Dubai')"
no 'a look-alike push address' as $A -c "select public.push_save('https://fcm.googleapis.com.evil.test/x', 'k', 'a', 'Asia/Dubai')"
no 'an address on our own network' as $A -c "select public.push_save('http://169.254.169.254/', 'k', 'a', 'Asia/Dubai')"
no 'reading subscriptions from the app' as $A -c "select * from public.push_subs"
no 'the server list from the app' as $A -c "select public.push_batch()"
no 'signed out subscribing' anon -c "select public.push_save('$EP', 'k', 'a', 'UTC')"
as $B -c "select public.push_drop('$EP')" >/dev/null; is "dropping someone else's subscription does nothing" 1 q -c "select count(*) from public.push_subs"
as $A -c "select public.push_save('$EP', 'k', 'a', 'Nowhere/Bad')" >/dev/null; is 'bad time zone falls back' Asia/Dubai q -c "select tz from public.push_subs"
q -c "insert into public.settings (user_id, data, updated_at) values ('$A', '{\"notify\":true}', 1)"
Z=$(q -c "select name from pg_timezone_names where extract(hour from now() at time zone name) = 9 and name not like 'posix%' limit 1"); q -c "update public.push_subs set tz = '$Z'"
as $A -c "select public.push_seen(array['tabby:1'])" >/dev/null
is '9 in the morning: in the list, with what was seen' "$A|1|tabby:1" q -c "select x->>'id', json_array_length(x->'subs'), x->'seen'->>0 from json_array_elements(public.push_batch()) x"
q -c "select public.push_done('$A', array['late:1'], array[]::text[])" >/dev/null; is 'once a day only' 0 q -c "select json_array_length(public.push_batch())"
q -c "update public.push_subs set last_day = null, tz = (select name from pg_timezone_names where extract(hour from now() at time zone name) = 15 limit 1)"; is 'not in the afternoon' 0 q -c "select json_array_length(public.push_batch())"
q -c "select public.push_done('$A', array[]::text[], array['$EP'])" >/dev/null; is 'dead subscriptions are removed' 0 q -c "select count(*) from public.push_subs"

# shared budgets
G=$(as $A -c "select public.group_create('Home', 'Ahmed', 2000, 'AED')" | tail -1); CODE=$(q -c "select code from public.groups")
is 'not a member: sees nothing' '0|0' as $B -c "select (select count(*) from public.groups), (select count(*) from public.group_members)"
no 'joining with a wrong code' as $B -c "select public.group_join('NOPE', 'Sara')"
as $A -c "insert into public.group_expenses (group_id, name, amount, date, paid_by) values ('$G', 'Before Sara', 50, current_date, '$A')"
as $B -c "select public.group_join('$(echo $CODE | tr A-Z a-z)', 'Sara')" >/dev/null
as $B -c "insert into public.group_expenses (group_id, name, amount, date, paid_by) values ('$G', 'Rent', 1000, current_date, '$B')"
is 'both see both' 2 as $A -c "select count(*) from public.group_expenses"
is 'an expense is shared by who was there then' '1|2' q -c "select (select cardinality(among) from public.group_expenses where name = 'Before Sara'), (select cardinality(among) from public.group_expenses where name = 'Rent')"
no 'a stranger adding an expense' as $C -c "insert into public.group_expenses (group_id, name, amount, date, paid_by) values ('$G', 'x', 1, current_date, '$C')"
no 'saying a stranger paid' as $A -c "insert into public.group_expenses (group_id, name, amount, date, paid_by) values ('$G', 'x', 1, current_date, '$C')"
no 'adding in someone else’s name' as $A -c "insert into public.group_expenses (group_id, name, amount, date, paid_by, created_by) values ('$G', 'x', 1, current_date, '$A', '$B')"
no 'settling with yourself' as $A -c "insert into public.group_expenses (group_id, kind, amount, date, paid_by, among) values ('$G', 'settle', 1, current_date, '$A', array['$A'::uuid])"
as $A -c "delete from public.group_expenses where name = 'Rent'"; is "deleting someone else's expense does nothing" 2 q -c "select count(*) from public.group_expenses"
as $A -c "update public.groups set code = 'X'" 2>/dev/null || true; is 'the group row cannot be changed directly' $CODE q -c "select code from public.groups"
no 'adding yourself as a member' as $C -c "insert into public.group_members (group_id, user_id, name) values ('$G', '$C', 'x')"
no 'a stranger changing the budget' as $C -c "select public.group_edit('$G', 'Hacked', 1)"
no 'a member removing the owner' as $B -c "select public.group_leave('$G', '$A')"
as $A -c "select public.group_leave('$G', '$B')" >/dev/null; is 'removed: sees nothing' 0 as $B -c "select count(*) from public.group_expenses"
no 'the old code after a removal' as $B -c "select public.group_join('$CODE', 'Sara')"
as $B -c "select public.group_join('$(q -c "select code from public.groups")', 'Sara')" >/dev/null
q -c "delete from auth.users where id = '$A'"; is 'owner deleted the account: the other one owns it' $B q -c "select owner from public.groups"
is 'old expenses stay' 2 as $B -c "select count(*) from public.group_expenses"
q -c "delete from auth.users where id = '$B'"; is 'nobody left: the group is gone' '0|0' q -c "select (select count(*) from public.groups), (select count(*) from public.group_expenses)"

# visits
anon -c "select public.hit('welcome')" -c "select public.hit('welcome')" -c "select public.hit('anything else')" >/dev/null
is 'visits counted, unknown names ignored' 'welcome|2' q -c "select kind, n from public.visit_counts"
no 'reading the counts' anon -c "select * from public.visit_counts"
is 'owner numbers: nobody else' '' as $C -c "select public.admin_visits(30)"
q -c "update public.profiles set is_admin = true where id = '$C'"; is 'owner numbers' 2 as $C -c "select public.admin_visits(30)->'kinds'->>'welcome'"
echo "$N checks passed"
