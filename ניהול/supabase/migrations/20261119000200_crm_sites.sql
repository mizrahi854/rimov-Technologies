-- RIMOV CRM · sites, assets (domain / hosting / SSL), uptime checks, maintenance log and suggestions.

create table public.crm_sites (
  id                     uuid primary key default gen_random_uuid(),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  revision               integer not null default 1,
  client_id              uuid not null,
  project_id             uuid,
  name                   text not null check (char_length(btrim(name)) between 1 and 120),
  public_url             text not null check (public_url ~ '^https://[a-z0-9.-]+(:[0-9]+)?(/.*)?$'),
  platform               text not null default 'next' check (platform in ('next', 'vite', 'wordpress', 'shopify', 'wix', 'other')),
  github_url             text check (github_url ~ '^https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/?$'),
  vercel_project_ref     text check (char_length(vercel_project_ref) <= 120),
  lifecycle              text not null default 'building' check (lifecycle in ('building', 'live', 'paused', 'archived')),
  health                 text not null default 'unknown' check (health in ('unknown', 'up', 'suspect', 'down', 'limited')),
  monitor_enabled        boolean not null default false,
  monitor_path           text not null default '/' check (monitor_path ~ '^/[A-Za-z0-9/_.~%-]*$' and char_length(monitor_path) <= 200),
  maintenance_plan       text not null default 'none' check (maintenance_plan in ('none', 'basic', 'full')),
  maintenance_started_at timestamptz,
  maintenance_until      timestamptz,
  last_probe_at          timestamptz,
  last_service_at        timestamptz,
  published_at           timestamptz,
  foreign key (client_id) references public.crm_clients (id) on delete restrict,
  foreign key (client_id, project_id) references public.crm_projects (client_id, id) on delete restrict,
  unique (client_id, id)
);
create index crm_sites_client on public.crm_sites (client_id, lifecycle);

alter table public.crm_tasks add constraint crm_tasks_site_fk foreign key (client_id, site_id) references public.crm_sites (client_id, id) on delete restrict;
alter table public.crm_activities add constraint crm_activities_site_fk foreign key (site_id) references public.crm_sites (id) on delete set null;
alter table public.crm_files add constraint crm_files_site_fk foreign key (site_id) references public.crm_sites (id) on delete restrict;
alter table public.crm_reminders add constraint crm_reminders_site_fk foreign key (site_id) references public.crm_sites (id) on delete cascade;

create table public.crm_site_assets (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  client_id         uuid not null,
  site_id           uuid not null,
  kind              text not null check (kind in ('domain', 'hosting', 'ssl')),
  label             text not null check (char_length(btrim(label)) between 1 and 120),
  provider          text check (char_length(provider) <= 80),
  renew_on          date,
  payer             text check (payer in ('studio', 'client', 'unknown')),
  auto_renew        boolean,
  last_verified_at  timestamptz,
  source            text not null default 'manual' check (source in ('manual', 'probe')),
  foreign key (client_id, site_id) references public.crm_sites (client_id, id) on delete cascade
);
create index crm_site_assets_renew on public.crm_site_assets (renew_on, kind);

create table public.crm_site_checks (
  id           uuid primary key default gen_random_uuid(),
  site_id      uuid not null references public.crm_sites (id) on delete cascade,
  slot_at      timestamptz not null,
  checked_at   timestamptz not null default now(),
  category     text not null check (category in ('ok', 'fail', 'limited')),
  status_code  integer,
  duration_ms  integer,
  detail       text check (char_length(detail) <= 120),
  worker       text not null default 'manual' check (worker in ('manual', 'cron')),
  unique (site_id, slot_at)
);
create index crm_site_checks_recent on public.crm_site_checks (site_id, checked_at desc);

create table public.crm_site_incidents (
  id             uuid primary key default gen_random_uuid(),
  site_id        uuid not null references public.crm_sites (id) on delete cascade,
  opened_at      timestamptz not null default now(),
  closed_at      timestamptz,
  first_check_id uuid not null references public.crm_site_checks (id) on delete cascade,
  last_check_id  uuid not null references public.crm_site_checks (id) on delete cascade,
  cause          text not null
);
create unique index crm_site_one_open_incident on public.crm_site_incidents (site_id) where closed_at is null;

