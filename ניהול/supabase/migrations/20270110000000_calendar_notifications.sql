-- יומן, מרכז התראות, יעדים, מדדים. Everything the calendar shows is read from where it already lives (projects, tasks,
-- charges, renewals, leads); only what has no other home is stored here as an event.

create or replace function public.crm_il(p timestamptz) returns date language sql stable set search_path = public as
$$ select (p at time zone 'Asia/Jerusalem')::date $$;

-- ───────────────────────── Events ─────────────────────────
create table public.crm_events (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  title        text not null check (char_length(btrim(title)) between 1 and 160),
  category     text not null default 'meeting' check (category in ('meeting', 'call', 'task', 'delivery', 'payment', 'renewal', 'content', 'marketing', 'goal', 'personal')),
  starts_at    timestamptz not null,
  ends_at      timestamptz,
  all_day      boolean not null default false,
  place        text check (char_length(place) <= 300),
  note         text check (char_length(note) <= 2000),
  client_id    uuid references public.crm_clients (id) on delete set null,
  project_id   uuid references public.crm_projects (id) on delete set null,
  lead_id      uuid references public.site_leads (id) on delete set null,
  repeat       text not null default 'none' check (repeat in ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  repeat_until date,
  skips        date[] not null default '{}',
  remind       integer[] not null default '{1440}' check (cardinality(remind) <= 6 and 0 <= all (remind) and 60480 >= all (remind)),
  archived_at  timestamptz,
  constraint crm_events_span check (ends_at is null or ends_at >= starts_at)
);
create index crm_events_start on public.crm_events (starts_at) where archived_at is null;

-- Every day the event falls on, in Israeli time: the clock hour stays the same in summer and winter.
create or replace function public.crm_event_days(e public.crm_events, p_from date, p_to date)
returns table (day date, at timestamptz, end_day date) language sql stable set search_path = public as $$
  with b as (select e.starts_at at time zone 'Asia/Jerusalem' l, coalesce(public.crm_il(e.ends_at) - public.crm_il(e.starts_at), 0) span,
                    case e.repeat when 'daily' then interval '1 day' when 'weekly' then interval '7 days' when 'monthly' then interval '1 month' else interval '1 year' end step),
  r as (select b.*, case e.repeat when 'none' then 0 when 'daily' then p_to - l::date when 'weekly' then (p_to - l::date) / 7
                      when 'monthly' then ((extract(year from p_to) - extract(year from l)) * 12 + extract(month from p_to) - extract(month from l))::integer
                      else (extract(year from p_to) - extract(year from l))::integer end hi,
                    case e.repeat when 'daily' then p_from - span - l::date when 'weekly' then (p_from - span - l::date) / 7 - 1
                      when 'monthly' then ((extract(year from p_from) - extract(year from l)) * 12 + extract(month from p_from) - extract(month from l))::integer - 2 - span / 28
                      else 0 end lo from b)
  select (l + n * step)::date, (l + n * step) at time zone 'Asia/Jerusalem', (l + n * step)::date + span
    from r, generate_series(greatest(lo, 0), hi) n
   where (l + n * step)::date <= p_to and (l + n * step)::date + span >= p_from
     and (e.repeat_until is null or (l + n * step)::date <= e.repeat_until) and not (l + n * step)::date = any (e.skips)
$$;

-- ───────────────────────── Content plan (shown in the calendar) ─────────────────────────
create table public.crm_campaigns (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(btrim(name)) between 1 and 120),
  goal        text check (char_length(goal) <= 500),
  starts_on   date,
  ends_on     date,
  budget_agorot bigint check (budget_agorot >= 0),
  archived_at timestamptz,
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create table public.crm_content (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  title        text not null check (char_length(btrim(title)) between 1 and 160),
  kind         text not null default 'post' check (kind in ('post', 'reel', 'story', 'carousel', 'article', 'other')),
  state        text not null default 'idea' check (state in ('idea', 'draft', 'ready', 'published')),
  publish_at   timestamptz,
  caption      text check (char_length(caption) <= 4000),
  asset_url    text check (asset_url ~ '^(https://|/)' and char_length(asset_url) <= 600),
  link         text check (link ~ '^https://' and char_length(link) <= 600),
  campaign_id  uuid references public.crm_campaigns (id) on delete set null,
  reach        integer check (reach >= 0),
  likes        integer check (likes >= 0),
  saves        integer check (saves >= 0),
  replies      integer check (replies >= 0),
  published_at timestamptz,
  archived_at  timestamptz
);
create index crm_content_day on public.crm_content (publish_at) where archived_at is null;

-- ───────────────────────── Goals ─────────────────────────
create table public.crm_goals (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  title       text not null check (char_length(btrim(title)) between 1 and 120),
  scope       text not null default 'business' check (scope in ('business', 'personal')),
  period      text not null check (period in ('day', 'week', 'month', 'quarter', 'year')),
  starts_on   date not null,
  ends_on     date not null,
  -- 'manual' is the only one typed in by hand; the rest are counted from the system itself
  metric      text not null default 'manual' check (metric in ('manual', 'income', 'profit', 'paying_clients', 'care_clients', 'mrr', 'google_reviews', 'reviews',
                'instagram_followers', 'new_leads', 'deals', 'projects_done', 'tasks_done', 'hours', 'content')),
  unit        text not null default 'count' check (unit in ('ils', 'count')),
  target      bigint not null check (target > 0),
  note        text check (char_length(note) <= 1000),
  achieved_at timestamptz,
  archived_at timestamptz,
  check (ends_on >= starts_on)
);
create index crm_goals_span on public.crm_goals (starts_on, ends_on) where archived_at is null;
create table public.crm_goal_marks (
  goal_id uuid not null references public.crm_goals (id) on delete cascade,
  day     date not null,
  value   bigint not null check (value >= 0),
  primary key (goal_id, day)
);
-- Numbers no connected service gives us: typed in by the owner and shown as such.
create table public.crm_metrics (
  metric text not null check (metric in ('instagram_followers', 'instagram_reach', 'instagram_visits')),
  day    date not null,
  value  bigint not null check (value >= 0),
  primary key (metric, day)
);

-- ───────────────────────── Notifications ─────────────────────────
create table public.crm_notifications (
  id            uuid primary key default gen_random_uuid(),
  key           text not null unique,
  created_at    timestamptz not null default now(),
  kind          text not null,
  title         text not null check (char_length(title) <= 200),
  body          text check (char_length(body) <= 400),
  path          text not null check (path ~ '^/'),
  source        text,
  source_id     uuid,
  read_at       timestamptz,
  snoozed_until timestamptz,
  pushed_at     timestamptz
);
create index crm_notifications_open on public.crm_notifications (created_at desc) where read_at is null;

alter table public.crm_events enable row level security;
alter table public.crm_campaigns enable row level security;
alter table public.crm_content enable row level security;
alter table public.crm_goals enable row level security;
alter table public.crm_goal_marks enable row level security;
alter table public.crm_metrics enable row level security;
alter table public.crm_notifications enable row level security;
revoke all on public.crm_events, public.crm_campaigns, public.crm_content, public.crm_goals, public.crm_goal_marks, public.crm_metrics, public.crm_notifications
  from public, anon, authenticated;

-- ───────────────────────── Calendar ─────────────────────────
create or replace function public.crm_calendar_items(p_from date, p_to date)
returns setof jsonb language sql stable security definer set search_path = public as $$
  with x as (
    select 'event' source, e.id, e.title, e.category, d.day, d.end_day, case when e.all_day then null else d.at end at, e.client_id, e.project_id,
           e.note, null::bigint agorot, '/crm/calendar?day=' || d.day path, false done, true movable, to_jsonb(e) - 'created_at' - 'updated_at' - 'archived_at' raw
      from public.crm_events e, public.crm_event_days(e, p_from, p_to) d where e.archived_at is null
    union all
    select 'project', p.id, 'מסירה: ' || p.title, 'delivery', p.due_on, p.due_on, null, p.client_id, p.id, null, null, '/crm/projects/' || p.id, p.status = 'done', true, null
      from public.crm_projects p where p.due_on between p_from and p_to and p.status <> 'cancelled' and p.archived_at is null
    union all
    select 'task', t.id, t.title, 'task', public.crm_il(t.due_at), public.crm_il(t.due_at), t.due_at, t.client_id, t.project_id, null, null,
           case when t.project_id is not null then '/crm/projects/' || t.project_id else '/crm/tasks' end, t.status = 'done', true, null
      from public.crm_tasks t where public.crm_il(t.due_at) between p_from and p_to and t.status <> 'cancelled'
    union all
    select 'reminder', r.id, r.label, case when r.kind = 'call' then 'call' else 'task' end, public.crm_il(r.due_at), public.crm_il(r.due_at), r.due_at, r.client_id, r.project_id, null, null,
           case when r.client_id is not null then '/crm/clients/' || r.client_id else '/crm' end, false, true, null
      from public.crm_reminders r where r.state = 'open' and public.crm_il(r.due_at) between p_from and p_to
    union all
    select 'lead', l.id, coalesce(l.next_action, 'לחזור') || ': ' || coalesce(l.contact_name, l.business_name, l.phone, l.email), 'call',
           public.crm_il(l.next_action_at), public.crm_il(l.next_action_at), l.next_action_at, null, null, null, null, '/crm/leads?open=' || l.id, false, true, null
      from public.site_leads l where l.status not in ('won', 'irrelevant') and public.crm_il(l.next_action_at) between p_from and p_to
    union all
    select 'charge', c.id, 'תשלום צפוי: ' || c.title, 'payment', c.due_on, c.due_on, null, c.client_id, c.project_id, null, c.amount_agorot - public.crm_charge_paid(c.id), '/crm/finance', false, false, null
      from public.crm_charges c where c.cancelled_at is null and c.due_on between p_from and p_to and c.amount_agorot > public.crm_charge_paid(c.id)
    union all
    select 'income', i.id, 'הכנסה צפויה: ' || i.title, 'payment', i.happened_on, i.happened_on, null, i.client_id, i.project_id, null, i.amount_agorot, '/crm/finance', false, false, null
      from public.crm_incomes i where i.archived_at is null and i.status <> 'received' and i.happened_on between p_from and p_to
    union all
    -- months of a retainer that have no charge yet; once the charge exists it shows by itself
    select 'retainer', r.id, 'חידוש תחזוקה: ' || r.name, 'renewal', d.due, d.due, null, r.client_id, null, null, r.monthly_agorot, '/crm/finance', false, false, null
      from public.crm_retainer_plans r,
           lateral (select least(m::date + (r.billing_day - 1), (m + interval '1 month - 1 day')::date) due, m::date mm
                      from generate_series(date_trunc('month', p_from::timestamp), p_to::timestamp, interval '1 month') m) d
     where r.state = 'active' and d.due between greatest(p_from, r.starts_on, public.crm_today()) and p_to and (r.ends_on is null or d.due <= r.ends_on)
       and not exists (select 1 from public.crm_charges c where c.retainer_id = r.id and c.period_month = d.mm)
    union all
    select 'asset', a.id, case a.kind when 'domain' then 'חידוש דומיין: ' when 'hosting' then 'חידוש אחסון: ' else 'חידוש SSL: ' end || a.label, 'renewal', a.renew_on, a.renew_on, null,
           a.client_id, null, null, null, '/crm/sites/' || a.site_id, false, false, null
      from public.crm_site_assets a where a.renew_on between p_from and p_to
    union all
    select 'content', c.id, c.title, 'content', public.crm_il(c.publish_at), public.crm_il(c.publish_at), c.publish_at, null, null, null, null, '/marketing/content?open=' || c.id, c.state = 'published', true, null
      from public.crm_content c where c.archived_at is null and public.crm_il(c.publish_at) between p_from and p_to
    union all
    select 'goal', g.id, 'יעד: ' || g.title, 'goal', g.ends_on, g.ends_on, null, null, null, null, null, '/crm/goals', g.achieved_at is not null, false, null
      from public.crm_goals g where g.archived_at is null and g.ends_on between p_from and p_to)
  select jsonb_build_object('key', x.source || ':' || x.id || ':' || x.day, 'source', x.source, 'id', x.id, 'title', x.title, 'category', x.category, 'day', x.day, 'endDay', x.end_day,
           'at', x.at, 'time', to_char(x.at at time zone 'Asia/Jerusalem', 'HH24:MI'), 'clientId', x.client_id, 'clientName', (select name from public.crm_clients where id = x.client_id),
           'projectId', x.project_id, 'note', x.note, 'amountAgorot', x.agorot, 'path', x.path, 'done', x.done, 'movable', x.movable, 'event', x.raw)
    from x order by x.day, x.at nulls first, x.title
$$;

create or replace function public.crm_calendar(p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  if p_to < p_from or p_to - p_from > 800 then raise exception 'range' using errcode = '22023'; end if;
  return jsonb_build_object('today', public.crm_today(), 'items', coalesce((select jsonb_agg(j) from public.crm_calendar_items(p_from, p_to) j), '[]'::jsonb),
    'feed', (select value ->> 'token' from public.crm_settings where key = 'calendar_feed'),
    'clients', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name) from public.crm_clients where archived_at is null), '[]'::jsonb),
    'projects', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', title, 'clientId', client_id) order by title) from public.crm_projects where archived_at is null), '[]'::jsonb));
