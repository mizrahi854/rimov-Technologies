-- One flow: lead → client file → project kit (questionnaire, agreement, mockups, money) → recommendation.
-- Also: analytics that count devices, with the team's own devices left out.

-- ───────────────────────── Analytics: devices ─────────────────────────
create table public.analytics_device_marks (
  visitor_id text primary key check (char_length(visitor_id) between 8 and 80),
  excluded   boolean not null default true,
  label      text check (char_length(label) <= 60),
  marked_at  timestamptz not null default now(),
  marked_by  text
);
alter table public.analytics_device_marks enable row level security;
revoke all on public.analytics_device_marks from public, anon, authenticated;

create or replace function public.analytics_excluded(p_visitor text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.analytics_device_marks m where m.visitor_id = p_visitor and m.excluded)
$$;

create or replace function public.analytics_sess(p_from date, p_to date, p_f jsonb)
returns setof public.analytics_sessions language sql stable security definer set search_path = public as $$
  select s.* from public.analytics_sessions s
  where s.started_at >= (p_from::timestamp at time zone 'Asia/Jerusalem')
    and s.started_at <  ((p_to + 1)::timestamp at time zone 'Asia/Jerusalem')
    and not exists (select 1 from public.analytics_device_marks m where m.visitor_id = s.visitor_id and m.excluded)
    and (coalesce(p_f ->> 'channel', '')  = '' or s.channel = p_f ->> 'channel')
    and (coalesce(p_f ->> 'campaign', '') = '' or s.utm_campaign = p_f ->> 'campaign')
    and (coalesce(p_f ->> 'landing', '')  = '' or s.landing_path = p_f ->> 'landing')
    and (coalesce(p_f ->> 'device', '')   = '' or s.device = p_f ->> 'device')
$$;

create or replace function public.analytics_refresh_daily(p_from date, p_to date)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_from date := greatest(p_from, current_date - 800); v_to date := least(p_to, current_date + 1);
begin
  if v_to < v_from then return; end if;
  insert into public.analytics_daily (day, visitors, sessions, pageviews, new_visitors, returning_visitors, engaged_s, leads, whatsapp, phone, email, cta, form_starts, refreshed_at)
  select d::date,
         coalesce(s.visitors, 0), coalesce(s.sessions, 0), coalesce(s.pageviews, 0), coalesce(s.nv, 0), coalesce(s.rv, 0), coalesce(s.eng, 0),
         coalesce(l.leads, 0), coalesce(s.wa, 0), coalesce(s.ph, 0), coalesce(s.em, 0), coalesce(s.cta, 0), coalesce(s.fs, 0), now()
  from generate_series(v_from, v_to, interval '1 day') d
  left join (
    select (started_at at time zone 'Asia/Jerusalem')::date as day, count(distinct visitor_id) visitors, count(*) sessions, sum(pages) pageviews,
           count(distinct visitor_id) filter (where is_new) nv, count(distinct visitor_id) filter (where not is_new) rv,
           sum(case when engaged_ms > 0 then engaged_ms / 1000 else extract(epoch from (last_at - started_at))::int end) eng,
           sum(whatsapp) wa, sum(phone) ph, sum(email) em, sum(cta) cta, count(*) filter (where form_start) fs
    from public.analytics_sessions a
    where started_at >= (v_from::timestamp at time zone 'Asia/Jerusalem') and started_at < ((v_to + 1)::timestamp at time zone 'Asia/Jerusalem')
      and not exists (select 1 from public.analytics_device_marks m where m.visitor_id = a.visitor_id and m.excluded)
    group by 1) s on s.day = d::date
  left join (
    select (created_at at time zone 'Asia/Jerusalem')::date as day, count(*) leads
    from public.site_leads
    where source <> 'manual' and created_at >= (v_from::timestamp at time zone 'Asia/Jerusalem') and created_at < ((v_to + 1)::timestamp at time zone 'Asia/Jerusalem')
    group by 1) l on l.day = d::date
  on conflict (day) do update set visitors = excluded.visitors, sessions = excluded.sessions, pageviews = excluded.pageviews,
    new_visitors = excluded.new_visitors, returning_visitors = excluded.returning_visitors, engaged_s = excluded.engaged_s,
    leads = excluded.leads, whatsapp = excluded.whatsapp, phone = excluded.phone, email = excluded.email, cta = excluded.cta,
    form_starts = excluded.form_starts, refreshed_at = now();
