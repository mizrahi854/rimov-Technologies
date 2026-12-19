-- RIMOV site analytics: sessions, daily roll-up, settings, attribution on leads, secure read functions.
-- Raw events stay in public.site_events (already collected with consent). Nothing here stores IPs, user agents,
-- typed text or any identity of a visitor who did not identify themselves by submitting the contact form.

-- ───────────────────────── Events: dedupe id, campaign fields ─────────────────────────
alter table public.site_events
  add column if not exists event_id     text,
  add column if not exists utm_source   text,
  add column if not exists utm_medium   text,
  add column if not exists utm_campaign text,
  add column if not exists channel      text,
  add column if not exists value        integer;
do $$ declare c record; begin
  for c in select conname from pg_constraint where conrelid = 'public.site_events'::regclass and contype = 'c'
           and pg_get_constraintdef(oid) ilike '%type%' loop
    execute format('alter table public.site_events drop constraint %I', c.conname);
  end loop;
end $$;
create unique index if not exists site_events_event_id_key on public.site_events (event_id) where event_id is not null;
create index if not exists site_events_session_idx on public.site_events (session_id, created_at);

-- ───────────────────────── Leads: where did it come from ─────────────────────────
alter table public.site_leads
  add column if not exists request_id   text,
  add column if not exists page         text,
  add column if not exists referrer     text,
  add column if not exists channel      text,
  add column if not exists utm_source   text,
  add column if not exists utm_medium   text,
  add column if not exists utm_campaign text,
  add column if not exists visitor_id   text,
  add column if not exists session_id   text;
create unique index if not exists site_leads_request_key on public.site_leads (request_id) where request_id is not null;
create index if not exists site_leads_created_idx on public.site_leads (created_at desc);

-- ───────────────────────── Sessions ─────────────────────────
create table if not exists public.analytics_sessions (
  session_id    text primary key,
  visitor_id    text not null,
  started_at    timestamptz not null default now(),
  last_at       timestamptz not null default now(),
  landing_path  text,
  exit_path     text,
  referrer      text,
  channel       text not null default 'direct',
  utm_source    text,
  utm_medium    text,
  utm_campaign  text,
  device        text,
  is_new        boolean not null default true,
  pages         integer not null default 0,
  events        integer not null default 0,
  engaged_ms    integer not null default 0,
  max_scroll    smallint not null default 0,
  cta           integer not null default 0,
  whatsapp      integer not null default 0,
  phone         integer not null default 0,
  email         integer not null default 0,
  service_views integer not null default 0,
  form_view     boolean not null default false,
  form_start    boolean not null default false,
  lead_id       uuid references public.site_leads (id) on delete set null,
  consent_v     integer
);
create index if not exists analytics_sessions_started on public.analytics_sessions (started_at desc);
create index if not exists analytics_sessions_visitor on public.analytics_sessions (visitor_id, started_at);
create index if not exists analytics_sessions_channel on public.analytics_sessions (channel, started_at desc);

-- ───────────────────────── Daily roll-up (kept after raw data is purged) ─────────────────────────
create table if not exists public.analytics_daily (
  day                date primary key,
  visitors           integer not null default 0,
  sessions           integer not null default 0,
  pageviews          integer not null default 0,
  new_visitors       integer not null default 0,
  returning_visitors integer not null default 0,
  engaged_s          bigint  not null default 0,
  leads              integer not null default 0,
  whatsapp           integer not null default 0,
  phone              integer not null default 0,
  email              integer not null default 0,
  cta                integer not null default 0,
  form_starts        integer not null default 0,
  refreshed_at       timestamptz not null default now()
);

-- ───────────────────────── Settings (one row) ─────────────────────────
create table if not exists public.analytics_settings (
  id             boolean primary key default true check (id),
  business_type  text not null default 'services' check (business_type in ('services', 'store', 'realestate', 'booking', 'marketplace')),
  retention_days integer not null default 395 check (retention_days between 30 and 1825),
  updated_at     timestamptz not null default now(),
  updated_by     text
);
insert into public.analytics_settings (id) values (true) on conflict do nothing;

alter table public.analytics_sessions enable row level security;
alter table public.analytics_daily enable row level security;
alter table public.analytics_settings enable row level security;
revoke all on public.analytics_sessions, public.analytics_daily, public.analytics_settings from anon, authenticated, public;

-- ───────────────────────── Helpers (not callable from the API) ─────────────────────────
create or replace function public.analytics_channel(p_ref text, p_source text, p_medium text)
returns text language sql immutable set search_path = public as $$
  select case
    when lower(coalesce(p_medium, '')) in ('cpc', 'ppc', 'paid', 'paidsocial', 'paid_social', 'paid-social', 'cpm', 'display', 'ads') then 'paid'
    when lower(coalesce(p_source, '')) like '%google%' then 'google'
    when lower(coalesce(p_source, '')) ~ '(instagram|^ig$)' then 'instagram'
    when lower(coalesce(p_source, '')) ~ '(facebook|^fb$|^meta$)' then 'facebook'
    when lower(coalesce(p_source, '')) like '%tiktok%' then 'tiktok'
    when coalesce(p_source, '') <> '' then 'utm'
    when lower(coalesce(p_ref, '')) ~ '(^|\.)google\.' then 'google'
    when lower(coalesce(p_ref, '')) ~ '(^|\.)instagram\.com$' then 'instagram'
    when lower(coalesce(p_ref, '')) ~ '(^|\.)(facebook\.com|fb\.com|fb\.me)$' then 'facebook'
    when lower(coalesce(p_ref, '')) ~ '(^|\.)tiktok\.com$' then 'tiktok'
    when coalesce(p_ref, '') <> '' then 'referral'
    else 'direct'
  end
