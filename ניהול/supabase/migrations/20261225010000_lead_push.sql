-- A phone notification for every new lead.
-- Insert on site_leads → push_outbox row with a one-time token → pg_net calls the app → the app claims the token, sends, reports back.
create table public.push_subscriptions (
  endpoint   text primary key check (char_length(endpoint) <= 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/'),
  p256dh     text not null check (p256dh ~ '^[A-Za-z0-9_=-]{40,200}$'),
  auth       text not null check (auth ~ '^[A-Za-z0-9_=-]{10,100}$'),
  user_id    uuid not null references auth.users (id) on delete cascade,
  label      text check (char_length(label) <= 60),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user on public.push_subscriptions (user_id);
create table public.push_outbox (
  token       text primary key default replace(gen_random_uuid()::text, '-', ''),
  kind        text not null check (kind in ('lead', 'test')),
  lead_id     uuid references public.site_leads (id) on delete cascade,
  created_at  timestamptz not null default now(),
  claimed_at  timestamptz,
  finished_at timestamptz,
  sent        integer
);
create index push_outbox_lead on public.push_outbox (lead_id);
create index push_outbox_waiting on public.push_outbox (created_at) where claimed_at is null;
alter table public.push_subscriptions enable row level security;
alter table public.push_outbox enable row level security;
revoke all on public.push_subscriptions, public.push_outbox from public, anon, authenticated;

create or replace function public.push_save(p_endpoint text, p_p256dh text, p_auth text, p_label text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  if not exists (select 1 from public.push_subscriptions where endpoint = p_endpoint)
     and (select count(*) from public.push_subscriptions where user_id = auth.uid()) >= 10 then
    raise exception 'too many devices' using errcode = '22023';
  end if;
  insert into public.push_subscriptions (endpoint, p256dh, auth, user_id, label) values (p_endpoint, p_p256dh, p_auth, auth.uid(), left(p_label, 60))
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, user_id = excluded.user_id, label = excluded.label;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.push_remove(p_endpoint text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.push_known(p_endpoint text)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return exists (select 1 from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid());
end $$;

create or replace function public.push_test()
returns text language plpgsql volatile security definer set search_path = public as $$
declare v text;
begin
  perform public.crm_require_owner();
  insert into public.push_outbox (kind) values ('test') returning token into v;
  return v;
end $$;

-- The token works once, for an hour, and is the only way in.
create or replace function public.push_claim(p_token text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare o public.push_outbox; l public.site_leads;
begin
  update public.push_outbox set claimed_at = now()
   where token = p_token and claimed_at is null and created_at > now() - interval '1 hour' returning * into o;
  if o.token is null then return null; end if;
  if o.lead_id is not null then select * into l from public.site_leads where id = o.lead_id; end if;
  return jsonb_build_object(
    'kind', o.kind, 'leadId', o.lead_id,
    'name', coalesce(nullif(btrim(l.contact_name), ''), nullif(btrim(l.business_name), ''), l.phone),
    'message', left(coalesce(nullif(btrim(l.message), ''), l.industry, l.phone, ''), 140),
    'subs', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb) from public.push_subscriptions s));
end $$;

create or replace function public.push_finish(p_token text, p_sent integer, p_dead text[])
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  update public.push_outbox set finished_at = now(), sent = p_sent where token = p_token and claimed_at is not null and finished_at is null;
  if not found then return; end if;
  delete from public.push_subscriptions where endpoint = any (p_dead);
  delete from public.push_outbox where created_at < now() - interval '30 days';
end $$;

-- pg_net exists on the server only; the local database simply skips the call.
create or replace function public.push_post(p_token text)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if to_regnamespace('net') is null then return; end if;
  execute 'select net.http_post(url := $1, body := $2, timeout_milliseconds := 20000)'
    using 'https://rimov-app.vercel.app/app/api/push/deliver', jsonb_build_object('token', p_token);
end $$;

-- A failure here must never lose the lead itself.
create or replace function public.push_on_lead()
returns trigger language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if new.source = 'manual' or not exists (select 1 from public.push_subscriptions) then return new; end if;
  begin
    insert into public.push_outbox (kind, lead_id) values ('lead', new.id) returning token into v;
    perform public.push_post(v);
  exception when others then raise warning 'push_on_lead: %', sqlerrm;
  end;
  return new;
end $$;
create trigger site_leads_push after insert on public.site_leads for each row execute function public.push_on_lead();

-- Second chance for a call that did not get through.
create or replace function public.push_retry()
returns void language sql volatile security definer set search_path = public as $$
  select public.push_post(token) from public.push_outbox
   where claimed_at is null and kind = 'lead' and created_at between now() - interval '55 minutes' and now() - interval '90 seconds' limit 20
$$;

revoke all on function public.push_post(text), public.push_on_lead(), public.push_retry() from public, anon, authenticated;
revoke all on function public.push_save(text, text, text, text), public.push_remove(text), public.push_known(text), public.push_test() from public, anon;
grant execute on function public.push_save(text, text, text, text), public.push_remove(text), public.push_known(text), public.push_test() to authenticated;
revoke all on function public.push_claim(text), public.push_finish(text, integer, text[]) from public;
grant execute on function public.push_claim(text), public.push_finish(text, integer, text[]) to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net; end if;
  if to_regnamespace('cron') is not null then perform cron.schedule('push-retry', '*/2 * * * *', 'select public.push_retry()'); end if;
end $$;
