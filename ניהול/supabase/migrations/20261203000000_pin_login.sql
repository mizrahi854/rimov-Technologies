-- Quick sign-in with a 4-digit code instead of email + password.
--
-- The database never sees the code. The server stores:
--   lookup : HMAC-SHA256(server secret, code) — finds the row; useless without the secret.
--   box    : the account password, AES-GCM-encrypted with a key derived from the
--            server secret AND the code. A database leak alone opens nothing.
-- Guessing is limited for all codes together: 5 wrong codes lock code sign-in for
-- 30 minutes, and 20 wrong codes since the last success turn every code off
-- (email + password still works, and the code can be set again).

create table public.app_pin_logins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  lookup     text not null unique check (lookup ~ '^[0-9a-f]{64}$'),
  box        text not null check (char_length(box) between 20 and 2000),
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create table public.app_pin_guard (
  id           boolean primary key default true check (id),
  failures     integer not null default 0,
  total_fails  integer not null default 0,
  locked_until timestamptz
);
insert into public.app_pin_guard (id) values (true) on conflict do nothing;

alter table public.app_pin_logins enable row level security;
alter table public.app_pin_guard enable row level security;
revoke all on public.app_pin_logins, public.app_pin_guard from anon, authenticated, public;

-- Signed in: is a code set for me?
create or replace function public.app_pin_status()
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object('enabled', exists (select 1 from public.app_pin_logins where user_id = auth.uid()),
                            'createdAt', (select created_at from public.app_pin_logins where user_id = auth.uid()))
$$;

-- Signed in: set or replace my code. Returns {ok:false, reason:'taken'} if another account uses it.
create or replace function public.app_pin_set(p_lookup text, p_box text, p_email text)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if exists (select 1 from public.app_pin_logins where lookup = p_lookup and user_id <> auth.uid()) then
    return jsonb_build_object('ok', false, 'reason', 'taken');
  end if;
  insert into public.app_pin_logins (user_id, email, lookup, box)
  values (auth.uid(), lower(btrim(p_email)), p_lookup, p_box)
  on conflict (user_id) do update set lookup = excluded.lookup, box = excluded.box, email = excluded.email, created_at = now();
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.app_pin_clear()
returns jsonb
language sql volatile security definer
set search_path = public
as $$
  with d as (delete from public.app_pin_logins where user_id = auth.uid() returning 1)
  select jsonb_build_object('cleared', exists (select 1 from d))
$$;

-- Anonymous: try a code. {status:'ok', email, box} | {status:'wrong'} | {status:'locked', until} | {status:'off'}.
create or replace function public.app_pin_attempt(p_lookup text)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare g public.app_pin_guard; v public.app_pin_logins;
begin
  select * into g from public.app_pin_guard where id for update;
  if g.locked_until is not null and g.locked_until > now() then
    return jsonb_build_object('status', 'locked', 'until', g.locked_until);
  end if;
  if not exists (select 1 from public.app_pin_logins) then
    return jsonb_build_object('status', 'off');
  end if;
  select * into v from public.app_pin_logins where lookup = p_lookup;
  if v.user_id is null then
    update public.app_pin_guard set
      failures = case when failures + 1 >= 5 then 0 else failures + 1 end,
      locked_until = case when failures + 1 >= 5 then now() + interval '30 minutes' else locked_until end,
      total_fails = total_fails + 1
    where id;
    if g.total_fails + 1 >= 20 then
      delete from public.app_pin_logins;
      update public.app_pin_guard set total_fails = 0, failures = 0 where id;
      return jsonb_build_object('status', 'off');
    end if;
    return jsonb_build_object('status', case when g.failures + 1 >= 5 then 'locked' else 'wrong' end,
                              'until', case when g.failures + 1 >= 5 then now() + interval '30 minutes' end,
                              'left', greatest(0, 4 - g.failures));
  end if;
  update public.app_pin_guard set failures = 0, total_fails = 0, locked_until = null where id;
  update public.app_pin_logins set last_used_at = now() where user_id = v.user_id;
  return jsonb_build_object('status', 'ok', 'email', v.email, 'box', v.box);
end;
$$;

-- Server only: the stored password no longer works (it was changed) → drop that code.
create or replace function public.app_pin_forget(p_lookup text)
returns void
language sql volatile security definer
set search_path = public
as $$ delete from public.app_pin_logins where lookup = p_lookup $$;

revoke execute on function public.app_pin_status(), public.app_pin_set(text, text, text), public.app_pin_clear(),
  public.app_pin_attempt(text), public.app_pin_forget(text) from public, anon, authenticated;
grant execute on function public.app_pin_status(), public.app_pin_set(text, text, text), public.app_pin_clear() to authenticated;
grant execute on function public.app_pin_attempt(text), public.app_pin_forget(text) to anon;