end $$;

create or replace function public.analytics_live(p_limit int default 40)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_active int; v_rows jsonb;
begin
  perform public.site_require(array['admin', 'sales']);
  select count(distinct visitor_id) into v_active from public.analytics_sessions where last_at > now() - interval '5 minutes' and not public.analytics_excluded(visitor_id);
  select coalesce(jsonb_agg(jsonb_build_object('at', created_at, 'type', type, 'path', path, 'target', target, 'device', device, 'channel', channel, 'value', value) order by created_at desc), '[]'::jsonb)
    into v_rows from (
      select e.* from public.site_events e
       where e.type not in ('engage', 'scroll') and e.type not like 'consent%'
         and not exists (select 1 from public.analytics_device_marks m where m.visitor_id = e.visitor_id and m.excluded)
       order by e.created_at desc limit least(greatest(p_limit, 1), 100)) q;
  return jsonb_build_object('active', v_active, 'events', v_rows, 'now', now());
end $$;

-- Every device once. `series` counts a device only on the day of its very first entry.
create or replace function public.analytics_devices(p_from date, p_to date, p_f jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform public.site_require(array['admin', 'sales']);
  if p_to < p_from or p_to - p_from > 800 then raise exception 'invalid' using errcode = '22023'; end if;
  with firsts as (
    select visitor_id, min(started_at) first_at, max(last_at) last_at from public.analytics_sessions group by visitor_id),
  s as (select * from public.analytics_sess(p_from, p_to, p_f)),
  dev as (
    select s.visitor_id, f.first_at, (f.first_at at time zone 'Asia/Jerusalem')::date first_day,
           (array_agg(s.device order by s.started_at))[1] device
      from s join firsts f using (visitor_id) group by s.visitor_id, f.first_at),
  fresh as (select * from dev where first_day between p_from and p_to),
  rows_ as (
    select a.visitor_id, min(a.started_at) first_at, max(a.last_at) last_at, count(*) entries, coalesce(sum(a.pages), 0) pages,
           (array_agg(a.device order by a.started_at))[1] device, (array_agg(a.channel order by a.started_at))[1] channel,
           bool_or(a.lead_id is not null) lead, coalesce(sum(a.whatsapp + a.phone + a.email), 0) contacts,
           coalesce(bool_or(m.excluded), false) excluded, max(m.label) label
      from public.analytics_sessions a left join public.analytics_device_marks m on m.visitor_id = a.visitor_id
     group by a.visitor_id)
  select jsonb_build_object(
    'devices', (select count(*) from dev),
    'fresh', (select count(*) from fresh),
    'back', (select count(*) from dev) - (select count(*) from fresh),
    'allTime', (select count(*) from rows_ where not excluded),
    'excluded', (select count(*) from rows_ where excluded),
    'byType', (select coalesce(jsonb_agg(jsonb_build_object('device', d, 'n', n) order by n desc), '[]'::jsonb)
                 from (select coalesce(device, 'unknown') d, count(*) n from dev group by 1) q),
    'series', (select coalesce(jsonb_agg(jsonb_build_object('day', g::date, 'n', coalesce(x.n, 0)) order by g), '[]'::jsonb)
                 from generate_series(p_from, p_to, interval '1 day') g
                 left join (select first_day, count(*) n from fresh group by 1) x on x.first_day = g::date),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', visitor_id, 'firstAt', first_at, 'lastAt', last_at, 'entries', entries, 'pages', pages,
                      'device', device, 'channel', channel, 'lead', lead, 'contacts', contacts, 'excluded', excluded, 'label', label)
                      order by excluded, last_at desc), '[]'::jsonb)
               from (select * from rows_ order by excluded, last_at desc limit 200) q)
  ) into r;
  return r;
end $$;

