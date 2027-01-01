#!/usr/bin/env bash
# Full round trip with made-up data in throwaway databases: back up, restore, compare. Run by backup-test.yml.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); . "$HERE/lib.sh"
WORK=$(mktemp -d); C=backup-test-$$; trap 'rm -rf "$WORK"; docker rm -f $C >/dev/null 2>&1 || true' EXIT
export PGSSLMODE=disable PGPASSWORD='p@ss:w/rd#1 %40'
docker run -d --name $C -p 55432:5432 -e POSTGRES_PASSWORD="$PGPASSWORD" "$PG_IMAGE" >/dev/null
for i in $(seq 60); do docker exec $C pg_isready -h 127.0.0.1 -q && break; sleep 1; done
u() { echo "postgresql://postgres@127.0.0.1:55432/$1"; }
sql() { pg psql "$(u "$1")" -XAtq -v ON_ERROR_STOP=1 "${@:2}"; }

sql postgres -c 'create role anon' -c 'create role authenticated' -c 'create role service_role' -c 'create database src' -c 'create database dst'
for d in src dst; do sql $d <<'SQL'
create schema auth;
create table auth.users (id uuid primary key, email text, phone text, encrypted_password text, raw_app_meta_data jsonb, raw_user_meta_data jsonb, created_at timestamptz default now(), last_sign_in_at timestamptz,
  confirmed_at timestamptz generated always as (created_at) stored);
create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, provider text, identity_data jsonb, email text generated always as (lower(identity_data->>'email')) stored);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
-- file storage, as far as schema.sql uses it
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, unique (bucket_id, name));
alter table storage.objects enable row level security;
SQL
done
sql src < "$HERE/../supabase/schema.sql" >/dev/null
sql src <<'SQL'
insert into auth.users (id, email, encrypted_password) select gen_random_uuid(), 'user' || n || '@example.test', 'hash' || n from generate_series(1, 20) n;
insert into auth.identities (user_id, provider, identity_data) select id, 'email', jsonb_build_object('email', email) from auth.users;
update public.profiles set plan = 'pro' where id = (select id from auth.users order by email limit 1);
insert into public.transactions (user_id, id, data, updated_at) select u.id, 't' || n, jsonb_build_object('name', E'لولو "هايبر"\n\\ हिन्दी', 'amount', n), n from auth.users u, generate_series(1, 50) n;
insert into public.settings (user_id, data, updated_at) select id, '{"lang":"ar"}', 1 from auth.users;
insert into public.feedback (message) values ('first idea'), ('second idea');
insert into public.app_errors (message) values ('boom');
SQL

export SUPABASE_DB_PASSWORD=$PGPASSWORD RESTORE_DB_PASSWORD=$PGPASSWORD BACKUP_PASSPHRASE='a test passphrase, not a secret'
export SUPABASE_DB_URL='postgresql://postgres:[YOUR-PASSWORD]@127.0.0.1:55432/src' RESTORE_DB_URL='postgresql://postgres:x@y@127.0.0.1:55432/dst'
fails() { local why=$1; shift; if "$@" >"$WORK/log" 2>&1; then echo "FAIL: $why was accepted"; exit 1; fi; echo "ok: $why refused"; }

fails 'a short passphrase' env BACKUP_PASSPHRASE=short bash "$HERE/backup.sh" "$WORK/out"
fails 'the direct connection' env SUPABASE_DB_URL='postgresql://postgres:x@db.abc.supabase.co:5432/postgres' bash "$HERE/backup.sh" "$WORK/out"
bash "$HERE/backup.sh" "$WORK/out"
F=$(ls "$WORK"/out/*.gpg)
if grep -qa 'example.test' "$F"; then echo 'FAIL: readable text in the backup'; exit 1; fi
fails 'a wrong passphrase' env BACKUP_PASSPHRASE='another passphrase entirely' bash "$HERE/restore.sh" "$F"
bash "$HERE/restore.sh" "$F"
fails 'a project with accounts' bash "$HERE/restore.sh" "$F"

rows() { pg pg_dump "$(u "$1")" --data-only -t 'public.*' -t auth.users -t auth.identities | grep -vE '^\\(un)?restrict ' | sort; }
rows src > "$WORK/a"; rows dst > "$WORK/z"
[ "$(wc -l < "$WORK/a")" -gt 1000 ] || { echo 'FAIL: too few rows compared'; exit 1; }
diff "$WORK/a" "$WORK/z" || { echo '::error::FAIL: the restored rows differ'; exit 1; }
echo "::notice::every row came back identical ($(wc -l < "$WORK/a") lines compared)"
# new rows and new accounts still work afterwards
sql dst -c "insert into auth.users (id, email) values (gen_random_uuid(), 'new@example.test')" -c "insert into public.feedback (message) values ('third idea')"
[ "$(sql dst -c 'select count(*) from public.profiles')" = 21 ] || { echo '::error::FAIL: sign-up after a restore'; exit 1; }
echo '::notice::sign-up works after a restore'