create table public.crm_maintenance_entries (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  client_id        uuid not null,
  site_id          uuid not null,
  kind             text not null default 'update' check (kind in ('update', 'fix', 'content', 'check', 'security', 'other')),
  performed_at     timestamptz not null default now(),
  title            text not null check (char_length(btrim(title)) between 1 and 160),
  internal_notes   text check (char_length(internal_notes) <= 4000),
  client_summary   text check (char_length(client_summary) <= 1000),
  artifact_file_id uuid references public.crm_files (id) on delete set null,
  published_at     timestamptz,
  counts_as_update boolean not null default true,
  foreign key (client_id, site_id) references public.crm_sites (client_id, id) on delete cascade,
  constraint crm_maint_publish check (published_at is null or char_length(btrim(coalesce(client_summary, ''))) > 0)
);
create index crm_maintenance_site on public.crm_maintenance_entries (site_id, performed_at desc);

create table public.crm_maintenance_suggestions (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  site_id       uuid not null references public.crm_sites (id) on delete cascade,
  rule_code     text not null,
  evidence      jsonb not null default '{}'::jsonb,
  title         text not null,
  state         text not null default 'open' check (state in ('open', 'snoozed', 'task', 'dismissed')),
  observed_at   timestamptz not null default now(),
  snoozed_until timestamptz,
  dismiss_reason text check (char_length(dismiss_reason) <= 300),
  task_id       uuid references public.crm_tasks (id) on delete set null
);
create unique index crm_suggestion_open on public.crm_maintenance_suggestions (site_id, rule_code) where state in ('open', 'snoozed');

-- Owner-issued token for an external scheduler (Supabase Cron / Vercel Cron) to record checks. Stored hashed.
create table public.crm_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.crm_sites enable row level security;
alter table public.crm_site_assets enable row level security;
alter table public.crm_site_checks enable row level security;
alter table public.crm_site_incidents enable row level security;
alter table public.crm_maintenance_entries enable row level security;
alter table public.crm_maintenance_suggestions enable row level security;
alter table public.crm_settings enable row level security;
revoke all on public.crm_sites, public.crm_site_assets, public.crm_site_checks, public.crm_site_incidents,
  public.crm_maintenance_entries, public.crm_maintenance_suggestions, public.crm_settings from anon, authenticated, public;

-- ───────────────────────── JSON ─────────────────────────

create or replace function public.crm_site_json(s public.crm_sites)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('id', s.id, 'clientId', s.client_id, 'clientName', (select name from public.crm_clients where id = s.client_id),
    'projectId', s.project_id, 'projectTitle', (select title from public.crm_projects where id = s.project_id),
    'name', s.name, 'url', s.public_url, 'platform', s.platform, 'githubUrl', s.github_url, 'vercelProject', s.vercel_project_ref,
    'lifecycle', s.lifecycle, 'health', s.health, 'monitorEnabled', s.monitor_enabled, 'monitorPath', s.monitor_path,
    'plan', s.maintenance_plan, 'maintenanceStartedAt', s.maintenance_started_at, 'maintenanceUntil', s.maintenance_until,
    'lastProbeAt', s.last_probe_at, 'lastServiceAt', s.last_service_at, 'publishedAt', s.published_at, 'revision', s.revision,
    'monitorStale', s.monitor_enabled and s.lifecycle = 'live' and (s.last_probe_at is null or s.last_probe_at < now() - interval '45 minutes'),
    'daysSinceUpdate', case when s.maintenance_plan <> 'none' then
        extract(day from now() - coalesce(s.last_service_at, s.maintenance_started_at, s.created_at))::integer end,
    'nextRenewal', (select jsonb_build_object('kind', a.kind, 'label', a.label, 'renewOn', a.renew_on, 'payer', a.payer)
                      from public.crm_site_assets a where a.site_id = s.id and a.renew_on is not null order by a.renew_on limit 1),
    'missingDates', (select count(*) from public.crm_site_assets a where a.site_id = s.id and a.renew_on is null),
    'openIncident', (select jsonb_build_object('openedAt', i.opened_at, 'cause', i.cause) from public.crm_site_incidents i
                      where i.site_id = s.id and i.closed_at is null))
$$;