-- p_auto: called for the browser that is signed in to the admin; never overrides a choice already made.
create or replace function public.analytics_device_mark(p_visitor text, p_excluded boolean, p_label text default null, p_auto boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v public.analytics_device_marks;
begin
  perform public.site_require(array['admin']);
  if p_visitor is null or p_visitor !~ '^[A-Za-z0-9_-]{8,80}$' then raise exception 'invalid' using errcode = '22023'; end if;
  if p_auto then
    insert into public.analytics_device_marks (visitor_id, excluded, label, marked_by)
    values (p_visitor, p_excluded, left(p_label, 60), public.site_email()) on conflict (visitor_id) do nothing;
  else
    insert into public.analytics_device_marks (visitor_id, excluded, label, marked_by)
    values (p_visitor, p_excluded, left(p_label, 60), public.site_email())
    on conflict (visitor_id) do update set excluded = excluded.excluded, label = coalesce(excluded.label, analytics_device_marks.label),
      marked_at = now(), marked_by = excluded.marked_by;
  end if;
  select * into v from public.analytics_device_marks where visitor_id = p_visitor;
  return jsonb_build_object('id', v.visitor_id, 'excluded', v.excluded, 'label', v.label);
end $$;

-- ───────────────────────── Leads: more statuses and temperature ─────────────────────────
alter table public.site_leads drop constraint if exists site_leads_status_check;
alter table public.site_leads add constraint site_leads_status_check
  check (status in ('new', 'contacted', 'thinking', 'waiting', 'discovery', 'proposal', 'won', 'irrelevant'));
alter table public.site_leads add column if not exists temp text check (temp in ('hot', 'warm', 'cold'));

create or replace function public.site_lead_json(l public.site_leads)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', l.id, 'createdAt', l.created_at, 'updatedAt', l.updated_at, 'source', l.source, 'sourceDetail', l.source_detail,
    'businessName', l.business_name, 'contactName', l.contact_name, 'phone', l.phone, 'email', l.email,
    'message', l.message, 'industry', l.industry, 'needs', to_jsonb(l.needs), 'quizVersion', l.quiz_version,
    'demoToken', l.demo_token, 'status', l.status, 'temp', l.temp, 'ownerId', l.owner_id,
    'ownerEmail', (select email from public.site_members where user_id = l.owner_id),
    'nextAction', l.next_action, 'nextActionAt', l.next_action_at, 'firstReplyAt', l.first_reply_at,
    'page', l.page, 'channel', l.channel, 'referrer', l.referrer,
    'utmSource', l.utm_source, 'utmMedium', l.utm_medium, 'utmCampaign', l.utm_campaign
  )
$$;
revoke execute on function public.site_lead_json(public.site_leads) from authenticated, anon, public;

create or replace function public.site_lead_temp(p_id uuid, p_temp text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.site_require(array['admin', 'sales']);
  update public.site_leads set temp = nullif(p_temp, ''), updated_at = now() where id = p_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return public.site_lead_get(p_id);
end $$;

-- All leads for the CRM list, each with its client (if it already became one) and its last note.
create or replace function public.crm_leads()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(public.site_lead_json(l) || jsonb_build_object(
      'clientId', (select k.client_id from public.crm_lead_links k where k.lead_source_id = l.id),
      'lastNote', (select jsonb_build_object('text', e.body ->> 'text', 'at', e.at, 'kind', e.kind) from public.site_lead_events e
                    where e.lead_id = l.id and e.kind in ('note', 'contact') order by e.at desc limit 1))
    order by l.next_action_at nulls last, l.created_at desc)
    from (select * from public.site_leads order by created_at desc limit 500) l), '[]'::jsonb);
end $$;