$$;

create or replace function public.analytics_sess(p_from date, p_to date, p_f jsonb)
returns setof public.analytics_sessions language sql stable security definer set search_path = public as $$
  select s.* from public.analytics_sessions s
  where s.started_at >= (p_from::timestamp at time zone 'Asia/Jerusalem')
    and s.started_at <  ((p_to + 1)::timestamp at time zone 'Asia/Jerusalem')
    and (coalesce(p_f ->> 'channel', '')  = '' or s.channel = p_f ->> 'channel')
    and (coalesce(p_f ->> 'campaign', '') = '' or s.utm_campaign = p_f ->> 'campaign')
    and (coalesce(p_f ->> 'landing', '')  = '' or s.landing_path = p_f ->> 'landing')
    and (coalesce(p_f ->> 'device', '')   = '' or s.device = p_f ->> 'device')
$$;

create or replace function public.analytics_filtered(p_f jsonb)
returns boolean language sql immutable as $$
  select coalesce(p_f ->> 'channel', '') <> '' or coalesce(p_f ->> 'campaign', '') <> ''
      or coalesce(p_f ->> 'landing', '') <> '' or coalesce(p_f ->> 'device', '') <> ''
$$;

create or replace function public.analytics_kpis(p_from date, p_to date, p_f jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb; v_leads integer; v_lo timestamptz := p_from::timestamp at time zone 'Asia/Jerusalem'; v_hi timestamptz := (p_to + 1)::timestamp at time zone 'Asia/Jerusalem';
begin
  select jsonb_build_object(
    'visitors', count(distinct visitor_id), 'sessions', count(*), 'pageviews', coalesce(sum(pages), 0),
    'newVisitors', count(distinct visitor_id) filter (where is_new), 'returningVisitors', count(distinct visitor_id) filter (where not is_new),
    'avgDurationS', coalesce(round(avg(case when engaged_ms > 0 then engaged_ms / 1000.0
                                             else extract(epoch from (last_at - started_at)) end)
                                   filter (where engaged_ms > 0 or last_at > started_at))::int, 0),
    'whatsapp', coalesce(sum(whatsapp), 0), 'phone', coalesce(sum(phone), 0), 'email', coalesce(sum(email), 0),
    'cta', coalesce(sum(cta), 0), 'formStarts', count(*) filter (where form_start),
    'convertedSessions', count(*) filter (where lead_id is not null),
    'bounced', count(*) filter (where pages <= 1 and engaged_ms < 10000 and cta + whatsapp + phone + email = 0)
  ) into r from public.analytics_sess(p_from, p_to, p_f);
  if public.analytics_filtered(p_f) then
    v_leads := coalesce((r ->> 'convertedSessions')::int, 0);
  else
    select count(*) into v_leads from public.site_leads where source <> 'manual' and created_at >= v_lo and created_at < v_hi;
  end if;
  return r || jsonb_build_object('leads', v_leads,
    'conversionRate', case when (r ->> 'sessions')::int = 0 then 0 else round(100.0 * (r ->> 'convertedSessions')::int / (r ->> 'sessions')::int, 1) end);
end $$;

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
    from public.analytics_sessions
    where started_at >= (v_from::timestamp at time zone 'Asia/Jerusalem') and started_at < ((v_to + 1)::timestamp at time zone 'Asia/Jerusalem')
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
revoke all on function public.analytics_channel(text, text, text), public.analytics_sess(date, date, jsonb), public.analytics_filtered(jsonb),
  public.analytics_kpis(date, date, jsonb), public.analytics_refresh_daily(date, date) from public, anon, authenticated;

-- ───────────────────────── Collection (public, validated) ─────────────────────────
create or replace function public.site_track(p_events jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  e jsonb; n int := 0; t text; anon_t boolean; v_id bigint; sid text; vid text; v_path text; v_val int; v_ref text; v_target text;
  us text; um text; uc text; dev text; cv int; eid text; v_ch text;
begin
  if jsonb_typeof(p_events) <> 'array' then return; end if;
  if not public.site_rate_hit('track:global', 1500) then return; end if;
  for e in select * from jsonb_array_elements(p_events) loop
    n := n + 1; exit when n > 20;
    t := e ->> 'type';
    continue when t is null or t not in ('visit', 'page_view', 'click', 'scroll', 'engage', 'cta', 'whatsapp', 'phone', 'email',
      'service_view', 'project_open', 'form_view', 'form_start', 'form_abandon', 'video',
      'consent_accept', 'consent_reject', 'consent_custom', 'consent_withdraw');
    anon_t := t in ('consent_reject', 'consent_withdraw');
    sid := case when anon_t then null else left(e ->> 'session_id', 40) end;
    vid := case when anon_t then null else left(e ->> 'visitor_id', 40) end;
    eid := left(nullif(e ->> 'event_id', ''), 40);
    v_path := left(e ->> 'path', 200);
    v_ref := left(e ->> 'referrer', 100);
    v_target := left(e ->> 'target', 120);
    us := left(regexp_replace(coalesce(e ->> 'utm_source', ''), '[^A-Za-z0-9_.:+ -]', '', 'g'), 60);
    um := left(regexp_replace(coalesce(e ->> 'utm_medium', ''), '[^A-Za-z0-9_.:+ -]', '', 'g'), 60);
    uc := left(regexp_replace(coalesce(e ->> 'utm_campaign', ''), '[^A-Za-z0-9_.:+ -]', '', 'g'), 80);
    dev := case when e ->> 'device' in ('mobile', 'tablet', 'desktop') then e ->> 'device' end;
    cv := case when (e ->> 'consent_v') ~ '^[0-9]{1,4}$' then (e ->> 'consent_v')::int end;
    v_val := case when (e ->> 'value') ~ '^[0-9]{1,9}$' then (e ->> 'value')::int end;
    v_ch := public.analytics_channel(v_ref, us, um);
    v_id := null;
    insert into public.site_events (type, visitor_id, session_id, path, referrer, target, device, consent_v, event_id, utm_source, utm_medium, utm_campaign, channel, value)
    values (t, vid, sid, v_path, v_ref, v_target, dev, cv, eid, nullif(us, ''), nullif(um, ''), nullif(uc, ''), case when sid is null then null else v_ch end, v_val)
    on conflict (event_id) where event_id is not null do nothing
    returning id into v_id;
    continue when v_id is null;
    if sid is not null and vid is not null and t not like 'consent%' then
      insert into public.analytics_sessions (session_id, visitor_id, landing_path, exit_path, referrer, channel, utm_source, utm_medium, utm_campaign, device, is_new, consent_v)
      values (sid, vid, v_path, v_path, nullif(v_ref, ''), v_ch, nullif(us, ''), nullif(um, ''), nullif(uc, ''), dev,
              not exists (select 1 from public.analytics_sessions where visitor_id = vid and session_id <> sid), cv)
      on conflict (session_id) do nothing;
      update public.analytics_sessions s set
        last_at = now(),
        exit_path = case when t in ('visit', 'page_view') then v_path else s.exit_path end,
        pages = s.pages + (t = 'page_view')::int,
        events = s.events + 1,
        engaged_ms = s.engaged_ms + case when t = 'engage' then least(coalesce(v_val, 0), 120000) else 0 end,
        max_scroll = greatest(s.max_scroll, case when t = 'scroll' then least(coalesce(v_val, 0), 100) else 0 end),
        cta = s.cta + (t = 'cta')::int, whatsapp = s.whatsapp + (t = 'whatsapp')::int,
        phone = s.phone + (t = 'phone')::int, email = s.email + (t = 'email')::int,
        service_views = s.service_views + (t = 'service_view')::int,
        form_view = s.form_view or t = 'form_view', form_start = s.form_start or t = 'form_start'
      where s.session_id = sid;
    end if;
  end loop;
end $$;
grant execute on function public.site_track(jsonb) to anon, authenticated;

-- Contact form: de-duplicated, attributed, and a conversion event is written only after the lead row exists.
create or replace function public.site_public_lead_attr(p_data jsonb, p_attr jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v jsonb; v_id uuid; v_rid text := left(nullif(p_attr ->> 'requestId', ''), 40);
  v_phone text := regexp_replace(coalesce(p_data ->> 'phone', ''), '\D', '', 'g');
  v_sid text := left(nullif(p_attr ->> 'sid', ''), 40); v_vid text := left(nullif(p_attr ->> 'vid', ''), 40);
  us text := left(regexp_replace(coalesce(p_attr ->> 'utm_source', ''), '[^A-Za-z0-9_.:+ -]', '', 'g'), 60);
  um text := left(regexp_replace(coalesce(p_attr ->> 'utm_medium', ''), '[^A-Za-z0-9_.:+ -]', '', 'g'), 60);
  uc text := left(regexp_replace(coalesce(p_attr ->> 'utm_campaign', ''), '[^A-Za-z0-9_.:+ -]', '', 'g'), 80);
  v_ref text := left(coalesce(p_attr ->> 'referrer', ''), 100); v_page text := left(nullif(p_attr ->> 'page', ''), 200);
  v_ch text;
begin
  if v_rid is not null then
    select id into v_id from public.site_leads where request_id = v_rid;
    if v_id is not null then return jsonb_build_object('lead', v_id, 'again', true, 'duplicate', true); end if;
  end if;
  if length(v_phone) >= 9 then
    select id into v_id from public.site_leads
     where created_at > now() - interval '10 minutes' and regexp_replace(coalesce(phone, ''), '\D', '', 'g') = v_phone
       and coalesce(message, '') = coalesce(nullif(btrim(p_data ->> 'message'), ''), '')
     order by created_at desc limit 1;
    if v_id is not null then return jsonb_build_object('lead', v_id, 'again', true, 'duplicate', true); end if;
  end if;
  v := public.site_public_lead(p_data);
  v_id := (v ->> 'lead')::uuid;
  v_ch := case when v_sid is null then null else public.analytics_channel(v_ref, us, um) end;
  update public.site_leads set request_id = v_rid, page = v_page, referrer = nullif(v_ref, ''), channel = v_ch,
         utm_source = nullif(us, ''), utm_medium = nullif(um, ''), utm_campaign = nullif(uc, ''), visitor_id = v_vid, session_id = v_sid
   where id = v_id;
  if v_sid is not null and v_vid is not null then
    insert into public.site_events (type, visitor_id, session_id, path, target, channel, utm_source, utm_medium, utm_campaign, event_id)
    values ('lead', v_vid, v_sid, v_page, 'contact_form', v_ch, nullif(us, ''), nullif(um, ''), nullif(uc, ''), 'lead:' || v_id::text)
    on conflict (event_id) where event_id is not null do nothing;
    update public.analytics_sessions set lead_id = v_id, last_at = now() where session_id = v_sid and visitor_id = v_vid;
  end if;
  return v;
end $$;
grant execute on function public.site_public_lead_attr(jsonb, jsonb) to anon, authenticated;

-- Lead JSON now carries the attribution, for the CRM card.
create or replace function public.site_lead_json(l public.site_leads)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', l.id, 'createdAt', l.created_at, 'updatedAt', l.updated_at, 'source', l.source, 'sourceDetail', l.source_detail,
    'businessName', l.business_name, 'contactName', l.contact_name, 'phone', l.phone, 'email', l.email,
    'message', l.message, 'industry', l.industry, 'needs', to_jsonb(l.needs), 'quizVersion', l.quiz_version,
    'demoToken', l.demo_token, 'status', l.status, 'ownerId', l.owner_id,
    'ownerEmail', (select email from public.site_members where user_id = l.owner_id),
    'nextAction', l.next_action, 'nextActionAt', l.next_action_at, 'firstReplyAt', l.first_reply_at,
    'page', l.page, 'channel', l.channel, 'referrer', l.referrer,
    'utmSource', l.utm_source, 'utmMedium', l.utm_medium, 'utmCampaign', l.utm_campaign
  )
$$;

-- ───────────────────────── Read API (admin and sales only) ─────────────────────────
create or replace function public.analytics_overview(p_from date, p_to date, p_f jsonb default '{}'::jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_days int := p_to - p_from + 1; v_pf date := p_from - (p_to - p_from + 1); v_pt date := p_from - 1;
        v_lo timestamptz := p_from::timestamp at time zone 'Asia/Jerusalem'; v_hi timestamptz := (p_to + 1)::timestamp at time zone 'Asia/Jerusalem';
        v_series jsonb; v_pages jsonb; v_ch jsonb; v_cons jsonb; v_has boolean;
begin
  perform public.site_require(array['admin', 'sales']);
  if p_to < p_from or v_days > 800 then raise exception 'invalid' using errcode = '22023'; end if;
  if not public.analytics_filtered(p_f) then
    perform public.analytics_refresh_daily(p_from, p_to);
    select coalesce(jsonb_agg(jsonb_build_object('day', a.day, 'visitors', a.visitors, 'sessions', a.sessions, 'pageviews', a.pageviews, 'leads', a.leads,
             'contacts', a.whatsapp + a.phone + a.email) order by a.day), '[]'::jsonb)
      into v_series from public.analytics_daily a where a.day between p_from and p_to;
  else
    select coalesce(jsonb_agg(jsonb_build_object('day', g::date, 'visitors', coalesce(x.visitors, 0), 'sessions', coalesce(x.sessions, 0),
             'pageviews', coalesce(x.pageviews, 0), 'leads', coalesce(x.leads, 0), 'contacts', coalesce(x.contacts, 0)) order by g), '[]'::jsonb)
      into v_series
      from generate_series(p_from, p_to, interval '1 day') g
      left join (select (started_at at time zone 'Asia/Jerusalem')::date as dy, count(distinct visitor_id) visitors, count(*) sessions, sum(pages) pageviews,
                        count(*) filter (where lead_id is not null) leads, sum(whatsapp + phone + email) contacts
                   from public.analytics_sess(p_from, p_to, p_f) group by 1) x on x.dy = g::date;
  end if;
  select coalesce(jsonb_agg(r order by (r ->> 'views')::int desc), '[]'::jsonb) into v_pages from (
    select jsonb_build_object('path', ev.path, 'views', count(*), 'visitors', count(distinct ev.visitor_id)) r
      from public.site_events ev join public.analytics_sess(p_from, p_to, p_f) s on s.session_id = ev.session_id
     where ev.type = 'page_view' and ev.created_at >= v_lo and ev.created_at < v_hi
     group by ev.path order by count(*) desc limit 8) q;
  select coalesce(jsonb_agg(r order by (r ->> 'sessions')::int desc), '[]'::jsonb) into v_ch from (
    select jsonb_build_object('channel', channel, 'sessions', count(*), 'visitors', count(distinct visitor_id), 'leads', count(*) filter (where lead_id is not null)) r
      from public.analytics_sess(p_from, p_to, p_f) group by channel) q;
  select jsonb_build_object(
    'accept', count(*) filter (where type in ('consent_accept', 'consent_custom')),
    'reject', count(*) filter (where type in ('consent_reject', 'consent_withdraw'))) into v_cons
    from public.site_events where type like 'consent%' and created_at >= v_lo and created_at < v_hi;
  select exists (select 1 from public.analytics_sessions) into v_has;
  return jsonb_build_object(
    'range', jsonb_build_object('from', p_from, 'to', p_to, 'days', v_days, 'prevFrom', v_pf, 'prevTo', v_pt),
    'cur', public.analytics_kpis(p_from, p_to, p_f), 'prev', public.analytics_kpis(v_pf, v_pt, p_f),
    'series', v_series, 'pages', v_pages, 'channels', v_ch, 'consent', v_cons, 'hasData', v_has,
    'firstDataAt', (select min(started_at) from public.analytics_sessions));
end $$;

create or replace function public.analytics_live(p_limit int default 40)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_active int; v_rows jsonb;
begin
  perform public.site_require(array['admin', 'sales']);
  select count(distinct visitor_id) into v_active from public.analytics_sessions where last_at > now() - interval '5 minutes';
  select coalesce(jsonb_agg(jsonb_build_object('at', created_at, 'type', type, 'path', path, 'target', target, 'device', device, 'channel', channel, 'value', value) order by created_at desc), '[]'::jsonb)
    into v_rows from (select * from public.site_events where type not in ('engage', 'scroll') and type not like 'consent%' order by created_at desc limit least(greatest(p_limit, 1), 100)) q;
  return jsonb_build_object('active', v_active, 'events', v_rows, 'now', now());
end $$;

create or replace function public.analytics_pages(p_from date, p_to date, p_f jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_lo timestamptz := p_from::timestamp at time zone 'Asia/Jerusalem'; v_hi timestamptz := (p_to + 1)::timestamp at time zone 'Asia/Jerusalem'; r jsonb;
begin
  perform public.site_require(array['admin', 'sales']);
  with s as (select * from public.analytics_sess(p_from, p_to, p_f)),
  ev as (select e.* from public.site_events e join s on s.session_id = e.session_id where e.created_at >= v_lo and e.created_at < v_hi),
  pv as (select path, count(*) views, count(distinct session_id) visits, count(distinct visitor_id) visitors from ev where type = 'page_view' group by path),
  eng as (select path, avg(t)::int ms from (select path, session_id, sum(value) t from ev where type = 'engage' group by path, session_id) q group by path),
  sc as (select path, count(*) filter (where m >= 25) s25, count(*) filter (where m >= 50) s50, count(*) filter (where m >= 75) s75,
                count(*) filter (where m >= 100) s100, round(avg(m))::int deepest
           from (select path, session_id, max(value) m from ev where type = 'scroll' group by path, session_id) q group by path),
  ck as (select path, count(*) clicks from ev where type in ('click', 'cta', 'whatsapp', 'phone', 'email', 'service_view', 'project_open') group by path),
  ex as (select exit_path path, count(*) exits from s group by exit_path),
  ld as (select page path, count(*) leads from public.site_leads where source <> 'manual' and created_at >= v_lo and created_at < v_hi group by page),
  lc as (select landing_path path, count(*) filter (where lead_id is not null) converted from s group by landing_path)
  select coalesce(jsonb_agg(jsonb_build_object(
     'path', pv.path, 'views', pv.views, 'visits', pv.visits, 'visitors', pv.visitors,
     'engagedS', coalesce(round(eng.ms / 1000.0), 0), 'deepest', coalesce(sc.deepest, 0),
     's25', coalesce(sc.s25, 0), 's50', coalesce(sc.s50, 0), 's75', coalesce(sc.s75, 0), 's100', coalesce(sc.s100, 0),
     'clicks', coalesce(ck.clicks, 0), 'exits', coalesce(ex.exits, 0),
     'exitRate', case when pv.visits = 0 then 0 else round(100.0 * least(coalesce(ex.exits, 0), pv.visits) / pv.visits, 1) end,
     'leads', coalesce(ld.leads, 0), 'landingConverted', coalesce(lc.converted, 0)) order by pv.views desc), '[]'::jsonb)
  into r
  from pv left join eng using (path) left join sc using (path) left join ck using (path) left join ex using (path) left join ld using (path) left join lc using (path);
  return r;
end $$;

create or replace function public.analytics_page_detail(p_path text, p_from date, p_to date, p_f jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_lo timestamptz := p_from::timestamp at time zone 'Asia/Jerusalem'; v_hi timestamptz := (p_to + 1)::timestamp at time zone 'Asia/Jerusalem';
        v_series jsonb; v_ch jsonb; v_clicks jsonb; v_dev jsonb; v_ref jsonb;
begin
  perform public.site_require(array['admin', 'sales']);
  with s as (select * from public.analytics_sess(p_from, p_to, p_f)),
  ev as (select e.* from public.site_events e join s on s.session_id = e.session_id where e.created_at >= v_lo and e.created_at < v_hi and e.path = p_path)
  select
    (select coalesce(jsonb_agg(jsonb_build_object('day', g::date, 'views', coalesce(x.views, 0), 'visitors', coalesce(x.visitors, 0)) order by g), '[]'::jsonb)
       from generate_series(p_from, p_to, interval '1 day') g
       left join (select (created_at at time zone 'Asia/Jerusalem')::date as dy, count(*) views, count(distinct visitor_id) visitors from ev where type = 'page_view' group by 1) x on x.dy = g::date),
    (select coalesce(jsonb_agg(jsonb_build_object('channel', channel, 'sessions', n) order by n desc), '[]'::jsonb)
       from (select s.channel, count(distinct s.session_id) n from s where s.session_id in (select session_id from ev where type = 'page_view') group by s.channel) q),
    (select coalesce(jsonb_agg(jsonb_build_object('target', target, 'type', type, 'n', n) order by n desc), '[]'::jsonb)
       from (select coalesce(target, '—') target, type, count(*) n from ev where type in ('click', 'cta', 'whatsapp', 'phone', 'email', 'service_view', 'project_open') group by 1, 2 order by 3 desc limit 15) q),
    (select coalesce(jsonb_agg(jsonb_build_object('device', coalesce(device, 'לא ידוע'), 'n', n) order by n desc), '[]'::jsonb)
       from (select device, count(distinct session_id) n from ev where type = 'page_view' group by device) q),
    (select coalesce(jsonb_agg(jsonb_build_object('referrer', coalesce(referrer, 'ישיר'), 'n', n) order by n desc), '[]'::jsonb)
       from (select s.referrer, count(*) n from s where s.landing_path = p_path group by s.referrer order by 2 desc limit 8) q)
  into v_series, v_ch, v_clicks, v_dev, v_ref;
  return jsonb_build_object('path', p_path, 'series', v_series, 'channels', v_ch, 'clicks', v_clicks, 'devices', v_dev, 'referrers', v_ref);
end $$;

create or replace function public.analytics_behavior(p_from date, p_to date, p_f jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_lo timestamptz := p_from::timestamp at time zone 'Asia/Jerusalem'; v_hi timestamptz := (p_to + 1)::timestamp at time zone 'Asia/Jerusalem'; r jsonb;
begin
  perform public.site_require(array['admin', 'sales']);
  with s as (select * from public.analytics_sess(p_from, p_to, p_f)),
  ev as (select e.* from public.site_events e join s on s.session_id = e.session_id where e.created_at >= v_lo and e.created_at < v_hi)
  select jsonb_build_object(
    'byType', (select coalesce(jsonb_agg(jsonb_build_object('type', type, 'n', n) order by n desc), '[]'::jsonb) from (select type, count(*) n from ev group by type) q),
    'services', (select coalesce(jsonb_agg(jsonb_build_object('target', target, 'n', n, 'visitors', v) order by n desc), '[]'::jsonb)
                   from (select coalesce(target, '—') target, count(*) n, count(distinct visitor_id) v from ev where type = 'service_view' group by 1 order by 2 desc limit 12) q),
    'projects', (select coalesce(jsonb_agg(jsonb_build_object('target', target, 'n', n, 'visitors', v) order by n desc), '[]'::jsonb)
                   from (select coalesce(target, '—') target, count(*) n, count(distinct visitor_id) v from ev where type = 'project_open' group by 1 order by 2 desc limit 12) q),
    'ctas', (select coalesce(jsonb_agg(jsonb_build_object('target', target, 'n', n, 'visitors', v) order by n desc), '[]'::jsonb)
               from (select coalesce(target, '—') target, count(*) n, count(distinct visitor_id) v from ev where type = 'cta' group by 1 order by 2 desc limit 12) q),
    'clicks', (select coalesce(jsonb_agg(jsonb_build_object('target', target, 'n', n) order by n desc), '[]'::jsonb)
                 from (select coalesce(target, '—') target, count(*) n from ev where type = 'click' group by 1 order by 2 desc limit 12) q),
    'contacts', jsonb_build_object('whatsapp', (select count(*) from ev where type = 'whatsapp'), 'phone', (select count(*) from ev where type = 'phone'),
                                   'email', (select count(*) from ev where type = 'email')),
    'scroll', jsonb_build_object('s25', (select count(distinct session_id) from ev where type = 'scroll' and value >= 25),
                                 's50', (select count(distinct session_id) from ev where type = 'scroll' and value >= 50),
                                 's75', (select count(distinct session_id) from ev where type = 'scroll' and value >= 75),
                                 's100', (select count(distinct session_id) from ev where type = 'scroll' and value >= 100),
                                 'sessions', (select count(*) from s)),
    'form', jsonb_build_object('viewed', (select count(*) from s where form_view), 'started', (select count(*) from s where form_start),
                               'submitted', (select count(*) from s where lead_id is not null),
                               'abandoned', (select count(*) from s where form_start and lead_id is null)),
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('device', coalesce(device, 'לא ידוע'), 'n', n) order by n desc), '[]'::jsonb) from (select device, count(*) n from s group by device) q)
  ) into r;
  return r;
end $$;

create or replace function public.analytics_funnel(p_from date, p_to date, p_f jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform public.site_require(array['admin', 'sales']);
  with s as (select * from public.analytics_sess(p_from, p_to, p_f)),
  svc as (select s.*, (s.service_views > 0 or exists (select 1 from public.site_events e where e.session_id = s.session_id and e.type = 'page_view'
            and e.path in ('/systems', '/websites', '/ecommerce', '/work'))) as svc_ok from s),
  f as (select svc.*, (lead_id is not null) as s5,
               (lead_id is not null or form_view or form_start) as s4,
               (lead_id is not null or form_view or form_start or cta > 0) as s3,
               (lead_id is not null or form_view or form_start or cta > 0 or svc_ok) as s2 from svc)
  select jsonb_build_object(
    'stages', jsonb_build_array(
      jsonb_build_object('key', 'visit', 'n', (select count(*) from f)),
      jsonb_build_object('key', 'service', 'n', (select count(*) from f where s2)),
      jsonb_build_object('key', 'cta', 'n', (select count(*) from f where s3)),
      jsonb_build_object('key', 'form_open', 'n', (select count(*) from f where s4)),
      jsonb_build_object('key', 'lead', 'n', (select count(*) from f where s5)),
      jsonb_build_object('key', 'handled', 'n', (select count(*) from public.site_leads l where l.id in (select lead_id from f where lead_id is not null) and l.status <> 'new'))),
    'started', (select count(*) from f where form_start),
    'abandoned', (select count(*) from f where form_start and lead_id is null),
    'whatsapp', (select count(*) from f where whatsapp > 0), 'phone', (select count(*) from f where phone > 0), 'email', (select count(*) from f where email > 0)
  ) into r;
  return r;
end $$;

create or replace function public.analytics_sources(p_from date, p_to date, p_f jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform public.site_require(array['admin', 'sales']);
  select jsonb_build_object(
    'channels', (select coalesce(jsonb_agg(x order by (x ->> 'sessions')::int desc), '[]'::jsonb) from (
        select jsonb_build_object('channel', channel, 'sessions', count(*), 'visitors', count(distinct visitor_id), 'pages', round(avg(pages), 1),
               'avgS', coalesce(round(avg(case when engaged_ms > 0 then engaged_ms / 1000.0 else extract(epoch from (last_at - started_at)) end))::int, 0),
               'leads', count(*) filter (where lead_id is not null),
               'contacts', coalesce(sum(whatsapp + phone + email), 0)) x
          from public.analytics_sess(p_from, p_to, p_f) group by channel) q),
    'campaigns', (select coalesce(jsonb_agg(x order by (x ->> 'sessions')::int desc), '[]'::jsonb) from (
        select jsonb_build_object('campaign', utm_campaign, 'source', utm_source, 'medium', utm_medium, 'sessions', count(*), 'leads', count(*) filter (where lead_id is not null)) x
          from public.analytics_sess(p_from, p_to, p_f) where utm_campaign is not null or utm_source is not null
         group by utm_campaign, utm_source, utm_medium order by count(*) desc limit 30) q),
    'landings', (select coalesce(jsonb_agg(x order by (x ->> 'sessions')::int desc), '[]'::jsonb) from (
        select jsonb_build_object('path', landing_path, 'sessions', count(*), 'leads', count(*) filter (where lead_id is not null)) x
          from public.analytics_sess(p_from, p_to, p_f) group by landing_path order by count(*) desc limit 20) q),
    'referrers', (select coalesce(jsonb_agg(x order by (x ->> 'sessions')::int desc), '[]'::jsonb) from (
        select jsonb_build_object('host', referrer, 'sessions', count(*)) x
          from public.analytics_sess(p_from, p_to, p_f) where referrer is not null group by referrer order by count(*) desc limit 15) q),
    'options', jsonb_build_object(
        'channels', (select coalesce(jsonb_agg(distinct channel), '[]'::jsonb) from public.analytics_sessions),
        'campaigns', (select coalesce(jsonb_agg(distinct utm_campaign), '[]'::jsonb) from public.analytics_sessions where utm_campaign is not null),
        'landings', (select coalesce(jsonb_agg(distinct landing_path), '[]'::jsonb) from public.analytics_sessions where landing_path is not null))
  ) into r;
  return r;
end $$;

create or replace function public.analytics_report(p_from date, p_to date, p_group text, p_f jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb; v_g text := case when p_group in ('day', 'week', 'month') then p_group else 'day' end;
begin
  perform public.site_require(array['admin', 'sales']);
  select coalesce(jsonb_agg(jsonb_build_object('period', per, 'visitors', visitors, 'sessions', sessions, 'pageviews', pageviews,
          'avgS', avgs, 'leads', leads, 'whatsapp', wa, 'phone', ph, 'email', em) order by per), '[]'::jsonb) into r
  from (
    select date_trunc(v_g, started_at at time zone 'Asia/Jerusalem')::date per, count(distinct visitor_id) visitors, count(*) sessions, sum(pages) pageviews,
           coalesce(round(avg(case when engaged_ms > 0 then engaged_ms / 1000.0 else extract(epoch from (last_at - started_at)) end))::int, 0) avgs,
           count(*) filter (where lead_id is not null) leads, sum(whatsapp) wa, sum(phone) ph, sum(email) em
      from public.analytics_sess(p_from, p_to, p_f) group by 1) q;
  return jsonb_build_object('group', v_g, 'rows', r);
end $$;

create or replace function public.analytics_settings_get()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.site_require(array['admin', 'sales']);
  return (select jsonb_build_object('businessType', business_type, 'retentionDays', retention_days, 'updatedAt', updated_at,
            'events', (select count(*) from public.site_events), 'sessions', (select count(*) from public.analytics_sessions),
            'oldest', (select min(created_at) from public.site_events)) from public.analytics_settings);
end $$;

create or replace function public.analytics_settings_set(p_retention integer, p_business text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.site_require(array['admin']);
  if p_retention not between 30 and 1825 or p_business not in ('services', 'store', 'realestate', 'booking', 'marketplace') then
    raise exception 'invalid' using errcode = '22023';
  end if;
  update public.analytics_settings set retention_days = p_retention, business_type = p_business, updated_at = now(), updated_by = public.site_email();
  perform public.site_log('analytics.settings', '-', jsonb_build_object('retentionDays', p_retention, 'businessType', p_business));
  return public.analytics_settings_get();
end $$;

-- Deletes raw measurements (events + sessions) before a date, or everything. The daily totals stay unless p_all.
create or replace function public.analytics_purge(p_before date, p_all boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_cut timestamptz; ne bigint; ns bigint;
begin
  perform public.site_require(array['admin']);
  if p_all then
    select count(*) into ne from public.site_events; select count(*) into ns from public.analytics_sessions;
    update public.site_leads set session_id = null, visitor_id = null;
    delete from public.site_events; delete from public.analytics_sessions; delete from public.analytics_daily;
  else
    if p_before is null or p_before > current_date then raise exception 'invalid' using errcode = '22023'; end if;
    v_cut := p_before::timestamp at time zone 'Asia/Jerusalem';
    perform public.analytics_refresh_daily((select coalesce(min(created_at at time zone 'Asia/Jerusalem')::date, p_before) from public.site_events), p_before);
    update public.site_leads set session_id = null, visitor_id = null where created_at < v_cut;
    with d as (delete from public.site_events where created_at < v_cut returning 1) select count(*) into ne from d;
    with d as (delete from public.analytics_sessions where started_at < v_cut returning 1) select count(*) into ns from d;
  end if;
  perform public.site_log('analytics.purge', case when p_all then 'all' else p_before::text end, jsonb_build_object('events', ne, 'sessions', ns));
  return jsonb_build_object('events', ne, 'sessions', ns);
end $$;

-- Nightly retention now follows the setting; totals per day are rolled up before raw rows are removed.
create or replace function public.site_events_purge()
returns void language plpgsql security definer set search_path = public as $$
declare d int; v_cut date;
begin
  select retention_days into d from public.analytics_settings;
  v_cut := (now() - make_interval(days => coalesce(d, 395)))::date;
  perform public.analytics_refresh_daily((select coalesce(min(created_at at time zone 'Asia/Jerusalem')::date, v_cut) from public.site_events), v_cut);
  update public.site_leads set session_id = null, visitor_id = null where created_at < v_cut::timestamp at time zone 'Asia/Jerusalem' and (session_id is not null or visitor_id is not null);
  delete from public.site_events where created_at < v_cut::timestamp at time zone 'Asia/Jerusalem';
  delete from public.analytics_sessions where started_at < v_cut::timestamp at time zone 'Asia/Jerusalem';
end $$;

revoke all on function public.analytics_overview(date, date, jsonb), public.analytics_live(int), public.analytics_pages(date, date, jsonb),
  public.analytics_page_detail(text, date, date, jsonb), public.analytics_behavior(date, date, jsonb), public.analytics_funnel(date, date, jsonb),
  public.analytics_sources(date, date, jsonb), public.analytics_report(date, date, text, jsonb), public.analytics_settings_get(),
  public.analytics_settings_set(integer, text), public.analytics_purge(date, boolean), public.site_events_purge() from public, anon;
grant execute on function public.analytics_overview(date, date, jsonb), public.analytics_live(int), public.analytics_pages(date, date, jsonb),
  public.analytics_page_detail(text, date, date, jsonb), public.analytics_behavior(date, date, jsonb), public.analytics_funnel(date, date, jsonb),
  public.analytics_sources(date, date, jsonb), public.analytics_report(date, date, text, jsonb), public.analytics_settings_get(),
  public.analytics_settings_set(integer, text), public.analytics_purge(date, boolean) to authenticated;

-- ── Filter options for the dashboard (admin / sales) ──
create or replace function public.analytics_options()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.site_require(array['admin', 'sales']);
  return jsonb_build_object(
    'channels', (select coalesce(jsonb_agg(distinct channel), '[]'::jsonb) from public.analytics_sessions),
    'campaigns', (select coalesce(jsonb_agg(distinct utm_campaign), '[]'::jsonb) from public.analytics_sessions where utm_campaign is not null),
    'landings', (select coalesce(jsonb_agg(distinct landing_path), '[]'::jsonb) from public.analytics_sessions where landing_path is not null));
end $$;
revoke all on function public.analytics_options() from public, anon;
grant execute on function public.analytics_options() to authenticated;