create or replace function public.crm_asset_json(a public.crm_site_assets)
returns jsonb language sql stable
as $$
  select jsonb_build_object('id', a.id, 'kind', a.kind, 'label', a.label, 'provider', a.provider, 'renewOn', a.renew_on,
    'payer', a.payer, 'autoRenew', a.auto_renew, 'lastVerifiedAt', a.last_verified_at, 'source', a.source,
    'daysLeft', case when a.renew_on is not null then a.renew_on - (now() at time zone 'Asia/Jerusalem')::date end)
$$;

create or replace function public.crm_maint_json(m public.crm_maintenance_entries)
returns jsonb language sql stable
as $$
  select jsonb_build_object('id', m.id, 'kind', m.kind, 'performedAt', m.performed_at, 'title', m.title,
    'internalNotes', m.internal_notes, 'clientSummary', m.client_summary, 'publishedAt', m.published_at,
    'countsAsUpdate', m.counts_as_update, 'fileId', m.artifact_file_id)
$$;

-- ───────────────────────── Sites ─────────────────────────

create or replace function public.crm_sites_list()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(public.crm_site_json(s) order by
                     case s.health when 'down' then 0 when 'suspect' then 1 else 2 end, s.lifecycle = 'archived', s.name)
                   from public.crm_sites s), '[]'::jsonb);
end;
$$;