-- "הליד נסגר": marks it won and opens the client file in the same step.
create or replace function public.crm_lead_close(p_lead uuid, p_client uuid default null, p_force_new boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare l public.site_leads;
begin
  perform public.crm_require_owner();
  select * into l from public.site_leads where id = p_lead for update;
  if l.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if l.status <> 'won' then
    update public.site_leads set status = 'won', updated_at = now(), first_reply_at = coalesce(first_reply_at, now()) where id = p_lead;
    insert into public.site_lead_events (lead_id, actor_email, kind, body)
    values (p_lead, public.site_email(), 'status', jsonb_build_object('from', l.status, 'to', 'won'));
  end if;
  return public.crm_lead_convert(p_lead, p_client, coalesce(nullif(btrim(l.business_name), ''), nullif(btrim(l.contact_name), ''), l.phone, l.email), p_force_new);
end $$;

create or replace function public.crm_nav_counts()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return jsonb_build_object(
    'newLeads', (select count(*) from public.site_leads where status = 'new'),
    'latestLeadAt', (select max(created_at) from public.site_leads where source <> 'manual'),
    'today', (select count(*) from public.crm_reminders where state = 'open' and due_at < (public.crm_today() + 1)::timestamp at time zone 'Asia/Jerusalem'),
    'portalPending', (select count(*) from public.crm_portal_accounts where state = 'pending'));
end $$;

-- ───────────────────────── Automations ─────────────────────────
create table public.crm_automations (
  key     text primary key,
  enabled boolean not null default true,
  days    integer not null check (days between 0 and 90),
  updated_at timestamptz not null default now()
);
alter table public.crm_automations enable row level security;
revoke all on public.crm_automations from public, anon, authenticated;
insert into public.crm_automations (key, days) values
  ('review_on_done', 1), ('checkin_after_done', 30), ('agreement_signed', 0), ('brief_followup', 3), ('brief_answered', 0)
on conflict do nothing;

create or replace function public.crm_automations_list()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return (select coalesce(jsonb_agg(jsonb_build_object('key', key, 'enabled', enabled, 'days', days)), '[]'::jsonb) from public.crm_automations);
end $$;

create or replace function public.crm_automation_set(p_key text, p_enabled boolean, p_days integer)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  update public.crm_automations set enabled = p_enabled, days = p_days, updated_at = now() where key = p_key;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return public.crm_automations_list();
end $$;

-- Opens a reminder when the automation is on. One open reminder per project and label.
create or replace function public.crm_auto_reminder(p_key text, p_client uuid, p_project uuid, p_label text, p_kind text default 'followup')
returns void language plpgsql volatile security definer set search_path = public as $$
declare a public.crm_automations; v_member uuid; v_due timestamptz;
begin
  select * into a from public.crm_automations where key = p_key and enabled;
  select id into v_member from public.crm_internal_members where role = 'owner' and enabled order by created_at limit 1;
  if a.key is null or v_member is null then return; end if;
  if exists (select 1 from public.crm_reminders where project_id is not distinct from p_project and client_id = p_client and label = left(p_label, 200) and state = 'open') then return; end if;
  v_due := case when a.days = 0 then now() else ((public.crm_today() + a.days)::timestamp + interval '10 hours') at time zone 'Asia/Jerusalem' end;
  insert into public.crm_reminders (client_id, project_id, label, kind, due_at, recipient_member_id)
  values (p_client, p_project, left(p_label, 200), p_kind, v_due, v_member);
end $$;
revoke all on function public.crm_auto_reminder(text, uuid, uuid, text, text) from public, anon, authenticated;

-- ───────────────────────── Project kit: questionnaire and mockups ─────────────────────────
create table public.crm_briefs (
  project_id  uuid primary key references public.crm_projects (id) on delete cascade,
  client_id   uuid not null references public.crm_clients (id) on delete cascade,
  token       text not null unique default replace(gen_random_uuid()::text, '-', ''),
  questions   jsonb not null check (jsonb_typeof(questions) = 'array' and pg_column_size(questions) < 60000),
  answers     jsonb not null default '{}'::jsonb check (pg_column_size(answers) < 200000),
  sent_at     timestamptz,
  answered_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create table public.crm_project_kits (
  project_id uuid primary key references public.crm_projects (id) on delete cascade,
  site_url   text check (char_length(site_url) <= 400),
  mockups    jsonb not null default '[]'::jsonb check (jsonb_typeof(mockups) = 'array' and pg_column_size(mockups) < 20000),
  item_id    uuid references public.site_items (id) on delete set null,
  updated_at timestamptz not null default now()
);
create table public.crm_reviews (
  project_id  uuid primary key references public.crm_projects (id) on delete cascade,
  client_id   uuid not null references public.crm_clients (id) on delete cascade,
  token       text not null unique default replace(gen_random_uuid()::text, '-', ''),
  asked_at    timestamptz,
  received_at timestamptz,
  name        text check (char_length(name) <= 60),
  role        text check (char_length(role) <= 80),
  quote       text check (char_length(quote) <= 600),
  consent     boolean not null default false,
  item_id     uuid references public.site_items (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index crm_briefs_client on public.crm_briefs (client_id);
create index crm_project_kits_item on public.crm_project_kits (item_id);
create index crm_reviews_client on public.crm_reviews (client_id);
create index crm_reviews_item on public.crm_reviews (item_id);
alter table public.crm_briefs enable row level security;
alter table public.crm_project_kits enable row level security;
alter table public.crm_reviews enable row level security;
revoke all on public.crm_briefs, public.crm_project_kits, public.crm_reviews from public, anon, authenticated;

create or replace function public.crm_kit_get(p_project uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return jsonb_build_object(
    'brief', (select jsonb_build_object('token', token, 'questions', questions, 'answers', answers, 'sentAt', sent_at, 'answeredAt', answered_at) from public.crm_briefs where project_id = p_project),
    'mockups', (select jsonb_build_object('siteUrl', k.site_url, 'images', k.mockups, 'itemId', k.item_id, 'published', i.published is not null)
                  from public.crm_project_kits k left join public.site_items i on i.id = k.item_id where k.project_id = p_project),
    'review', (select jsonb_build_object('token', token, 'askedAt', asked_at, 'receivedAt', received_at, 'name', name, 'role', role, 'quote', quote, 'consent', consent, 'itemId', item_id)
                 from public.crm_reviews where project_id = p_project));
end $$;

create or replace function public.crm_brief_save(p_project uuid, p_questions jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p public.crm_projects;
begin
  perform public.crm_require_owner();
  select * into p from public.crm_projects where id = p_project;
  if p.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) not between 1 and 60 then raise exception 'invalid' using errcode = '22023'; end if;
  insert into public.crm_briefs (project_id, client_id, questions) values (p.id, p.client_id, p_questions)
  on conflict (project_id) do update set questions = excluded.questions, updated_at = now();
  return public.crm_kit_get(p_project);
end $$;

create or replace function public.crm_brief_sent(p_project uuid)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare b public.crm_briefs;
begin
  perform public.crm_require_owner();
  update public.crm_briefs set sent_at = coalesce(sent_at, now()), updated_at = now() where project_id = p_project returning * into b;
  if b.project_id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if b.answered_at is null then
    perform public.crm_auto_reminder('brief_followup', b.client_id, b.project_id, 'לבדוק אם שאלון האפיון מולא');
  end if;
  return public.crm_kit_get(p_project);
end $$;

create or replace function public.crm_brief_public_get(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then return null; end if;
  return (select jsonb_build_object('project', p.title, 'client', c.name, 'questions', b.questions, 'answers', b.answers, 'answeredAt', b.answered_at)
            from public.crm_briefs b join public.crm_projects p on p.id = b.project_id join public.crm_clients c on c.id = b.client_id
           where b.token = p_token and p.archived_at is null);
end $$;

create or replace function public.crm_brief_public_submit(p_token text, p_answers jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare b public.crm_briefs; v_clean jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' or jsonb_typeof(p_answers) <> 'object' then raise exception 'invalid' using errcode = '22023'; end if;
  if not public.site_rate_hit('brief:' || left(p_token, 12), 10) then raise exception 'rate' using errcode = 'RL429'; end if;
  select * into b from public.crm_briefs where token = p_token for update;
  if b.project_id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  -- only answers to questions that exist, as text
  select coalesce(jsonb_object_agg(q ->> 'id', left(p_answers ->> (q ->> 'id'), 3000)), '{}'::jsonb) into v_clean
    from jsonb_array_elements(b.questions) q where nullif(btrim(coalesce(p_answers ->> (q ->> 'id'), '')), '') is not null;
  if v_clean = '{}'::jsonb then raise exception 'empty' using errcode = '22023'; end if;
  update public.crm_briefs set answers = v_clean, answered_at = now(), updated_at = now() where project_id = b.project_id;
  update public.crm_reminders set state = 'cancelled' where project_id = b.project_id and state = 'open' and label = 'לבדוק אם שאלון האפיון מולא';
  perform public.crm_activity(b.client_id, 'project', case when b.answered_at is null then 'הלקוח מילא את שאלון האפיון' else 'הלקוח עדכן את שאלון האפיון' end,
                              b.project_id, null, 'portal', null, 'הלקוח');
  perform public.crm_auto_reminder('brief_answered', b.client_id, b.project_id, 'שאלון האפיון מולא: לעבור על התשובות');
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.crm_mockups_save(p_project uuid, p_site_url text, p_mockups jsonb, p_item uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  if not exists (select 1 from public.crm_projects where id = p_project) then raise exception 'not found' using errcode = 'P0002'; end if;
  if jsonb_typeof(p_mockups) <> 'array' or jsonb_array_length(p_mockups) > 12 then raise exception 'invalid' using errcode = '22023'; end if;
  insert into public.crm_project_kits (project_id, site_url, mockups, item_id) values (p_project, nullif(btrim(p_site_url), ''), p_mockups, p_item)
  on conflict (project_id) do update set site_url = excluded.site_url, mockups = excluded.mockups, item_id = coalesce(excluded.item_id, crm_project_kits.item_id), updated_at = now();
  return public.crm_kit_get(p_project);
end $$;

-- ───────────────────────── Recommendations ─────────────────────────
create or replace function public.crm_review_ask(p_project uuid, p_sent boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p public.crm_projects;
begin
  perform public.crm_require_owner();
  select * into p from public.crm_projects where id = p_project;
  if p.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  insert into public.crm_reviews (project_id, client_id) values (p.id, p.client_id) on conflict (project_id) do nothing;
  if p_sent then update public.crm_reviews set asked_at = coalesce(asked_at, now()) where project_id = p.id; end if;
  return public.crm_kit_get(p_project);
end $$;

create or replace function public.crm_review_public_get(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then return null; end if;
  return (select jsonb_build_object('project', p.title, 'client', c.name, 'done', r.received_at is not null)
            from public.crm_reviews r join public.crm_projects p on p.id = r.project_id join public.crm_clients c on c.id = r.client_id
           where r.token = p_token);
end $$;

-- The text waits as a draft in ניהול האתר; it reaches the site only when the owner publishes it.
create or replace function public.crm_review_public_submit(p_token text, p_name text, p_role text, p_quote text, p_consent boolean)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r public.crm_reviews; v_item uuid;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' or char_length(btrim(coalesce(p_name, ''))) not between 2 and 60
     or char_length(btrim(coalesce(p_quote, ''))) not between 5 and 600 or char_length(coalesce(p_role, '')) > 80 then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if not public.site_rate_hit('review:' || left(p_token, 12), 5) then raise exception 'rate' using errcode = 'RL429'; end if;
  select * into r from public.crm_reviews where token = p_token for update;
  if r.project_id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if r.received_at is not null then return jsonb_build_object('ok', true, 'already', true); end if;
  if coalesce(p_consent, false) then
    insert into public.site_items (type, draft, sort, updated_by_email)
    values ('testimonial', jsonb_build_object('name', btrim(p_name), 'role', btrim(coalesce(p_role, '')), 'quote', btrim(p_quote),
              'photo', '', 'project', '', 'placements', jsonb_build_array('home')),
            coalesce((select max(sort) + 1 from public.site_items where type = 'testimonial'), 0), 'הלקוח')
    returning id into v_item;
  end if;
  update public.crm_reviews set received_at = now(), name = btrim(p_name), role = nullif(btrim(p_role), ''), quote = btrim(p_quote),
         consent = coalesce(p_consent, false), item_id = v_item where project_id = r.project_id;
  update public.crm_reminders set state = 'done', done_at = now() where project_id = r.project_id and state = 'open' and label like 'לבקש המלצה%';
  perform public.crm_activity(r.client_id, 'project', 'הלקוח שלח המלצה: ' || left(btrim(p_quote), 300), r.project_id, null, 'portal', null, 'הלקוח');
  return jsonb_build_object('ok', true);
end $$;

-- ───────────────────────── Triggers ─────────────────────────
create or replace function public.crm_on_project_done()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'done' and old.status is distinct from 'done' then
    insert into public.crm_reviews (project_id, client_id) values (new.id, new.client_id) on conflict (project_id) do nothing;
    if not exists (select 1 from public.crm_reviews where project_id = new.id and received_at is not null) then
      perform public.crm_auto_reminder('review_on_done', new.client_id, new.id, 'לבקש המלצה על ' || new.title);
    end if;
    perform public.crm_auto_reminder('checkin_after_done', new.client_id, new.id, 'לשאול איך הולך עם ' || new.title, 'call');
  end if;
  return new;
end $$;
create trigger crm_projects_done after update of status on public.crm_projects for each row execute function public.crm_on_project_done();

create or replace function public.crm_on_agreement_completed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'completed' and old.status is distinct from 'completed' and new.client_id is not null then
    perform public.crm_activity(new.client_id, 'document', 'ההסכם נחתם על ידי שני הצדדים (' || new.public_id || ')', new.project_id, null, 'system', 'agreement-signed:' || new.id, 'מערכת');
    perform public.crm_auto_reminder('agreement_signed', new.client_id, new.project_id, 'ההסכם נחתם: לפתוח חיוב מקדמה');
  end if;
  return new;
end $$;
create trigger sign_agreements_completed after update of status on public.sign_agreements for each row execute function public.crm_on_agreement_completed();

-- ───────────────────────── Grants ─────────────────────────
revoke all on function public.analytics_excluded(text), public.crm_on_project_done(), public.crm_on_agreement_completed() from public, anon, authenticated;
-- The client approved outside the portal (phone, WhatsApp, meeting): the owner records it and the stage is no longer blocked.
create or replace function public.crm_stage_approve_offline(p_stage uuid)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare s public.crm_project_stages;
begin
  perform public.crm_require_owner();
  update public.crm_project_stages set needs_approval = false where id = p_stage and needs_approval returning * into s;
  if s.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  perform public.crm_activity(s.client_id, 'stage', 'הלקוח אישר מחוץ לפורטל: ' || s.label, s.project_id);
  perform public.crm_log('stage.approve_offline', 'stage', s.id::text, s.client_id);
  return public.crm_project_get(s.project_id);
end;
$$;
revoke all on function public.crm_stage_approve_offline(uuid) from public, anon;
grant execute on function public.crm_stage_approve_offline(uuid) to authenticated;

-- Finishing a project: closes the active (last) stage and marks the project done. Until now the last stage could not be completed.
create or replace function public.crm_project_finish(p_id uuid, p_revision integer)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p public.crm_projects; s public.crm_project_stages;
begin
  perform public.crm_require_owner();
  select * into p from public.crm_projects where id = p_id for update;
  if p.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_revision is distinct from p.revision then perform public.crm_conflict(); end if;
  if p.status in ('done', 'cancelled') then raise exception 'project closed' using errcode = '22023', hint = 'closed'; end if;
  select * into s from public.crm_project_stages where project_id = p_id and status in ('in_progress', 'waiting_client');
  if s.id is not null then
    if exists (select 1 from public.crm_project_stages where project_id = p_id and position > s.position and required and status not in ('done', 'skipped')) then
      raise exception 'required stages open' using errcode = '22023', hint = 'stages_open';
    end if;
    if s.needs_approval and not public.crm_stage_approved(s.id) then
      raise exception 'approval required' using errcode = '22023', hint = 'approval_required';
    end if;
    update public.crm_project_stages set status = 'done', finished_at = now() where id = s.id;
  end if;
  return public.crm_project_update(p_id, p_revision, '{"status":"done"}'::jsonb);
end;
$$;
revoke all on function public.crm_project_finish(uuid, integer) from public, anon;
grant execute on function public.crm_project_finish(uuid, integer) to authenticated;

revoke all on function public.analytics_devices(date, date, jsonb), public.analytics_device_mark(text, boolean, text, boolean), public.site_lead_temp(uuid, text),
  public.crm_leads(), public.crm_lead_close(uuid, uuid, boolean), public.crm_nav_counts(), public.crm_automations_list(), public.crm_automation_set(text, boolean, integer),
  public.crm_kit_get(uuid), public.crm_brief_save(uuid, jsonb), public.crm_brief_sent(uuid), public.crm_mockups_save(uuid, text, jsonb, uuid),
  public.crm_review_ask(uuid, boolean) from public, anon;
grant execute on function public.analytics_devices(date, date, jsonb), public.analytics_device_mark(text, boolean, text, boolean), public.site_lead_temp(uuid, text),
  public.crm_leads(), public.crm_lead_close(uuid, uuid, boolean), public.crm_nav_counts(), public.crm_automations_list(), public.crm_automation_set(text, boolean, integer),
  public.crm_kit_get(uuid), public.crm_brief_save(uuid, jsonb), public.crm_brief_sent(uuid), public.crm_mockups_save(uuid, text, jsonb, uuid),
  public.crm_review_ask(uuid, boolean) to authenticated;
revoke all on function public.crm_brief_public_get(text), public.crm_brief_public_submit(text, jsonb), public.crm_review_public_get(text),
  public.crm_review_public_submit(text, text, text, text, boolean) from public;
grant execute on function public.crm_brief_public_get(text), public.crm_brief_public_submit(text, jsonb), public.crm_review_public_get(text),
  public.crm_review_public_submit(text, text, text, text, boolean) to anon, authenticated;
