-- SpendWise database (Supabase). Paste the whole file into Supabase → SQL Editor → Run.
-- Safe to run again: it only creates what is missing and replaces the functions and policies.
--
-- Every row belongs to one user (user_id). Row Level Security makes the database itself
-- refuse to show or change another user's rows, whatever the app sends.

-- ---------- profiles: one row per account (plan is for paid plans later) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "own profile: read" on public.profiles;
create policy "own profile: read" on public.profiles for select to authenticated using ((select auth.uid()) = id);
-- no insert/update policy: profiles are created by the trigger below and the plan is changed only by you (or a payment webhook later)

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- transactions: the app's records, stored as JSON ----------
create table if not exists public.transactions (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 80),
  data jsonb not null check (pg_column_size(data) < 8000),   -- no images in here: receipts stay on the phone
  updated_at bigint not null,                                  -- set by the phone (used to pick the newest edit)
  deleted boolean not null default false,
  server_at timestamptz not null default clock_timestamp(),   -- set by the server (used to fetch only what changed)
  primary key (user_id, id)
);
create index if not exists transactions_user_server_at on public.transactions (user_id, server_at);
alter table public.transactions enable row level security;
drop policy if exists "own rows: read" on public.transactions;
drop policy if exists "own rows: add" on public.transactions;
drop policy if exists "own rows: change" on public.transactions;
drop policy if exists "own rows: remove" on public.transactions;
create policy "own rows: read" on public.transactions for select to authenticated using ((select auth.uid()) = user_id);
create policy "own rows: add" on public.transactions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own rows: change" on public.transactions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows: remove" on public.transactions for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------- settings: budget, categories, Tabby plans, goals... one JSON per user ----------
create table if not exists public.settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 200000),
  updated_at bigint not null,
  server_at timestamptz not null default clock_timestamp()
);
alter table public.settings enable row level security;
drop policy if exists "own settings: read" on public.settings;
drop policy if exists "own settings: add" on public.settings;
drop policy if exists "own settings: change" on public.settings;
create policy "own settings: read" on public.settings for select to authenticated using ((select auth.uid()) = user_id);
create policy "own settings: add" on public.settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own settings: change" on public.settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------- server timestamps + a per-user size limit (protects the free 500 MB) ----------
create or replace function public.touch_server_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.server_at := clock_timestamp();
  return new;
end $$;
-- an older edit (from a phone that was offline) never overwrites a newer one
create or replace function public.keep_newest() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.updated_at < old.updated_at then
    return old;
  end if;
  return new;
end $$;
drop trigger if exists transactions_a_keep_newest on public.transactions;
create trigger transactions_a_keep_newest before update on public.transactions for each row execute function public.keep_newest();
drop trigger if exists settings_a_keep_newest on public.settings;
create trigger settings_a_keep_newest before update on public.settings for each row execute function public.keep_newest();

drop trigger if exists transactions_touch on public.transactions;
create trigger transactions_touch before insert or update on public.transactions for each row execute function public.touch_server_at();
drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before insert or update on public.settings for each row execute function public.touch_server_at();

create or replace function public.limit_transactions() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.transactions where user_id = new.user_id) >= 20000 then
    raise exception 'row limit reached (20000 transactions per account)';
  end if;
  return new;
end $$;
drop trigger if exists transactions_limit on public.transactions;
create trigger transactions_limit before insert on public.transactions for each row execute function public.limit_transactions();