end $$;

-- p_data: title, category, startsAt, endsAt, allDay, place, note, clientId, projectId, repeat, repeatUntil, remind[]; a missing key stays as it was
create or replace function public.crm_event_save(p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid := p_id;
begin
  perform public.crm_require_owner();
  if v_id is null then
    insert into public.crm_events (title, starts_at) values (btrim(p_data ->> 'title'), (p_data ->> 'startsAt')::timestamptz) returning id into v_id;
  end if;
  update public.crm_events set updated_at = now(),
    title = coalesce(nullif(btrim(p_data ->> 'title'), ''), title),
    category = coalesce(nullif(p_data ->> 'category', ''), category),
    starts_at = coalesce(nullif(p_data ->> 'startsAt', '')::timestamptz, starts_at),
    ends_at = case when p_data ? 'endsAt' then nullif(p_data ->> 'endsAt', '')::timestamptz else ends_at end,
    all_day = coalesce((p_data ->> 'allDay')::boolean, all_day),
    place = case when p_data ? 'place' then nullif(btrim(p_data ->> 'place'), '') else place end,
    note = case when p_data ? 'note' then nullif(btrim(p_data ->> 'note'), '') else note end,
    client_id = case when p_data ? 'clientId' then nullif(p_data ->> 'clientId', '')::uuid else client_id end,
    project_id = case when p_data ? 'projectId' then nullif(p_data ->> 'projectId', '')::uuid else project_id end,
    repeat = coalesce(nullif(p_data ->> 'repeat', ''), repeat),
    repeat_until = case when p_data ? 'repeatUntil' then nullif(p_data ->> 'repeatUntil', '')::date else repeat_until end,
    remind = case when jsonb_typeof(p_data -> 'remind') = 'array' then array(select distinct v::integer from jsonb_array_elements_text(p_data -> 'remind') v) else remind end
   where id = v_id and archived_at is null;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('id', v_id);
end $$;

-- p_day given: only that day of a repeating event. Otherwise the whole event.
create or replace function public.crm_event_delete(p_id uuid, p_day date default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  if p_day is not null and exists (select 1 from public.crm_events where id = p_id and repeat <> 'none') then
    update public.crm_events set skips = array_append(skips, p_day), updated_at = now() where id = p_id and archived_at is null;
  else
    update public.crm_events set archived_at = now() where id = p_id and archived_at is null;
  end if;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- Moves anything in the calendar to another day; the hour stays.
create or replace function public.crm_calendar_move(p_source text, p_id uuid, p_from date, p_to date)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare e public.crm_events; n integer := p_to - p_from;
begin
  perform public.crm_require_owner();
  if n is null or abs(n) > 800 then raise exception 'range' using errcode = '22023'; end if;
  if p_source = 'event' then
    select * into e from public.crm_events where id = p_id and archived_at is null for update;
    if e.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
    if e.repeat <> 'none' then
      -- one day of a series becomes an event of its own
      update public.crm_events set skips = array_append(skips, p_from), updated_at = now() where id = p_id;
      e.ends_at := ((e.ends_at at time zone 'Asia/Jerusalem') + make_interval(days => p_to - public.crm_il(e.starts_at))) at time zone 'Asia/Jerusalem';
      e.starts_at := ((e.starts_at at time zone 'Asia/Jerusalem') + make_interval(days => p_to - public.crm_il(e.starts_at))) at time zone 'Asia/Jerusalem';
      e.id := gen_random_uuid(); e.repeat := 'none'; e.repeat_until := null; e.skips := '{}'; e.created_at := now(); e.updated_at := now();
      insert into public.crm_events values (e.*);
    else
      update public.crm_events set updated_at = now(), starts_at = ((starts_at at time zone 'Asia/Jerusalem') + make_interval(days => n)) at time zone 'Asia/Jerusalem',
             ends_at = ((ends_at at time zone 'Asia/Jerusalem') + make_interval(days => n)) at time zone 'Asia/Jerusalem' where id = p_id;
    end if;
  elsif p_source = 'project' then
    update public.crm_projects set due_on = p_to, revision = revision + 1, updated_at = now() where id = p_id;
  elsif p_source = 'task' then
    update public.crm_tasks set due_at = ((due_at at time zone 'Asia/Jerusalem') + make_interval(days => n)) at time zone 'Asia/Jerusalem', revision = revision + 1, updated_at = now() where id = p_id;
  elsif p_source = 'reminder' then
    update public.crm_reminders set due_at = ((due_at at time zone 'Asia/Jerusalem') + make_interval(days => n)) at time zone 'Asia/Jerusalem', notified_at = null where id = p_id and state = 'open';
  elsif p_source = 'lead' then
    update public.site_leads set next_action_at = ((next_action_at at time zone 'Asia/Jerusalem') + make_interval(days => n)) at time zone 'Asia/Jerusalem', updated_at = now() where id = p_id;
  elsif p_source = 'content' then
    update public.crm_content set publish_at = ((publish_at at time zone 'Asia/Jerusalem') + make_interval(days => n)) at time zone 'Asia/Jerusalem', updated_at = now() where id = p_id;
  else raise exception 'source' using errcode = '22023';
  end if;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- A private address other calendars (Google, Apple, Outlook) can subscribe to. Turning it off kills the address.
create or replace function public.crm_calendar_feed_set(p_on boolean)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v text;
begin
  perform public.crm_require_owner();
  delete from public.crm_settings where key = 'calendar_feed';
  if p_on then
    v := encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex');
    insert into public.crm_settings (key, value) values ('calendar_feed', jsonb_build_object('token', v));
  end if;
  perform public.crm_log('calendar.feed', 'settings', case when p_on then 'on' else 'off' end);
  return jsonb_build_object('feed', v);
end $$;
create or replace function public.crm_calendar_feed(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' or not exists (select 1 from public.crm_settings where key = 'calendar_feed' and value ->> 'token' = p_token) then return null; end if;
  -- no sums and no notes leave the system this way
  return coalesce((select jsonb_agg(j - 'amountAgorot' - 'note' - 'event' || jsonb_build_object('endsAt', j -> 'event' ->> 'ends_at', 'place', j -> 'event' ->> 'place'))
                     from public.crm_calendar_items(public.crm_today() - 30, public.crm_today() + 365) j), '[]'::jsonb);
end $$;

-- ───────────────────────── Notification centre ─────────────────────────
-- Days before, for things that only have a day. Events carry their own minutes.
insert into public.crm_settings (key, value) values ('notify',
  '{"push": true, "from": 8, "to": 21, "quoteDays": 3, "days": {"delivery": [7, 2, 0], "task": [0], "payment": [0], "renewal": [30, 7, 1], "content": [0], "goal": [7]}}'::jsonb) on conflict (key) do nothing;

create or replace function public.crm_in_days(n integer) returns text language sql immutable as $$
  select case when n = 0 then 'היום' when n = 1 then 'מחר' when n = 2 then 'בעוד יומיים' when n = 7 then 'בעוד שבוע' when n = -1 then 'אתמול'
              when n < 0 then 'לפני ' || -n || ' ימים' else 'בעוד ' || n || ' ימים' end $$;

create or replace function public.crm_notify(p_key text, p_kind text, p_title text, p_body text, p_path text, p_source text default null, p_source_id uuid default null, p_quiet boolean default false)
returns void language sql volatile security definer set search_path = public as $$
  insert into public.crm_notifications (key, kind, title, body, path, source, source_id, pushed_at)
  values (left(p_key, 200), p_kind, left(p_title, 200), left(p_body, 400), p_path, p_source, p_source_id, case when p_quiet then now() end)
  on conflict (key) do nothing
$$;

create or replace function public.crm_notify_scan()
returns integer language plpgsql volatile security definer set search_path = public as $$
declare s jsonb; v_today date := public.crm_today(); v_hour integer := extract(hour from now() at time zone 'Asia/Jerusalem'); r record; n integer; v_title text; v_body text; v_path text;
begin
  select value into s from public.crm_settings where key = 'notify';
  s := coalesce(s, '{}'::jsonb);

  -- what was handled meanwhile stops asking for attention
  update public.crm_notifications x set read_at = now() where x.read_at is null and (
       (x.source = 'task' and exists (select 1 from public.crm_tasks t where t.id = x.source_id and t.status in ('done', 'cancelled')))
    or (x.source = 'reminder' and exists (select 1 from public.crm_reminders t where t.id = x.source_id and t.state <> 'open'))
    or (x.source = 'project' and exists (select 1 from public.crm_projects t where t.id = x.source_id and t.status in ('done', 'cancelled')))
    or (x.source = 'content' and exists (select 1 from public.crm_content t where t.id = x.source_id and t.state = 'published'))
    or (x.source = 'charge' and exists (select 1 from public.crm_charges c where c.id = x.source_id and (c.cancelled_at is not null or public.crm_charge_paid(c.id) >= c.amount_agorot)))
    or (x.source = 'incident' and exists (select 1 from public.crm_site_incidents i where i.id = x.source_id and i.closed_at is not null))
    or (x.source = 'lead' and (x.kind = 'lead_new' and exists (select 1 from public.site_leads l where l.id = x.source_id and l.status <> 'new')
                            or exists (select 1 from public.site_leads l where l.id = x.source_id and l.status in ('won', 'irrelevant')))));
  update public.crm_notifications set snoozed_until = null, pushed_at = null, created_at = now() where snoozed_until <= now() and read_at is null;

  -- events, by their own minutes; only the closest reminder that is due
  for r in select e.id, e.title, e.category, d.day, d.at, m.m, e.all_day
             from public.crm_events e, public.crm_event_days(e, v_today, v_today + 42) d,
                  lateral (select case when e.all_day then d.day::timestamp at time zone 'Asia/Jerusalem' + interval '9 hours' else d.at end t) z,
                  lateral (select min(o) m from unnest(e.remind) o where now() >= z.t - make_interval(mins => o)) m
            where e.archived_at is null and m.m is not null and now() < z.t + interval '10 minutes' loop
    perform public.crm_notify('event:' || r.id || ':' || r.day || ':' || r.m, r.category, r.title,
      public.crm_in_days(r.day - v_today) || case when r.all_day then '' else ' ב־' || to_char(r.at at time zone 'Asia/Jerusalem', 'HH24:MI') end, '/crm/calendar?day=' || r.day, 'event', r.id);
  end loop;

  -- a call to a lead, at its hour
  for r in select l.id, coalesce(l.contact_name, l.business_name, l.phone, l.email) name, l.next_action, l.next_action_at from public.site_leads l
            where l.status not in ('won', 'irrelevant') and l.next_action_at between now() - interval '2 days' and now() loop
    perform public.crm_notify('lead-next:' || r.id || ':' || extract(epoch from r.next_action_at)::bigint, 'call', coalesce(r.next_action, 'לחזור') || ': ' || r.name, 'הגיע הזמן לחזור', '/crm/leads?open=' || r.id, 'lead', r.id);
  end loop;
  for r in select i.id, i.cause, x.name, x.id site from public.crm_site_incidents i join public.crm_sites x on x.id = i.site_id where i.closed_at is null loop
    perform public.crm_notify('incident:' || r.id, 'site_down', 'האתר של ' || r.name || ' לא זמין', r.cause, '/crm/sites/' || r.site, 'incident', r.id);
  end loop;
  -- reminders and new leads have their own push already: here they are only listed
  for r in select x.id, x.label, x.client_id, x.due_at from public.crm_reminders x where x.state = 'open' and x.due_at between now() - interval '2 days' and now() loop
    perform public.crm_notify('reminder:' || r.id || ':' || extract(epoch from r.due_at)::bigint, 'reminder', r.label, 'תזכורת', case when r.client_id is not null then '/crm/clients/' || r.client_id else '/crm' end, 'reminder', r.id, true);
  end loop;
  for r in select l.id, coalesce(l.contact_name, l.business_name, l.phone, l.email) name from public.site_leads l where l.source <> 'manual' and l.status = 'new' and l.created_at > now() - interval '2 days' loop
    perform public.crm_notify('lead:' || r.id, 'lead', 'ליד חדש: ' || r.name, 'נכנס מהאתר', '/crm/leads?open=' || r.id, 'lead', r.id, true);
  end loop;

  if v_hour >= coalesce((s ->> 'from')::integer, 8) then
    -- things that only have a day
    for r in select j, (j ->> 'day')::date - v_today d, (select min(o::integer) from jsonb_array_elements_text(coalesce(s -> 'days' -> (j ->> 'category'), '[]'::jsonb)) o where (j ->> 'day')::date - v_today <= o::integer) o
               from public.crm_calendar_items(v_today, v_today + 60) j where j ->> 'source' in ('project', 'task', 'charge', 'income', 'retainer', 'asset', 'content', 'goal') and not (j ->> 'done')::boolean loop
      if r.o is not null then
        perform public.crm_notify((r.j ->> 'key') || ':' || r.o, r.j ->> 'category', r.j ->> 'title', concat_ws(' · ', public.crm_in_days(r.d) || coalesce(' ב־' || (r.j ->> 'time'), ''), r.j ->> 'clientName'),
          r.j ->> 'path', r.j ->> 'source', (r.j ->> 'id')::uuid);
      end if;
    end loop;
    -- what slipped
    for r in select j, v_today - (j ->> 'day')::date d from public.crm_calendar_items(v_today - 60, v_today - 1) j
              where j ->> 'source' in ('project', 'task', 'charge') and not (j ->> 'done')::boolean loop
      perform public.crm_notify('late:' || (r.j ->> 'key'), 'late', case r.j ->> 'source' when 'charge' then 'תשלום שלא התקבל: ' || substr(r.j ->> 'title', 13) when 'task' then 'משימה באיחור: ' || (r.j ->> 'title') else 'באיחור · ' || (r.j ->> 'title') end,
        concat_ws(' · ', 'היה אמור להיות ' || public.crm_in_days(-r.d), r.j ->> 'clientName'), r.j ->> 'path', r.j ->> 'source', (r.j ->> 'id')::uuid);
    end loop;
    for r in select q.lead_id, q.sent_at, q.last_seen_at, coalesce(l.contact_name, l.business_name, l.phone, l.email) name from public.crm_quotes q join public.site_leads l on l.id = q.lead_id
              where l.status in ('proposal', 'quoting') and q.sent_at < now() - make_interval(days => coalesce((s ->> 'quoteDays')::integer, 3)) and coalesce(l.next_action_at, now()) <= now() loop
      perform public.crm_notify('quote:' || r.lead_id || ':' || public.crm_il(r.sent_at), 'quote', 'ההצעה ל' || r.name || ' מחכה ' || (v_today - public.crm_il(r.sent_at)) || ' ימים',
        case when r.last_seen_at is null then 'עוד לא נפתחה' else 'נפתחה, בלי תשובה' end, '/crm/leads?open=' || r.lead_id, 'lead', r.lead_id);
    end loop;
    for r in select l.id, coalesce(l.contact_name, l.business_name, l.phone, l.email) name from public.site_leads l where l.status = 'new' and l.created_at < now() - interval '1 day' and l.created_at > now() - interval '30 days' loop
      perform public.crm_notify('lead-new:' || r.id, 'lead_new', r.name || ' עוד מחכה לתשובה', 'פנייה שלא טופלה', '/crm/leads?open=' || r.id, 'lead', r.id);
    end loop;
  end if;

  delete from public.crm_notifications where read_at < now() - interval '90 days';

  -- one push for whatever gathered
  if coalesce((s ->> 'push')::boolean, true) and v_hour >= coalesce((s ->> 'from')::integer, 8) and v_hour < coalesce((s ->> 'to')::integer, 21) then
    select count(*), min(title), min(body), min(path) into n, v_title, v_body, v_path from public.crm_notifications where pushed_at is null and read_at is null and snoozed_until is null;
    if n = 1 then perform public.push_portal(v_title, v_body, v_path);
    elsif n > 1 then
      select string_agg(title, ' · ') into v_body from (select title from public.crm_notifications where pushed_at is null and read_at is null and snoozed_until is null order by created_at limit 3) t;
      perform public.push_portal(n || ' דברים לשים לב אליהם', v_body, '/crm/notifications');
    end if;
    update public.crm_notifications set pushed_at = now() where pushed_at is null and snoozed_until is null;
  end if;
  return coalesce(n, 0);
end $$;

create or replace function public.crm_notifications_list(p_all boolean default false)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return jsonb_build_object('rules', (select value from public.crm_settings where key = 'notify'),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'title', x.title, 'body', x.body, 'path', x.path, 'at', x.created_at, 'readAt', x.read_at, 'snoozedUntil', x.snoozed_until)
                                        order by x.read_at is not null, x.created_at desc)
      from (select * from public.crm_notifications where p_all or (read_at is null and snoozed_until is null) order by read_at is not null, created_at desc limit 200) x), '[]'::jsonb));
