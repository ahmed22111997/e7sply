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