-- ---------- delete my account (the app's "Delete account" button) ----------
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();   -- cascades to profiles, transactions, settings
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- the other functions are only used by triggers
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.limit_transactions() from public, anon, authenticated;

-- ---------- admin numbers (added Dec 2026) ----------
-- Only accounts with is_admin = true get numbers back; everyone else gets null.
-- Make yourself admin once, in the SQL editor (put your own email):
--   update public.profiles set is_admin = true where id = (select id from auth.users where email = 'YOUR-EMAIL');
alter table public.profiles add column if not exists is_admin boolean not null default false;
create or replace function public.admin_stats() returns json
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    return null;
  end if;
  return json_build_object(
    'users',    (select count(*) from auth.users),
    'new7',     (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'new30',    (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'active7',  (select count(distinct user_id) from public.transactions where server_at > now() - interval '7 days'),
    'active30', (select count(distinct user_id) from public.transactions where server_at > now() - interval '30 days'),
    'tx',       (select count(*) from public.transactions where not deleted)
  );
end $$;
revoke all on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

-- =====================================================================================
-- Admin dashboard, feedback, error log, monthly email (added Dec 2026)
-- The dashboard shows accounts and counts, never anyone's transactions.
-- =====================================================================================
alter table public.profiles add column if not exists last_seen timestamptz;
alter table public.profiles add column if not exists last_report text;   -- month of the last monthly email, e.g. '2026-11'

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- the app calls this when it opens (at most once an hour is written)
create or replace function public.touch_seen() returns void
language sql security definer set search_path = '' as $$
  update public.profiles set last_seen = now() where id = auth.uid() and (last_seen is null or last_seen < now() - interval '1 hour');
$$;
revoke all on function public.touch_seen() from public, anon;
grant execute on function public.touch_seen() to authenticated;

-- ---------- feedback: "suggest a feature / report a problem" ----------
create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  email text check (length(email) <= 200),
  kind text not null default 'idea' check (kind in ('idea', 'bug', 'other')),
  message text not null check (length(message) between 2 and 2000),
  lang text check (length(lang) <= 8),
  status text not null default 'new' check (status in ('new', 'done')),
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
drop policy if exists "anyone can send feedback" on public.feedback;
create policy "anyone can send feedback" on public.feedback for insert to anon, authenticated
  with check ((user_id is null or user_id = (select auth.uid())) and status = 'new');
create or replace function public.feedback_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.feedback where created_at > now() - interval '1 hour') >= 100 then return null; end if;
  if new.user_id is not null and (select count(*) from public.feedback where user_id = new.user_id and created_at > now() - interval '1 day') >= 10 then return null; end if;
  return new;
end $$;
drop trigger if exists feedback_limit on public.feedback;
create trigger feedback_limit before insert on public.feedback for each row execute function public.feedback_limit();
revoke all on function public.feedback_limit() from public, anon, authenticated;

-- ---------- app errors: crashes reported by the app (same message within a day is counted, not repeated) ----------
create table if not exists public.app_errors (
  id bigint generated always as identity primary key,
  message text not null check (length(message) <= 300),
  stack text check (length(stack) <= 2000),
  url text check (length(url) <= 200),
  ua text check (length(ua) <= 300),
  ver text check (length(ver) <= 40),
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  count int not null default 1,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);
alter table public.app_errors enable row level security;
drop policy if exists "the app can report errors" on public.app_errors;
create policy "the app can report errors" on public.app_errors for insert to anon, authenticated
  with check ((user_id is null or user_id = (select auth.uid())) and count = 1);
create or replace function public.app_errors_merge() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.app_errors set count = count + 1, last_at = now() where message = new.message and last_at > now() - interval '1 day';
  if found then return null; end if;
  if (select count(*) from public.app_errors where created_at > now() - interval '1 hour') >= 300 then return null; end if;
  return new;
end $$;
drop trigger if exists app_errors_merge on public.app_errors;
create trigger app_errors_merge before insert on public.app_errors for each row execute function public.app_errors_merge();
revoke all on function public.app_errors_merge() from public, anon, authenticated;

-- ---------- admin: numbers, charts, accounts, feedback, errors ----------
create or replace function public.admin_stats() returns json
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return null; end if;
  return json_build_object(
    'users',    (select count(*) from auth.users),
    'new7',     (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'new30',    (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'active7',  (select count(*) from auth.users u where greatest(u.last_sign_in_at, (select last_seen from public.profiles p where p.id = u.id), (select max(server_at) from public.transactions t where t.user_id = u.id)) > now() - interval '7 days'),
    'active30', (select count(*) from auth.users u where greatest(u.last_sign_in_at, (select last_seen from public.profiles p where p.id = u.id), (select max(server_at) from public.transactions t where t.user_id = u.id)) > now() - interval '30 days'),
    'tx',       (select count(*) from public.transactions where not deleted),
    'pro',      (select count(*) from public.profiles where plan = 'pro'),
    'feedback', (select count(*) from public.feedback where status = 'new'),
    'errors',   (select coalesce(sum(count), 0) from public.app_errors where last_at > now() - interval '1 day'),
    'reports',  (select count(*) from public.settings where data->>'emailReport' = 'true')
  );
end $$;
revoke all on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

create or replace function public.admin_daily(days int default 30) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return null; end if;
  return (select json_agg(json_build_object('d', d::date,
      'signups', (select count(*) from auth.users where created_at::date = d::date),
      'active', (select count(distinct user_id) from public.transactions where server_at::date = d::date)) order by d)
    from generate_series(current_date - (least(greatest(days, 7), 90) - 1), current_date, interval '1 day') d);
end $$;
revoke all on function public.admin_daily(int) from public, anon;
grant execute on function public.admin_daily(int) to authenticated;

create or replace function public.admin_breakdown() returns json
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return null; end if;
  return json_build_object(
    'langs', (select coalesce(json_agg(json_build_object('k', k, 'n', n) order by n desc), '[]') from (select coalesce(data->>'lang', '?') k, count(*) n from public.settings group by 1) x),
    'curs', (select coalesce(json_agg(json_build_object('k', k, 'n', n) order by n desc), '[]') from (select coalesce(data->>'cur', 'AED') k, count(*) n from public.settings group by 1) x),
    'providers', (select coalesce(json_agg(json_build_object('k', k, 'n', n) order by n desc), '[]') from (select coalesce(raw_app_meta_data->>'provider', 'email') k, count(*) n from auth.users group by 1) x),
    'features', json_build_object(
      'wallets', (select count(*) from public.settings where jsonb_array_length(coalesce(data->'wallets', '[]')) > 0),
      'debts', (select count(*) from public.settings where jsonb_array_length(coalesce(data->'debts', '[]')) > 0),
      'goals', (select count(*) from public.settings where jsonb_array_length(coalesce(data->'goals', '[]')) > 0),
      'tabby', (select count(*) from public.settings where jsonb_array_length(coalesce(data->'plans', '[]')) > 0),
      'challenges', (select count(*) from public.settings where jsonb_array_length(coalesce(data->'challenges', '[]')) > 0),
      'budget', (select count(*) from public.settings where coalesce((data->>'budget')::numeric, 0) > 0))
  );
end $$;
revoke all on function public.admin_breakdown() from public, anon;
grant execute on function public.admin_breakdown() to authenticated;

create or replace function public.admin_users(q text default '', lim int default 50, off int default 0) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return null; end if;
  return json_build_object(
    'total', (select count(*) from auth.users u where coalesce(q, '') = '' or u.email ilike '%' || q || '%'),
    'rows', (select coalesce(json_agg(r), '[]') from (
      select u.id, u.email, u.created_at, u.last_sign_in_at, p.last_seen, coalesce(p.plan, 'free') plan, coalesce(p.is_admin, false) is_admin,
        coalesce(u.raw_app_meta_data->>'provider', 'email') provider, s.data->>'lang' lang, s.data->>'cur' cur,
        (select count(*) from public.transactions t where t.user_id = u.id and not t.deleted) tx,
        (select max(server_at) from public.transactions t where t.user_id = u.id) last_tx
      from auth.users u left join public.profiles p on p.id = u.id left join public.settings s on s.user_id = u.id
      where coalesce(q, '') = '' or u.email ilike '%' || q || '%'
      order by u.created_at desc limit least(greatest(lim, 1), 200) offset greatest(off, 0)) r)
  );
end $$;
revoke all on function public.admin_users(text, int, int) from public, anon;
grant execute on function public.admin_users(text, int, int) to authenticated;

create or replace function public.admin_set_plan(uid uuid, p text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  update public.profiles set plan = p where id = uid;
end $$;
revoke all on function public.admin_set_plan(uuid, text) from public, anon;
grant execute on function public.admin_set_plan(uuid, text) to authenticated;

create or replace function public.admin_feedback(only_new boolean default false) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return null; end if;
  return (select coalesce(json_agg(r), '[]') from (
    select f.id, f.kind, f.message, coalesce(f.email, u.email) email, f.lang, f.status, f.created_at
    from public.feedback f left join auth.users u on u.id = f.user_id
    where not only_new or f.status = 'new' order by f.created_at desc limit 200) r);
end $$;
revoke all on function public.admin_feedback(boolean) from public, anon;
grant execute on function public.admin_feedback(boolean) to authenticated;

create or replace function public.admin_feedback_set(fid bigint, s text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  update public.feedback set status = s where id = fid;
end $$;
revoke all on function public.admin_feedback_set(bigint, text) from public, anon;
grant execute on function public.admin_feedback_set(bigint, text) to authenticated;

create or replace function public.admin_errors() returns json
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return null; end if;
  return (select coalesce(json_agg(r), '[]') from (
    select id, message, stack, url, ua, ver, count, created_at, last_at from public.app_errors order by last_at desc limit 100) r);
end $$;
revoke all on function public.admin_errors() from public, anon;
grant execute on function public.admin_errors() to authenticated;

create or replace function public.admin_errors_clear() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  delete from public.app_errors where true;
end $$;
revoke all on function public.admin_errors_clear() from public, anon;
grant execute on function public.admin_errors_clear() to authenticated;

-- ---------- monthly email: used only by the Netlify function (secret key), never by the app ----------
create or replace function public.report_batch(mon text, lim int default 250, only_user uuid default null) returns json
language plpgsql security definer set search_path = public as $$
declare prev text := to_char((mon || '-01')::date - interval '1 month', 'YYYY-MM');
begin
  return (select coalesce(json_agg(json_build_object(
      'id', c.id, 'email', c.email, 'lang', c.data->>'lang', 'cur', c.data->>'cur', 'budget', c.data->>'budget',
      'spent', (select coalesce(sum((t.data->>'amount')::numeric), 0) from public.transactions t where t.user_id = c.id and not t.deleted and t.data->>'type' = 'expense' and left(t.data->>'date', 7) = mon and jsonb_typeof(t.data->'amount') = 'number'),
      'prev', (select coalesce(sum((t.data->>'amount')::numeric), 0) from public.transactions t where t.user_id = c.id and not t.deleted and t.data->>'type' = 'expense' and left(t.data->>'date', 7) = prev and jsonb_typeof(t.data->'amount') = 'number'),
      'income', (select coalesce(sum((t.data->>'amount')::numeric), 0) from public.transactions t where t.user_id = c.id and not t.deleted and t.data->>'type' = 'income' and left(t.data->>'date', 7) = mon and jsonb_typeof(t.data->'amount') = 'number'),
      'n', (select count(*) from public.transactions t where t.user_id = c.id and not t.deleted and t.data->>'type' = 'expense' and left(t.data->>'date', 7) = mon),
      'cats', (select coalesce(json_agg(json_build_object('c', cat, 'a', amt) order by amt desc), '[]') from (
          select t.data->>'cat' cat, sum((t.data->>'amount')::numeric) amt from public.transactions t
          where t.user_id = c.id and not t.deleted and t.data->>'type' = 'expense' and left(t.data->>'date', 7) = mon and jsonb_typeof(t.data->'amount') = 'number'
          group by 1 order by 2 desc limit 6) x),
      'top', (select coalesce(json_agg(json_build_object('name', nm, 'a', amt, 'd', dt)), '[]') from (
          select t.data->>'name' nm, (t.data->>'amount')::numeric amt, t.data->>'date' dt from public.transactions t
          where t.user_id = c.id and not t.deleted and t.data->>'type' = 'expense' and left(t.data->>'date', 7) = mon and jsonb_typeof(t.data->'amount') = 'number'
          order by 2 desc limit 3) y)
    )), '[]')
    from (select u.id, u.email, s.data from auth.users u join public.settings s on s.user_id = u.id left join public.profiles p on p.id = u.id
          where u.email is not null and (
            (only_user is not null and u.id = only_user) or
            (only_user is null and s.data->>'emailReport' = 'true' and p.last_report is distinct from mon))
          order by u.created_at limit least(greatest(lim, 1), 300)) c);
end $$;
revoke all on function public.report_batch(text, int, uuid) from public, anon, authenticated;
grant execute on function public.report_batch(text, int, uuid) to service_role;

create or replace function public.report_mark(ids uuid[], mon text) returns void
language sql security definer set search_path = public as $$
  update public.profiles set last_report = mon where id = any(ids);
$$;
revoke all on function public.report_mark(uuid[], text) from public, anon, authenticated;
grant execute on function public.report_mark(uuid[], text) to service_role;

-- ====================================================================================
-- Added January 2027: receipt photos, push reminders, shared budgets, visit counts
-- ====================================================================================

-- ---------- receipt photos in the account (only for people who turn it on in Settings) ----------
-- A private bucket. Each person can only reach the folder named after their own account id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('receipts', 'receipts', false, 600000, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = 600000, allowed_mime_types = array['image/jpeg'];
create or replace function public.receipt_room() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 500 from storage.objects where bucket_id = 'receipts' and name like (select auth.uid())::text || '/%';
$$;
revoke all on function public.receipt_room() from public, anon;
grant execute on function public.receipt_room() to authenticated;
drop policy if exists "own receipts: read" on storage.objects;
drop policy if exists "own receipts: add" on storage.objects;
drop policy if exists "own receipts: change" on storage.objects;
drop policy if exists "own receipts: remove" on storage.objects;
create policy "own receipts: read" on storage.objects for select to authenticated using (bucket_id = 'receipts' and split_part(name, '/', 1) = (select auth.uid())::text);
create policy "own receipts: add" on storage.objects for insert to authenticated with check (bucket_id = 'receipts' and split_part(name, '/', 1) = (select auth.uid())::text and public.receipt_room());
create policy "own receipts: change" on storage.objects for update to authenticated using (bucket_id = 'receipts' and split_part(name, '/', 1) = (select auth.uid())::text) with check (bucket_id = 'receipts' and split_part(name, '/', 1) = (select auth.uid())::text);
create policy "own receipts: remove" on storage.objects for delete to authenticated using (bucket_id = 'receipts' and split_part(name, '/', 1) = (select auth.uid())::text);

-- ---------- push reminders ----------
-- One row per phone/browser that allowed reminders. Nobody reads this table from the app; it goes through the functions below.
create table if not exists public.push_subs (
  endpoint text primary key check (length(endpoint) < 1000),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  tz text not null default 'Asia/Dubai',
  last_day date,
  created_at timestamptz not null default now()
);
create index if not exists push_subs_user on public.push_subs (user_id);
alter table public.push_subs enable row level security;
-- which reminders a person already got (so each comes once, whichever device showed it)
create table if not exists public.push_log (
  user_id uuid not null references auth.users (id) on delete cascade,
  rid text not null check (length(rid) < 200),
  at timestamptz not null default now(),
  primary key (user_id, rid)
);
alter table public.push_log enable row level security;
revoke all on public.push_subs, public.push_log from anon, authenticated;

-- only the real push services: our server sends requests to this address
create or replace function public.push_save(ep text, k text, a text, zone text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if ep !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com|web\.push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)/' then
    raise exception 'unknown push service';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = zone) then zone := 'Asia/Dubai'; end if;
  insert into public.push_subs (endpoint, user_id, p256dh, auth, tz) values (ep, auth.uid(), k, a, zone)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, tz = excluded.tz;
  delete from public.push_subs where user_id = auth.uid() and endpoint not in
    (select endpoint from public.push_subs where user_id = auth.uid() order by (endpoint = ep) desc, created_at desc limit 8);
end $$;
create or replace function public.push_drop(ep text) returns void
language sql security definer set search_path = '' as $$ delete from public.push_subs where endpoint = ep and user_id = auth.uid(); $$;
create or replace function public.push_seen(ids text[]) returns void
language sql security definer set search_path = '' as $$
  insert into public.push_log (user_id, rid) select auth.uid(), x from unnest(ids[1:50]) x where auth.uid() is not null and length(x) < 200 on conflict do nothing;
$$;
revoke all on function public.push_save(text, text, text, text), public.push_drop(text), public.push_seen(text[]) from public, anon;
grant execute on function public.push_save(text, text, text, text), public.push_drop(text), public.push_seen(text[]) to authenticated;

-- for the server (push-reminders): people whose clock shows 9 to 11 in the morning and who were not handled today
create or replace function public.push_batch(lim int default 200) returns json
language sql security definer set search_path = '' as $$
  select coalesce(json_agg(x), '[]') from (
    select s.user_id as id, st.data as st, max(((now() at time zone s.tz)::date)::text) as day,
      json_agg(json_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)) as subs,
      (select coalesce(json_agg(l.rid), '[]') from public.push_log l where l.user_id = s.user_id) as seen
    from public.push_subs s join public.settings st on st.user_id = s.user_id
    where st.data->>'notify' = 'true' and extract(hour from now() at time zone s.tz) between 9 and 11
      and (s.last_day is null or s.last_day < (now() at time zone s.tz)::date)
    group by s.user_id, st.data limit least(lim, 500)) x;
$$;
create or replace function public.push_done(uid uuid, ids text[], gone text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.push_log (user_id, rid) select uid, x from unnest(ids) x on conflict do nothing;
  delete from public.push_subs where endpoint = any (gone);
  update public.push_subs set last_day = (now() at time zone tz)::date where user_id = uid;
  delete from public.push_log where user_id = uid and at < now() - interval '120 days';
end $$;
revoke all on function public.push_batch(int), public.push_done(uuid, text[], text[]) from public, anon, authenticated;
grant execute on function public.push_batch(int), public.push_done(uuid, text[], text[]) to service_role;

-- ---------- shared budgets (couples, flatmates) ----------
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 40),
  budget numeric not null default 0 check (budget >= 0 and budget < 1e9),
  cur text not null default 'AED' check (length(cur) = 3),
  code text not null unique,
  owner uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 30),
  joined_at timestamptz not null default now(),
  left_at timestamptz,                                   -- kept after leaving, so old expenses still add up
  primary key (group_id, user_id)
);
create table if not exists public.group_expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  kind text not null default 'expense' check (kind in ('expense', 'settle')),
  name text not null default '' check (length(name) <= 80),
  amount numeric not null check (amount > 0 and amount < 1e9),
  cat text not null default 'Other' check (length(cat) <= 60),
  date date not null,
  paid_by uuid not null,                                 -- no link to auth.users: stays when an account is deleted
  among uuid[] not null default '{}',                    -- who shares it (set by the database: everyone in the group that day; for 'settle': who got the money)
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists group_expenses_group on public.group_expenses (group_id, date);
create index if not exists group_members_user on public.group_members (user_id);
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_expenses enable row level security;

create or replace function public.in_group(gid uuid, uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members where group_id = gid and user_id = uid and left_at is null);
$$;
revoke all on function public.in_group(uuid, uuid) from public, anon;
grant execute on function public.in_group(uuid, uuid) to authenticated;

drop policy if exists "members: read group" on public.groups;
drop policy if exists "members: read members" on public.group_members;
drop policy if exists "members: read expenses" on public.group_expenses;
drop policy if exists "members: add expenses" on public.group_expenses;
drop policy if exists "members: remove own expenses" on public.group_expenses;
create policy "members: read group" on public.groups for select to authenticated using (public.in_group(id));
create policy "members: read members" on public.group_members for select to authenticated using (public.in_group(group_id));
create policy "members: read expenses" on public.group_expenses for select to authenticated using (public.in_group(group_id));
create policy "members: add expenses" on public.group_expenses for insert to authenticated with check (public.in_group(group_id) and created_by = (select auth.uid()) and public.in_group(group_id, paid_by));
create policy "members: remove own expenses" on public.group_expenses for delete to authenticated using (public.in_group(group_id) and created_by = (select auth.uid()));
-- groups and members are only changed through the functions below
grant select on public.groups, public.group_members to authenticated;
grant select, insert, delete on public.group_expenses to authenticated;

create or replace function public.group_expense_check() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.group_expenses where group_id = new.group_id) >= 5000 then raise exception 'group is full'; end if;
  if new.kind = 'settle' then
    if coalesce(array_length(new.among, 1), 0) <> 1 or new.among[1] = new.paid_by or not public.in_group(new.group_id, new.among[1]) then raise exception 'bad settlement'; end if;
  else
    new.among := array(select user_id from public.group_members where group_id = new.group_id and left_at is null);
  end if;
  return new;
end $$;
revoke all on function public.group_expense_check() from public, anon, authenticated;
drop trigger if exists group_expense_check on public.group_expenses;
create trigger group_expense_check before insert on public.group_expenses for each row execute function public.group_expense_check();

create or replace function public.group_new_code() returns text
language sql volatile set search_path = '' as $$ select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)); $$;
revoke all on function public.group_new_code() from public, anon, authenticated;