end $$;

-- p_act: read | unread | snooze (p_until) ; p_id null with 'read' = everything
create or replace function public.crm_notification_act(p_id uuid, p_act text, p_until timestamptz default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  if p_act = 'read' then update public.crm_notifications set read_at = now(), snoozed_until = null where (p_id is null and snoozed_until is null or id = p_id) and read_at is null;
  elsif p_act = 'unread' and p_id is not null then update public.crm_notifications set read_at = null where id = p_id;
  elsif p_act = 'snooze' and p_id is not null and p_until > now() then update public.crm_notifications set snoozed_until = p_until, read_at = null where id = p_id;
  else raise exception 'act' using errcode = '22023'; end if;
  return jsonb_build_object('open', (select count(*) from public.crm_notifications where read_at is null and snoozed_until is null));
end $$;

create or replace function public.crm_notify_rules(p_rules jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare k text; v jsonb;
begin
  perform public.crm_require_owner();
  for k, v in select * from jsonb_each(p_rules -> 'days') loop
    if k not in ('delivery', 'task', 'payment', 'renewal', 'content', 'goal') or jsonb_typeof(v) <> 'array' or exists (select 1 from jsonb_array_elements(v) x where jsonb_typeof(x) <> 'number' or x::text::numeric not between 0 and 60) then
      raise exception 'rules' using errcode = '22023';
    end if;
  end loop;
  if (p_rules ->> 'from')::integer not between 0 and 23 or (p_rules ->> 'to')::integer not between 1 and 24 or (p_rules ->> 'quoteDays')::integer not between 1 and 30 then raise exception 'rules' using errcode = '22023'; end if;
  update public.crm_settings set updated_at = now(), value = jsonb_build_object('push', coalesce((p_rules ->> 'push')::boolean, true), 'from', (p_rules ->> 'from')::integer, 'to', (p_rules ->> 'to')::integer,
    'quoteDays', (p_rules ->> 'quoteDays')::integer, 'days', p_rules -> 'days') where key = 'notify' returning value into v;
  return v;
end $$;

create or replace function public.crm_nav_counts()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return jsonb_build_object(
    'newLeads', (select count(*) from public.site_leads where status = 'new'),
    'latestLeadAt', (select max(created_at) from public.site_leads where source <> 'manual'),
    'today', (select count(*) from public.crm_reminders where state = 'open' and due_at < (public.crm_today() + 1)::timestamp at time zone 'Asia/Jerusalem'),
    'portalPending', (select count(*) from public.crm_portal_accounts where state = 'pending'),
    'notices', (select count(*) from public.crm_notifications where read_at is null and snoozed_until is null));
end $$;

-- ───────────────────────── Grants and clock ─────────────────────────
revoke all on function public.crm_il(timestamptz), public.crm_event_days(public.crm_events, date, date), public.crm_calendar_items(date, date), public.crm_in_days(integer),
  public.crm_notify(text, text, text, text, text, text, uuid, boolean), public.crm_notify_scan() from public, anon, authenticated;
revoke all on function public.crm_calendar(date, date), public.crm_event_save(uuid, jsonb), public.crm_event_delete(uuid, date), public.crm_calendar_move(text, uuid, date, date),
  public.crm_calendar_feed_set(boolean), public.crm_notifications_list(boolean), public.crm_notification_act(uuid, text, timestamptz), public.crm_notify_rules(jsonb), public.crm_calendar_feed(text) from public, anon;
grant execute on function public.crm_calendar(date, date), public.crm_event_save(uuid, jsonb), public.crm_event_delete(uuid, date), public.crm_calendar_move(text, uuid, date, date),
  public.crm_calendar_feed_set(boolean), public.crm_notifications_list(boolean), public.crm_notification_act(uuid, text, timestamptz), public.crm_notify_rules(jsonb) to authenticated;
grant execute on function public.crm_calendar_feed(text) to anon, authenticated;

do $$ begin
  if to_regnamespace('cron') is not null then perform cron.schedule('crm-notify', '*/5 * * * *', 'select public.crm_notify_scan()'); end if;
end $$;
