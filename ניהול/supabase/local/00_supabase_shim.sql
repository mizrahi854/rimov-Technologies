-- Local-only shim that mimics the parts of Supabase the migrations rely on.
-- Used by the PGlite development database and by the DB tests. Never run this on Supabase.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;

create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  created_at timestamptz not null default now()
);
-- Supabase sets this when the address is confirmed. Local internal users count as confirmed.
alter table auth.users add column if not exists email_confirmed_at timestamptz;

-- Local-only stand-in for Supabase Auth's password logins and email links (portal sign-up,
-- verification and reset). Never exists on Supabase. Mail goes to auth.local_mail (dev mailbox).
create table if not exists auth.local_credentials (
  user_id uuid primary key references auth.users (id) on delete cascade,
  password_hash text not null,
  updated_at timestamptz not null default now()
);
create table if not exists auth.local_tokens (
  token_sha256 text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  purpose text not null check (purpose in ('verify', 'reset')),
  expires_at timestamptz not null,
  used_at timestamptz
);
create table if not exists auth.local_mail (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  to_email text not null,
  subject text not null,
  link text not null
);
revoke all on auth.local_credentials, auth.local_tokens, auth.local_mail from anon, authenticated;

create or replace function auth.uid() returns uuid
language sql stable
as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
$$;

grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;

-- Minimal Supabase Storage shape so the media migration runs locally.
-- Local files are stored on disk in .local-db/media; these tables stay empty.
create schema if not exists storage;
create table if not exists storage.buckets (
  id text primary key, name text not null, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id),
  name text, owner uuid, created_at timestamptz default now()
);
alter table storage.objects enable row level security;
create or replace function storage.foldername(name text) returns text[]
language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