-- p_data: clientId, projectId, name, url, platform, githubUrl, vercelProject, lifecycle, monitorEnabled, monitorPath,
--         plan, maintenanceUntil, published
create or replace function public.crm_site_save(p_id uuid, p_revision integer, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare s public.crm_sites; v_client uuid := nullif(p_data ->> 'clientId', '')::uuid; v_project uuid := nullif(p_data ->> 'projectId', '')::uuid;
  v_plan text := nullif(p_data ->> 'plan', ''); v_old_plan text;
begin
  perform public.crm_require_owner();
  if p_id is null then
    if v_project is not null and not exists (select 1 from public.crm_projects where id = v_project and client_id = v_client) then
      raise exception 'invalid project' using errcode = '22023', hint = 'project';
    end if;
    insert into public.crm_sites (client_id, project_id, name, public_url, platform, github_url, vercel_project_ref, lifecycle,
                                  monitor_enabled, monitor_path, maintenance_plan, maintenance_started_at)
    values (v_client, v_project, btrim(p_data ->> 'name'), lower(btrim(p_data ->> 'url')), coalesce(nullif(p_data ->> 'platform', ''), 'next'),
            nullif(btrim(p_data ->> 'githubUrl'), ''), nullif(btrim(p_data ->> 'vercelProject'), ''),
            coalesce(nullif(p_data ->> 'lifecycle', ''), 'building'), coalesce((p_data ->> 'monitorEnabled')::boolean, false),
            coalesce(nullif(btrim(p_data ->> 'monitorPath'), ''), '/'), coalesce(v_plan, 'none'),
            case when coalesce(v_plan, 'none') <> 'none' then now() end)
    returning * into s;
    perform public.crm_activity(s.client_id, 'site', 'נוסף אתר: ' || s.public_url, s.project_id, s.id);
  else
    select * into s from public.crm_sites where id = p_id for update;
    if s.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
    if p_revision is distinct from s.revision then perform public.crm_conflict(); end if;
    v_old_plan := s.maintenance_plan;
    if v_project is not null and not exists (select 1 from public.crm_projects where id = v_project and client_id = s.client_id) then
      raise exception 'invalid project' using errcode = '22023', hint = 'project';
    end if;
    update public.crm_sites set
      project_id = case when p_data ? 'projectId' then v_project else project_id end,
      name = coalesce(nullif(btrim(p_data ->> 'name'), ''), name),
      public_url = coalesce(nullif(lower(btrim(p_data ->> 'url')), ''), public_url),
      platform = coalesce(nullif(p_data ->> 'platform', ''), platform),
      github_url = case when p_data ? 'githubUrl' then nullif(btrim(p_data ->> 'githubUrl'), '') else github_url end,
      vercel_project_ref = case when p_data ? 'vercelProject' then nullif(btrim(p_data ->> 'vercelProject'), '') else vercel_project_ref end,
      lifecycle = coalesce(nullif(p_data ->> 'lifecycle', ''), lifecycle),
      monitor_enabled = coalesce((p_data ->> 'monitorEnabled')::boolean, monitor_enabled),
      monitor_path = coalesce(nullif(btrim(p_data ->> 'monitorPath'), ''), monitor_path),
      maintenance_plan = coalesce(v_plan, maintenance_plan),
      maintenance_started_at = case when coalesce(v_plan, maintenance_plan) = 'none' then null
                                    when v_old_plan = 'none' and coalesce(v_plan, 'none') <> 'none' then now() else maintenance_started_at end,
      maintenance_until = case when p_data ? 'maintenanceUntil' then nullif(p_data ->> 'maintenanceUntil', '')::timestamptz else maintenance_until end,
      published_at = case when p_data ? 'published' then case when (p_data ->> 'published')::boolean then coalesce(published_at, now()) end
                          else published_at end,
      health = case when coalesce(nullif(p_data ->> 'lifecycle', ''), lifecycle) = 'paused' then 'unknown' else health end,
      revision = revision + 1, updated_at = now()
    where id = p_id returning * into s;
  end if;
  perform public.crm_log('site.save', 'site', s.id::text, s.client_id);
  return public.crm_site_json(s);
end;
$$;

-- Rule-based maintenance suggestions. Every item explains why it is shown; nothing here claims a check ran.
create or replace function public.crm_site_refresh_suggestions(p_site uuid)
returns void language plpgsql volatile security definer set search_path = public
as $$
declare s public.crm_sites; a public.crm_site_assets; v_since timestamptz; v_fail integer;
begin
  select * into s from public.crm_sites where id = p_site;
  if s.id is null then return; end if;
  -- wake snoozed items whose time has come
  update public.crm_maintenance_suggestions set state = 'open', snoozed_until = null
   where site_id = p_site and state = 'snoozed' and snoozed_until <= now();
  for a in select * from public.crm_site_assets where site_id = p_site and renew_on is not null
           and renew_on <= public.crm_today() + 30 loop
    insert into public.crm_maintenance_suggestions (site_id, rule_code, evidence, title)
    values (p_site, 'renew:' || a.id, jsonb_build_object('renewOn', a.renew_on, 'kind', a.kind, 'payer', a.payer),
            'לבדוק חידוש ' || case a.kind when 'domain' then 'דומיין' when 'hosting' then 'אחסון' else 'SSL' end || ' · ' || a.label
              || ' (' || to_char(a.renew_on, 'DD/MM/YYYY') || ')')
    on conflict (site_id, rule_code) where state in ('open', 'snoozed') do nothing;
  end loop;
  select count(*) into v_fail from public.crm_site_checks where site_id = p_site and category = 'fail' and checked_at > now() - interval '7 days';
  if v_fail >= 3 then
    insert into public.crm_maintenance_suggestions (site_id, rule_code, evidence, title)
    values (p_site, 'errors', jsonb_build_object('failuresLast7Days', v_fail), 'שגיאות חוזרות בבדיקות · לבדוק את הפריסה האחרונה')
    on conflict (site_id, rule_code) where state in ('open', 'snoozed') do nothing;
  end if;
  if s.maintenance_plan <> 'none' and s.lifecycle = 'live' then
    v_since := coalesce(s.last_service_at, s.maintenance_started_at, s.created_at);
    if v_since < now() - interval '7 days' then
      insert into public.crm_maintenance_suggestions (site_id, rule_code, evidence, title)
      values (p_site, 'week:' || to_char(v_since, 'YYYYMMDD'), jsonb_build_object('lastUpdate', v_since,
              'checks', jsonb_build_array('קישורים מרכזיים', 'טופס פנייה', 'תצוגה במובייל', 'תוכן מיושן')),
              'שבוע בלי עדכון · הצעת סקירה: קישורים, טופס פנייה, מובייל ותוכן')
      on conflict (site_id, rule_code) where state in ('open', 'snoozed') do nothing;
    end if;
  end if;
end;
$$;

create or replace function public.crm_site_open(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare s public.crm_sites;
begin
  perform public.crm_require_owner();
  select * into s from public.crm_sites where id = p_id;
  if s.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  perform public.crm_site_refresh_suggestions(p_id);
  return public.crm_site_json(s) || jsonb_build_object(
    'assets', coalesce((select jsonb_agg(public.crm_asset_json(a) order by a.kind, a.renew_on nulls last) from public.crm_site_assets a where a.site_id = p_id), '[]'::jsonb),
    'maintenance', coalesce((select jsonb_agg(public.crm_maint_json(m) order by m.performed_at desc)
                             from (select * from public.crm_maintenance_entries where site_id = p_id order by performed_at desc limit 100) m), '[]'::jsonb),
    'suggestions', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'title', g.title, 'state', g.state, 'evidence', g.evidence,
                                                                 'observedAt', g.observed_at, 'snoozedUntil', g.snoozed_until, 'taskId', g.task_id)
                                              order by g.observed_at desc)
                             from public.crm_maintenance_suggestions g where g.site_id = p_id and g.state in ('open', 'snoozed')), '[]'::jsonb),
    'checks', coalesce((select jsonb_agg(jsonb_build_object('at', c.checked_at, 'category', c.category, 'status', c.status_code,
                                                            'ms', c.duration_ms, 'detail', c.detail, 'worker', c.worker) order by c.checked_at desc)
                        from (select * from public.crm_site_checks where site_id = p_id order by checked_at desc limit 30) c), '[]'::jsonb),
    'checkCounts', (select jsonb_build_object('total', count(*), 'fail', count(*) filter (where category = 'fail'))
                      from public.crm_site_checks where site_id = p_id and checked_at > now() - interval '14 days'),
    'incidents', coalesce((select jsonb_agg(jsonb_build_object('openedAt', i.opened_at, 'closedAt', i.closed_at, 'cause', i.cause) order by i.opened_at desc)
                           from (select * from public.crm_site_incidents where site_id = p_id order by opened_at desc limit 10) i), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(public.crm_task_json(t) order by t.due_at nulls last) from public.crm_tasks t
                       where t.site_id = p_id and t.status not in ('done', 'cancelled')), '[]'::jsonb));