create or replace function public.group_create(title text, me text, lim numeric default 0, c text default 'AED') returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if (select count(*) from public.group_members where user_id = auth.uid() and left_at is null) >= 5 then raise exception 'too many groups'; end if;
  insert into public.groups (name, budget, cur, code, owner) values (btrim(title), coalesce(lim, 0), c, public.group_new_code(), auth.uid()) returning id into gid;
  insert into public.group_members (group_id, user_id, name) values (gid, auth.uid(), btrim(me));
  return gid;
end $$;
create or replace function public.group_join(invite text, me text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into gid from public.groups where code = upper(btrim(invite)) for update;
  if gid is null then raise exception 'wrong code'; end if;
  if public.in_group(gid) then return gid; end if;
  if (select count(*) from public.group_members where group_id = gid and left_at is null) >= 10 then raise exception 'group is full'; end if;
  if (select count(*) from public.group_members where user_id = auth.uid() and left_at is null) >= 5 then raise exception 'too many groups'; end if;
  insert into public.group_members (group_id, user_id, name) values (gid, auth.uid(), btrim(me))
    on conflict (group_id, user_id) do update set left_at = null, name = excluded.name;
  return gid;
end $$;
create or replace function public.group_edit(gid uuid, title text, lim numeric) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.in_group(gid) then raise exception 'not a member'; end if;
  update public.groups set name = btrim(title), budget = coalesce(lim, 0) where id = gid;
end $$;
-- leave, or (the owner) remove someone. The invite code changes, so a removed person can't walk back in.
create or replace function public.group_leave(gid uuid, who uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare target uuid := coalesce(who, auth.uid());
begin
  if not public.in_group(gid) then raise exception 'not a member'; end if;
  if target <> auth.uid() and not exists (select 1 from public.groups where id = gid and owner = auth.uid()) then raise exception 'only the owner can remove people'; end if;
  update public.group_members set left_at = now() where group_id = gid and user_id = target and left_at is null;
  if not exists (select 1 from public.group_members where group_id = gid and left_at is null) then
    delete from public.groups where id = gid;
  else
    update public.groups set code = public.group_new_code(),
      owner = case when owner is null or owner = target then (select user_id from public.group_members where group_id = gid and left_at is null order by joined_at limit 1) else owner end
      where id = gid;
  end if;
end $$;
revoke all on function public.group_create(text, text, numeric, text), public.group_join(text, text), public.group_edit(uuid, text, numeric), public.group_leave(uuid, uuid) from public, anon;
grant execute on function public.group_create(text, text, numeric, text), public.group_join(text, text), public.group_edit(uuid, text, numeric), public.group_leave(uuid, uuid) to authenticated;

-- when an account is deleted: a group nobody is left in goes too, otherwise someone else becomes the owner
create or replace function public.group_member_gone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.group_members where group_id = old.group_id and left_at is null) then
    delete from public.groups where id = old.group_id;
  else
    update public.groups g set owner = (select user_id from public.group_members where group_id = old.group_id and left_at is null order by joined_at limit 1)
      where id = old.group_id and (owner is null or owner = old.user_id);
  end if;
  return null;
end $$;
revoke all on function public.group_member_gone() from public, anon, authenticated;
drop trigger if exists group_member_gone on public.group_members;
create trigger group_member_gone after delete on public.group_members for each row execute function public.group_member_gone();

-- ---------- visit counts: numbers per day only. No cookies, no addresses, nothing about who ----------
create table if not exists public.visit_counts (
  day date not null default current_date,
  kind text not null,
  n int not null default 0,
  primary key (day, kind)
);
alter table public.visit_counts enable row level security;
revoke all on public.visit_counts from anon, authenticated;
create or replace function public.hit(k text) returns void
language sql security definer set search_path = '' as $$
  insert into public.visit_counts as v (kind, n) select k, 1 where k in ('welcome', 'guide', 'local', 'signup', 'install')
    on conflict (day, kind) do update set n = least(v.n + 1, 1000000);
$$;
revoke all on function public.hit(text) from public;
grant execute on function public.hit(text) to anon, authenticated;
create or replace function public.admin_visits(days int default 30) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return null; end if;
  return json_build_object(
    'kinds', (select coalesce(json_object_agg(kind, s), '{}') from (select kind, sum(n) s from public.visit_counts where day > current_date - days group by 1) x),
    'accounts', (select count(*) from auth.users where created_at > current_date - days),
    'push', (select count(distinct user_id) from public.push_subs),
    'groups', (select count(*) from public.groups),
    'receipts', (select count(*) from public.settings where data->>'cloudRcp' = 'true'));
end $$;
revoke all on function public.admin_visits(int) from public, anon;
grant execute on function public.admin_visits(int) to authenticated;
