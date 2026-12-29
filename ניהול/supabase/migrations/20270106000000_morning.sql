-- One morning summary instead of two notifications, at an hour the owner chooses (Israel time).
create table if not exists public.crm_morning (
  id boolean primary key default true check (id),
  at time not null default '10:00',
  enabled boolean not null default true,
  sent_on date,
  -- what was ticked, and for which day; another day starts clean
  day date,
  story boolean not null default false,
  reel boolean not null default false,
  -- "another idea" moves the list on
  skip integer not null default 0 check (skip between 0 and 100000)
);
alter table public.crm_morning enable row level security;
revoke all on public.crm_morning from public, anon, authenticated;
-- the older notification already went out today, so the first summary comes tomorrow
insert into public.crm_morning (id, sent_on) values (true, public.crm_today()) on conflict do nothing;

create or replace function public.crm_morning_get()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare m public.crm_morning;
begin
  perform public.crm_require_owner();
  select * into m from public.crm_morning;
  return jsonb_build_object('at', to_char(m.at, 'HH24:MI'), 'enabled', m.enabled, 'skip', m.skip,
    'story', m.story and m.day = public.crm_today(), 'reel', m.reel and m.day = public.crm_today());
end $$;

create or replace function public.crm_morning_set(p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_today date := public.crm_today(); v_at time;
begin
  perform public.crm_require_owner();
  if p_data ? 'at' then
    if (p_data ->> 'at') !~ '^([01]\d|2[0-3]):[0-5]\d$' then raise exception 'time' using errcode = '22023'; end if;
    v_at := (p_data ->> 'at')::time;
    -- an hour that already passed starts tomorrow; one still ahead rings today, even if today's was sent
    update public.crm_morning set at = v_at,
      sent_on = case when v_at <= (now() at time zone 'Asia/Jerusalem')::time then v_today end where at <> v_at;
  end if;
  if p_data ? 'enabled' then update public.crm_morning set enabled = (p_data ->> 'enabled')::boolean; end if;
  if p_data ? 'story' or p_data ? 'reel' then
    update public.crm_morning set
      story = coalesce((p_data ->> 'story')::boolean, story and day = v_today, false),
      reel = coalesce((p_data ->> 'reel')::boolean, reel and day = v_today, false),
      day = v_today;
  end if;
  if (p_data ->> 'next')::boolean then update public.crm_morning set skip = (skip + 1) % 100000; end if;
  return public.crm_morning_get();
end $$;

-- p_now is for tests; the clock calls it without arguments
drop function if exists public.push_daily(integer);
create or replace function public.push_daily(p_now timestamptz default now())
returns boolean language plpgsql volatile security definer set search_path = public as $$
declare
  v_local timestamp := p_now at time zone 'Asia/Jerusalem';
  v_day date := v_local::date;
  v_end timestamptz := (v_day + 1)::timestamp at time zone 'Asia/Jerusalem';
  t integer; r integer; l integer; c integer;
begin
  -- up to an hour late still counts (a short outage), more than that waits for tomorrow
  update public.crm_morning set sent_on = v_day
   where enabled and sent_on is distinct from v_day and v_local >= v_day + at and v_local < v_day + at + interval '1 hour';
  if not found then return false; end if;

  select count(*) into t from public.crm_tasks where status not in ('done', 'cancelled');
  select count(*) into r from public.crm_reminders where state = 'open' and due_at < v_end;
  select count(*) into l from public.site_leads where status not in ('won', 'irrelevant') and next_action_at < v_end;
  select count(*) into c from public.crm_change_requests where done_at is null;
  perform public.push_portal('סיכום הבוקר שלך', concat_ws(' · ', 'להעלות סטורי', 'רעיון לרילס',
    case when t = 1 then 'משימה אחת' when t > 1 then t || ' משימות' end,
    case when r = 1 then 'תזכורת אחת' when r > 1 then r || ' תזכורות' end,
    case when l = 1 then 'ליד אחד לחזור אליו' when l > 1 then l || ' לידים לחזור אליהם' end,
    case when c = 1 then 'בקשה מלקוח' when c > 1 then c || ' בקשות מלקוחות' end), '/crm/morning');
  return true;
end $$;

revoke all on function public.push_daily(timestamptz), public.crm_morning_get(), public.crm_morning_set(jsonb) from public, anon, authenticated;
grant execute on function public.crm_morning_get(), public.crm_morning_set(jsonb) to authenticated;

do $$
begin
  if to_regnamespace('cron') is not null then perform cron.schedule('push-daily', '* * * * *', 'select public.push_daily()'); end if;
end $$;