end;
$$;

-- p_data: kind, label, provider, renewOn, payer, autoRenew, verified (bool)
create or replace function public.crm_asset_save(p_site uuid, p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare s public.crm_sites;
begin
  perform public.crm_require_owner();
  select * into s from public.crm_sites where id = p_site;
  if s.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_id is null then
    insert into public.crm_site_assets (client_id, site_id, kind, label, provider, renew_on, payer, auto_renew, last_verified_at)
    values (s.client_id, p_site, p_data ->> 'kind', btrim(p_data ->> 'label'), nullif(btrim(p_data ->> 'provider'), ''),
            nullif(p_data ->> 'renewOn', '')::date, coalesce(nullif(p_data ->> 'payer', ''), 'unknown'), (p_data ->> 'autoRenew')::boolean,
            case when coalesce((p_data ->> 'verified')::boolean, false) then now() end);
  else
    update public.crm_site_assets set
      kind = coalesce(nullif(p_data ->> 'kind', ''), kind), label = coalesce(nullif(btrim(p_data ->> 'label'), ''), label),
      provider = case when p_data ? 'provider' then nullif(btrim(p_data ->> 'provider'), '') else provider end,
      renew_on = case when p_data ? 'renewOn' then nullif(p_data ->> 'renewOn', '')::date else renew_on end,
      payer = coalesce(nullif(p_data ->> 'payer', ''), payer),
      auto_renew = case when p_data ? 'autoRenew' then (p_data ->> 'autoRenew')::boolean else auto_renew end,
      last_verified_at = case when coalesce((p_data ->> 'verified')::boolean, false) then now() else last_verified_at end
    where id = p_id and site_id = p_site;
    if not found then raise exception 'not found' using errcode = 'P0002'; end if;
    -- A changed date makes the old renewal suggestion irrelevant.
    update public.crm_maintenance_suggestions set state = 'dismissed', dismiss_reason = 'התאריך עודכן'
     where site_id = p_site and rule_code = 'renew:' || p_id and state in ('open', 'snoozed');
  end if;
  perform public.crm_log('site.asset', 'site', p_site::text, s.client_id);
  return public.crm_site_open(p_site);
end;
$$;

create or replace function public.crm_asset_delete(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_site uuid;
begin
  perform public.crm_require_owner();
  delete from public.crm_site_assets where id = p_id returning site_id into v_site;
  if v_site is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return public.crm_site_open(v_site);
end;
$$;

-- p_data: kind, performedAt, title, internalNotes, clientSummary, countsAsUpdate, publish
create or replace function public.crm_maintenance_add(p_site uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare s public.crm_sites; m public.crm_maintenance_entries;
begin
  perform public.crm_require_owner();
  select * into s from public.crm_sites where id = p_site for update;
  if s.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  insert into public.crm_maintenance_entries (client_id, site_id, kind, performed_at, title, internal_notes, client_summary,
                                              counts_as_update, published_at)
  values (s.client_id, p_site, coalesce(nullif(p_data ->> 'kind', ''), 'update'), coalesce(nullif(p_data ->> 'performedAt', '')::timestamptz, now()),
          btrim(p_data ->> 'title'), nullif(btrim(p_data ->> 'internalNotes'), ''), nullif(btrim(p_data ->> 'clientSummary'), ''),
          coalesce((p_data ->> 'countsAsUpdate')::boolean, true),
          case when coalesce((p_data ->> 'publish')::boolean, false) then now() end)
  returning * into m;
  if m.counts_as_update then
    update public.crm_sites set last_service_at = greatest(coalesce(last_service_at, m.performed_at), m.performed_at) where id = p_site;
    update public.crm_maintenance_suggestions set state = 'dismissed', dismiss_reason = 'נרשמה עבודה'
     where site_id = p_site and rule_code like 'week:%' and state in ('open', 'snoozed');
  end if;
  perform public.crm_activity(s.client_id, 'maintenance', 'תחזוקה: ' || m.title, s.project_id, p_site);
  perform public.crm_log('maintenance.add', 'site', p_site::text, s.client_id, jsonb_build_object('published', m.published_at is not null));
  return public.crm_site_open(p_site);
end;
$$;

create or replace function public.crm_maintenance_publish(p_id uuid, p_publish boolean, p_client_summary text default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare m public.crm_maintenance_entries;
begin
  perform public.crm_require_owner();
  update public.crm_maintenance_entries set
    client_summary = coalesce(nullif(btrim(p_client_summary), ''), client_summary),
    published_at = case when p_publish then coalesce(published_at, now()) end
  where id = p_id returning * into m;
  if m.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  perform public.crm_log(case when p_publish then 'maintenance.publish' else 'maintenance.unpublish' end, 'maintenance', p_id::text, m.client_id);
  return public.crm_site_open(m.site_id);
end;
$$;

-- p_action: task | snooze | dismiss
create or replace function public.crm_suggestion_act(p_id uuid, p_action text, p_reason text default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare g public.crm_maintenance_suggestions; s public.crm_sites; v_task uuid;
begin
  perform public.crm_require_owner();
  select * into g from public.crm_maintenance_suggestions where id = p_id and state in ('open', 'snoozed') for update;
  if g.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into s from public.crm_sites where id = g.site_id;
  if p_action = 'task' then
    insert into public.crm_tasks (client_id, site_id, title, description, status, due_at)
    values (s.client_id, s.id, left(g.title, 160), 'נוצר מהצעת תחזוקה', 'open', now() + interval '2 days') returning id into v_task;
    update public.crm_maintenance_suggestions set state = 'task', task_id = v_task where id = p_id;
  elsif p_action = 'snooze' then
    update public.crm_maintenance_suggestions set state = 'snoozed', snoozed_until = now() + interval '7 days' where id = p_id;
  elsif p_action = 'dismiss' then
    if char_length(btrim(coalesce(p_reason, ''))) < 2 then raise exception 'reason required' using errcode = '22023', hint = 'reason'; end if;
    update public.crm_maintenance_suggestions set state = 'dismissed', dismiss_reason = btrim(p_reason) where id = p_id;
  else
    raise exception 'invalid' using errcode = '22023';
  end if;
  return public.crm_site_open(g.site_id);
end;
$$;

-- ───────────────────────── Monitoring ─────────────────────────

-- Records one probe result and recomputes health:
-- first failure → suspect; two clear failures in separate 15-minute slots → down (one incident);
-- two consecutive successes close the incident; "limited" (403/429/captcha/odd redirect) → limited, manual review.
create or replace function public.crm_monitor_apply(p_site uuid, p_category text, p_status integer, p_ms integer, p_detail text, p_worker text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  s public.crm_sites; c public.crm_site_checks; prev public.crm_site_checks; v_slot timestamptz;
  v_health text; v_incident public.crm_site_incidents;
begin
  select * into s from public.crm_sites where id = p_site for update;
  if s.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_category not in ('ok', 'fail', 'limited') then raise exception 'invalid' using errcode = '22023'; end if;
  v_slot := date_bin(interval '15 minutes', now(), timestamptz '2000-01-01');
  insert into public.crm_site_checks (site_id, slot_at, category, status_code, duration_ms, detail, worker)
  values (p_site, v_slot, p_category, p_status, p_ms, left(p_detail, 120), p_worker)
  on conflict (site_id, slot_at) do update set checked_at = now(), category = excluded.category, status_code = excluded.status_code,
    duration_ms = excluded.duration_ms, detail = excluded.detail, worker = excluded.worker
  returning * into c;
  select * into prev from public.crm_site_checks where site_id = p_site and slot_at < v_slot order by slot_at desc limit 1;
  select * into v_incident from public.crm_site_incidents where site_id = p_site and closed_at is null;

  if p_category = 'ok' then
    if v_incident.id is not null then
      if prev.category = 'ok' then
        update public.crm_site_incidents set closed_at = now(), last_check_id = c.id where id = v_incident.id;
        perform public.crm_activity(s.client_id, 'site', 'האתר חזר לפעול: ' || s.public_url, s.project_id, s.id);
        v_health := 'up';
      else
        v_health := 'down';
      end if;
    else
      v_health := 'up';
    end if;
  elsif p_category = 'limited' then
    v_health := case when v_incident.id is not null then 'down' else 'limited' end;
  else
    if v_incident.id is not null then
      update public.crm_site_incidents set last_check_id = c.id where id = v_incident.id;
      v_health := 'down';
    elsif prev.category = 'fail' then
      insert into public.crm_site_incidents (site_id, first_check_id, last_check_id, cause)
      values (p_site, prev.id, c.id, coalesce(p_detail, 'כשל'));
      perform public.crm_activity(s.client_id, 'site', 'האתר לא זמין: ' || s.public_url || ' · ' || coalesce(p_detail, ''), s.project_id, s.id);
      v_health := 'down';
    else
      v_health := 'suspect';
    end if;
  end if;
  update public.crm_sites set health = v_health, last_probe_at = now() where id = p_site;
  return jsonb_build_object('health', v_health, 'slot', v_slot);
end;
$$;

-- Owner-triggered check ("בדוק עכשיו"): the app server performs the HTTP request and records it here.
create or replace function public.crm_monitor_record(p_site uuid, p_category text, p_status integer, p_ms integer, p_detail text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  perform public.crm_monitor_apply(p_site, p_category, p_status, p_ms, p_detail, 'manual');
  return public.crm_site_open(p_site);
end;
$$;

create or replace function public.crm_monitor_targets()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'url', s.public_url, 'path', s.monitor_path))
                   from public.crm_sites s where s.monitor_enabled and s.lifecycle = 'live'), '[]'::jsonb);
end;
$$;

-- Scheduler token (sha256 stored). The owner sees the plain token once.
create or replace function public.crm_monitor_token_set(p_token_sha256 text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  if p_token_sha256 !~ '^[0-9a-f]{64}$' then raise exception 'invalid' using errcode = '22023'; end if;
  insert into public.crm_settings (key, value) values ('monitor_token', jsonb_build_object('sha256', p_token_sha256, 'at', now()))
  on conflict (key) do update set value = excluded.value, updated_at = now();
  perform public.crm_log('monitor.token', 'settings', 'monitor_token');
  return jsonb_build_object('set', true);
end;
$$;

create or replace function public.crm_monitor_token_ok(p_token text)
returns boolean language sql stable security definer set search_path = public
as $$
  select coalesce(p_token, '') <> '' and exists (select 1 from public.crm_settings
    where key = 'monitor_token' and value ->> 'sha256' = encode(sha256(convert_to(p_token, 'UTF8')), 'hex'))
$$;

create or replace function public.crm_monitor_targets_with_token(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.crm_monitor_token_ok(p_token) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'url', s.public_url, 'path', s.monitor_path))
                   from (select * from public.crm_sites where monitor_enabled and lifecycle = 'live'
                          and (maintenance_until is null or maintenance_until < now()) order by last_probe_at nulls first limit 20) s), '[]'::jsonb);
end;
$$;

create or replace function public.crm_monitor_record_with_token(p_token text, p_site uuid, p_category text, p_status integer, p_ms integer, p_detail text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  if not public.crm_monitor_token_ok(p_token) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.crm_sites where id = p_site and monitor_enabled and lifecycle = 'live') then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  return public.crm_monitor_apply(p_site, p_category, p_status, p_ms, p_detail, 'cron');
end;
$$;
