-- פרויקטים עם תבניות עבודה, מרכז תחזוקה עם בדיקות שרצות לבד, תוכנית תוכן ודוח מנכ"ל אוטומטי.

-- ───────────────────────── Projects ─────────────────────────
alter table public.crm_project_templates drop constraint crm_project_templates_kind_check;
alter table public.crm_project_templates add constraint crm_project_templates_kind_check check (kind in ('brand', 'shop', 'crm', 'landing', 'automation', 'maintenance', 'other'));
alter table public.crm_projects drop constraint crm_projects_kind_check;
alter table public.crm_projects add constraint crm_projects_kind_check check (kind in ('brand', 'shop', 'crm', 'landing', 'automation', 'maintenance', 'other'));
insert into public.crm_project_templates (kind, title, version, stages) values ('automation', 'אוטומציה', 1, '[
  {"key":"spec","label":"אפיון התהליך"},{"key":"design","label":"תכנון החיבורים"},{"key":"design_approval","label":"אישור התהליך","needsApproval":true},
  {"key":"dev","label":"בנייה"},{"key":"qa","label":"בדיקות"},{"key":"launch","label":"הפעלה"},{"key":"care","label":"ליווי","required":false}]'::jsonb);

alter table public.crm_projects
  add column starts_on date,
  add column demo_url text check (demo_url ~ '^https://' and char_length(demo_url) <= 600),
  add column live_url text check (live_url ~ '^https://' and char_length(live_url) <= 600),
  add column handover jsonb not null default '[]'::jsonb check (jsonb_typeof(handover) = 'array' and pg_column_size(handover) < 20000);
update public.crm_projects set starts_on = public.crm_il(created_at);

-- What a new project of each kind starts with. tasks: [{title, day, items[]}], day = days from the start.
create table public.crm_work_templates (
  kind     text primary key check (kind in ('brand', 'shop', 'crm', 'landing', 'automation', 'maintenance', 'other')),
  auto     boolean not null default true,
  tasks    jsonb not null check (jsonb_typeof(tasks) = 'array' and pg_column_size(tasks) < 30000),
  handover jsonb not null check (jsonb_typeof(handover) = 'array'),
  updated_at timestamptz not null default now()
);
alter table public.crm_work_templates enable row level security;
revoke all on public.crm_work_templates from public, anon, authenticated;
insert into public.crm_work_templates (kind, tasks, handover) values
('brand', '[{"title":"שיחת אפיון וסיכום מטרות","day":1,"items":["מטרת האתר","קהל היעד","אתרים שאהבו"]},{"title":"לקבל לוגו, טקסטים ותמונות","day":3,"items":["לוגו","טקסטים","תמונות"]},{"title":"עיצוב דף הבית","day":7,"items":[]},{"title":"אישור עיצוב מהלקוח","day":9,"items":[]},{"title":"פיתוח העמודים","day":16,"items":["דף הבית","אודות","שירותים","יצירת קשר"]},{"title":"הזנת תוכן סופי","day":18,"items":[]},{"title":"חיבור דומיין ועלייה לאוויר","day":21,"items":["דומיין","SSL"]}]',
 '["נבדק בטלפון ובמחשב","כל הקישורים והטפסים עובדים","הצהרת נגישות ומדיניות פרטיות","כותרות ותיאורים לגוגל","מהירות טעינה נבדקה","גיבוי ראשון נשמר","הלקוח קיבל גישות והדרכה"]'),
('shop', '[{"title":"אפיון החנות","day":1,"items":["קטגוריות","משלוחים","סליקה"]},{"title":"לקבל קובץ מוצרים ותמונות","day":4,"items":["שמות ומחירים","תמונות","מלאי"]},{"title":"עיצוב דף הבית ועמוד מוצר","day":9,"items":[]},{"title":"אישור עיצוב מהלקוח","day":11,"items":[]},{"title":"הקמת החנות והמוצרים","day":20,"items":["מוצרים","קופונים","משלוחים"]},{"title":"חיבור סליקה","day":23,"items":["חשבון סליקה פעיל","הזמנת ניסיון"]},{"title":"עלייה לאוויר","day":28,"items":["דומיין","SSL"]}]',
 '["הזמנת ניסיון מלאה עברה","מיילים ללקוח ולבעל החנות מגיעים","תקנון, ביטולים ופרטיות","משלוחים ומסים נכונים","נבדק בטלפון ובמחשב","גיבוי ראשון נשמר","הדרכה על ניהול הזמנות"]'),
('landing', '[{"title":"בריף קצר: הצעה, קהל ופעולה","day":1,"items":[]},{"title":"כתיבת הטקסטים","day":2,"items":[]},{"title":"עיצוב","day":4,"items":[]},{"title":"אישור מהלקוח","day":5,"items":[]},{"title":"פיתוח וחיבור הטופס","day":7,"items":["הלידים מגיעים","מדידה מחוברת"]},{"title":"עלייה לאוויר","day":8,"items":[]}]',
 '["ליד ניסיון הגיע ליעד","נבדק בטלפון ובמחשב","מדיניות פרטיות ליד הטופס","מהירות טעינה נבדקה","עמוד תודה עובד"]'),
('crm', '[{"title":"מיפוי התהליכים בעסק","day":2,"items":["מי משתמש","מה עושים היום","מה חסר"]},{"title":"אפיון מסכים והרשאות","day":5,"items":[]},{"title":"עיצוב הממשק","day":10,"items":[]},{"title":"אישור עיצוב מהלקוח","day":12,"items":[]},{"title":"בניית המסד והמסכים","day":24,"items":["מסד","מסכים","הרשאות"]},{"title":"העברת נתונים קיימים","day":27,"items":[]},{"title":"בדיקות והדרכת צוות","day":30,"items":[]}]',
 '["הרשאות נבדקו עם משתמש רגיל","גיבוי אוטומטי פעיל","הנתונים הישנים הועברו ונספרו","נבדק בטלפון ובמחשב","מדריך קצר נמסר","הצוות עבר הדרכה"]'),
('automation', '[{"title":"אפיון התהליך מההתחלה לסוף","day":1,"items":["מה מפעיל","מה קורה","מי מקבל"]},{"title":"גישות למערכות","day":3,"items":[]},{"title":"אישור התהליך מהלקוח","day":4,"items":[]},{"title":"בניית האוטומציה","day":8,"items":[]},{"title":"הרצת ניסיון עם מקרי קצה","day":10,"items":["נתון חסר","כפילות","שירות לא זמין"]},{"title":"הפעלה ומעקב שבוע ראשון","day":12,"items":[]}]',
 '["הרצת ניסיון מלאה עברה","יש התראה כשמשהו נכשל","המפתחות שמורים בצד השרת","הלקוח יודע איך לעצור","תיעוד קצר נמסר"]'),
('maintenance', '[]', '[]'), ('other', '[]', '["נבדק בטלפון ובמחשב","הלקוח קיבל גישות","גיבוי נשמר"]');

create or replace function public.crm_project_apply(p_id uuid)
returns integer language plpgsql volatile security definer set search_path = public as $$
declare p public.crm_projects; w public.crm_work_templates; t jsonb; v_task uuid; n integer := 0;
begin
  select * into p from public.crm_projects where id = p_id;
  select * into w from public.crm_work_templates where kind = p.kind;
  if w.kind is null then return 0; end if;
  for t in select * from jsonb_array_elements(w.tasks) loop
    if exists (select 1 from public.crm_tasks where project_id = p.id and title = t ->> 'title') then continue; end if;
    insert into public.crm_tasks (client_id, project_id, title, due_at)
    values (p.client_id, p.id, t ->> 'title', ((coalesce(p.starts_on, public.crm_today()) + coalesce((t ->> 'day')::integer, 0)) + time '10:00') at time zone 'Asia/Jerusalem') returning id into v_task;
    insert into public.crm_checklist_items (task_id, position, label, required) select v_task, o, x, false from jsonb_array_elements_text(coalesce(t -> 'items', '[]'::jsonb)) with ordinality i(x, o);
    n := n + 1;
  end loop;
  if p.handover = '[]'::jsonb then
    update public.crm_projects set handover = (select coalesce(jsonb_agg(jsonb_build_object('label', x, 'doneAt', null)), '[]'::jsonb) from jsonb_array_elements_text(w.handover) x) where id = p.id;
  end if;
  return n;
end $$;
create or replace function public.crm_on_project_new()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.starts_on is null then update public.crm_projects set starts_on = public.crm_today() where id = new.id; end if;
  if new.status = 'active' and exists (select 1 from public.crm_work_templates where kind = new.kind and auto) then perform public.crm_project_apply(new.id); end if;
  return new;
end $$;
create trigger crm_projects_new after insert on public.crm_projects for each row execute function public.crm_on_project_new();

create or replace function public.crm_project_done_day()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'done' and old.status is distinct from 'done' then new.done_on := public.crm_today();
  elsif new.status <> 'done' then new.done_on := null; end if;
  return new;
end $$;
create trigger crm_projects_done_day before update of status on public.crm_projects for each row execute function public.crm_project_done_day();

create or replace function public.crm_project_json(p public.crm_projects)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'id', p.id, 'clientId', p.client_id, 'clientName', (select name from public.crm_clients where id = p.client_id),
    'kind', p.kind, 'title', p.title, 'scope', p.scope_text, 'status', p.status, 'priceAgorot', p.fixed_price_agorot,
    'dueOn', p.due_on, 'publishedAt', p.published_at, 'lastProgressAt', p.last_progress_at, 'waitReason', p.wait_reason,
    'revision', p.revision, 'createdAt', p.created_at, 'archivedAt', p.archived_at,
    'currentStage', (select public.crm_stage_json(s) from public.crm_project_stages s
                      where s.project_id = p.id and s.status in ('in_progress', 'waiting_client')),
    'stageCount', (select count(*) from public.crm_project_stages where project_id = p.id),
    'stagesDone', (select count(*) from public.crm_project_stages where project_id = p.id and status in ('done', 'skipped')),
    'flags', public.crm_project_flags(p),
    'startsOn', p.starts_on, 'plannedMinutes', p.planned_minutes, 'demoUrl', p.demo_url, 'liveUrl', coalesce(p.live_url, (select s.public_url from public.crm_sites s where s.project_id = p.id order by s.created_at limit 1)),
    'handover', p.handover, 'doneOn', p.done_on,
    'tasksTotal', (select count(*) from public.crm_tasks t where t.project_id = p.id and t.status <> 'cancelled'),
    'tasksDone', (select count(*) from public.crm_tasks t where t.project_id = p.id and t.status = 'done'))
$$;

-- p_data: startsOn, plannedMinutes, demoUrl, liveUrl, handover[{label, doneAt}]
create or replace function public.crm_project_extra(p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p public.crm_projects;
begin
  perform public.crm_require_owner();
  if p_data ? 'handover' and (jsonb_typeof(p_data -> 'handover') <> 'array' or jsonb_array_length(p_data -> 'handover') > 40
      or exists (select 1 from jsonb_array_elements(p_data -> 'handover') x where char_length(btrim(coalesce(x ->> 'label', ''))) not between 1 and 200)) then raise exception 'handover' using errcode = '22023'; end if;
  update public.crm_projects set updated_at = now(),
    starts_on = case when p_data ? 'startsOn' then nullif(p_data ->> 'startsOn', '')::date else starts_on end,
    planned_minutes = case when p_data ? 'plannedMinutes' then nullif(p_data ->> 'plannedMinutes', '')::integer else planned_minutes end,
    demo_url = case when p_data ? 'demoUrl' then nullif(btrim(p_data ->> 'demoUrl'), '') else demo_url end,
    live_url = case when p_data ? 'liveUrl' then nullif(btrim(p_data ->> 'liveUrl'), '') else live_url end,
    handover = case when p_data ? 'handover' then (select coalesce(jsonb_agg(jsonb_build_object('label', btrim(x ->> 'label'), 'doneAt', x -> 'doneAt')), '[]'::jsonb) from jsonb_array_elements(p_data -> 'handover') x) else handover end
   where id = p_id returning * into p;
  if p.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return public.crm_project_json(p);
end $$;
create or replace function public.crm_project_template_run(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin perform public.crm_require_owner(); return jsonb_build_object('added', public.crm_project_apply(p_id)); end $$;
create or replace function public.crm_work_templates_list()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin perform public.crm_require_owner(); return (select jsonb_agg(jsonb_build_object('kind', kind, 'auto', auto, 'tasks', tasks, 'handover', handover)) from public.crm_work_templates); end $$;
create or replace function public.crm_work_template_save(p_kind text, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  if jsonb_array_length(p_data -> 'tasks') > 40 or jsonb_array_length(p_data -> 'handover') > 40
     or exists (select 1 from jsonb_array_elements(p_data -> 'tasks') t where char_length(btrim(coalesce(t ->> 'title', ''))) not between 1 and 160 or (t ->> 'day')::integer not between 0 and 365) then raise exception 'template' using errcode = '22023'; end if;
  update public.crm_work_templates set auto = (p_data ->> 'auto')::boolean, tasks = p_data -> 'tasks', handover = p_data -> 'handover', updated_at = now() where kind = p_kind;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- ───────────────────────── Sites ─────────────────────────
alter table public.crm_sites add column ssl_expires_on date, add column backup_on date, add column backup_note text check (char_length(backup_note) <= 200);
create table public.crm_site_ideas (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  site_id    uuid not null references public.crm_sites (id) on delete cascade,
  kind       text not null check (kind in ('upgrade', 'design', 'content', 'ux')),
  body       text not null check (char_length(btrim(body)) between 1 and 600),
  done_at    timestamptz
);
create index crm_site_ideas_site on public.crm_site_ideas (site_id) where done_at is null;
-- One-time tickets for work the clock asks the app to do.
create table public.crm_jobs (
  token      text primary key default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  claimed_at timestamptz
);
alter table public.crm_site_ideas enable row level security;
alter table public.crm_jobs enable row level security;
revoke all on public.crm_site_ideas, public.crm_jobs from public, anon, authenticated;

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
                      where i.site_id = s.id and i.closed_at is null),
    'sslExpiresOn', s.ssl_expires_on, 'backupOn', s.backup_on, 'backupNote', s.backup_note,
    'hosting', (select coalesce(a.provider, a.label) from public.crm_site_assets a where a.site_id = s.id and a.kind = 'hosting' order by a.created_at desc limit 1),
    'domain', (select jsonb_build_object('label', a.label, 'provider', a.provider, 'renewOn', a.renew_on) from public.crm_site_assets a where a.site_id = s.id and a.kind = 'domain' order by a.renew_on nulls last limit 1),
    'avgMs', (select round(avg(k.duration_ms))::integer from public.crm_site_checks k where k.site_id = s.id and k.category = 'ok' and k.checked_at > now() - interval '30 days'),
    'uptime', (select round(100.0 * count(*) filter (where k.category <> 'fail') / nullif(count(*), 0), 2) from public.crm_site_checks k where k.site_id = s.id and k.checked_at > now() - interval '30 days'),
    'checks', (select count(*) from public.crm_site_checks k where k.site_id = s.id and k.checked_at > now() - interval '30 days'),
    'ideas', (select count(*) from public.crm_site_ideas x where x.site_id = s.id and x.done_at is null),
    'openTasks', (select count(*) from public.crm_tasks t where t.site_id = s.id and t.status not in ('done', 'cancelled')),
    'care', (select jsonb_build_object('monthlyAgorot', r.monthly_agorot, 'state', (select case when public.crm_charge_paid(h.id) >= h.amount_agorot then 'paid' when h.due_on < public.crm_today() then 'late' else 'open' end
                from public.crm_charges h where h.retainer_id = r.id and h.cancelled_at is null order by h.due_on desc limit 1))
              from public.crm_retainer_plans r where r.state = 'active' and (r.site_id = s.id or (r.site_id is null and r.client_id = s.client_id)) order by r.site_id nulls last limit 1))
$$;

create or replace function public.crm_site_ideas_list(p_site uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin perform public.crm_require_owner();
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'body', body, 'doneAt', done_at) order by done_at nulls first, created_at desc) from public.crm_site_ideas where site_id = p_site), '[]'::jsonb); end $$;
-- p_data: kind, body | done | remove
create or replace function public.crm_site_idea(p_site uuid, p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  if p_id is null then insert into public.crm_site_ideas (site_id, kind, body) values (p_site, p_data ->> 'kind', btrim(p_data ->> 'body'));
  elsif coalesce((p_data ->> 'remove')::boolean, false) then delete from public.crm_site_ideas where id = p_id and site_id = p_site;
  else update public.crm_site_ideas set done_at = case when (p_data ->> 'done')::boolean then now() end where id = p_id and site_id = p_site; end if;
  return public.crm_site_ideas_list(p_site);
end $$;
create or replace function public.crm_site_backup(p_site uuid, p_day date, p_note text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  if p_day > public.crm_today() then raise exception 'day' using errcode = '22023', hint = 'future'; end if;
  update public.crm_sites set backup_on = p_day, backup_note = nullif(btrim(p_note), ''), updated_at = now() where id = p_site;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- Every 15 minutes: a ticket goes to the app, the app checks the sites and writes back with the same ticket.
create or replace function public.crm_monitor_tick()
returns void language plpgsql volatile security definer set search_path = public as $$
declare v text;
begin
  delete from public.crm_jobs where created_at < now() - interval '1 day';
  delete from public.crm_site_checks c where c.checked_at < now() - interval '90 days' and not exists (select 1 from public.crm_site_incidents i where c.id in (i.first_check_id, i.last_check_id));
  if not exists (select 1 from public.crm_sites where monitor_enabled and lifecycle = 'live') or to_regnamespace('net') is null then return; end if;
  insert into public.crm_jobs default values returning token into v;
  execute 'select net.http_post(url := $1, body := $2, timeout_milliseconds := 60000)' using 'https://rimov-app.vercel.app/app/api/crm/monitor/run', jsonb_build_object('token', v);
end $$;
create or replace function public.crm_monitor_claim(p_token text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  update public.crm_jobs set claimed_at = now() where token = p_token and claimed_at is null and created_at > now() - interval '10 minutes';
  if not found then return null; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'url', s.public_url, 'path', s.monitor_path)) from (select * from public.crm_sites where monitor_enabled and lifecycle = 'live' order by last_probe_at nulls first limit 60) s), '[]'::jsonb);
end $$;
create or replace function public.crm_monitor_report(p_token text, p_site uuid, p_category text, p_status integer, p_ms integer, p_detail text, p_ssl date default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  if not exists (select 1 from public.crm_jobs where token = p_token and claimed_at > now() - interval '5 minutes') then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.crm_sites where id = p_site and monitor_enabled and lifecycle = 'live') then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_ssl is not null then update public.crm_sites set ssl_expires_on = p_ssl where id = p_site; end if;
  return public.crm_monitor_apply(p_site, p_category, p_status, p_ms, p_detail, 'cron');
end $$;

-- ───────────────────────── Marketing ─────────────────────────
create or replace function public.crm_content_list()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return jsonb_build_object('today', public.crm_today(),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'kind', c.kind, 'state', c.state, 'publishAt', c.publish_at, 'caption', c.caption, 'assetUrl', c.asset_url, 'link', c.link, 'campaignId', c.campaign_id,
        'reach', c.reach, 'likes', c.likes, 'saves', c.saves, 'replies', c.replies, 'publishedAt', c.published_at) order by c.publish_at nulls last, c.created_at desc) from public.crm_content c where c.archived_at is null), '[]'::jsonb),
    'campaigns', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'goal', c.goal, 'startsOn', c.starts_on, 'endsOn', c.ends_on, 'budgetAgorot', c.budget_agorot,
        'posts', (select count(*) from public.crm_content x where x.campaign_id = c.id and x.archived_at is null), 'reach', (select sum(reach) from public.crm_content x where x.campaign_id = c.id and x.archived_at is null),
        'visits', (select count(*) from public.analytics_sessions z where z.utm_campaign = c.name and not public.analytics_excluded(z.visitor_id)),
        'leads', (select count(*) from public.analytics_sessions z where z.utm_campaign = c.name and z.lead_id is not null)) order by c.starts_on desc nulls last) from public.crm_campaigns c where c.archived_at is null), '[]'::jsonb));
end $$;
create or replace function public.crm_content_save(p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid := p_id;
begin
  perform public.crm_require_owner();
  if v_id is null then insert into public.crm_content (title) values (btrim(p_data ->> 'title')) returning id into v_id; end if;
  update public.crm_content set updated_at = now(), title = coalesce(nullif(btrim(p_data ->> 'title'), ''), title), kind = coalesce(nullif(p_data ->> 'kind', ''), kind), state = coalesce(nullif(p_data ->> 'state', ''), state),
    publish_at = case when p_data ? 'publishAt' then nullif(p_data ->> 'publishAt', '')::timestamptz else publish_at end,
    caption = case when p_data ? 'caption' then nullif(btrim(p_data ->> 'caption'), '') else caption end,
    asset_url = case when p_data ? 'assetUrl' then nullif(btrim(p_data ->> 'assetUrl'), '') else asset_url end,
    link = case when p_data ? 'link' then nullif(btrim(p_data ->> 'link'), '') else link end,
    campaign_id = case when p_data ? 'campaignId' then nullif(p_data ->> 'campaignId', '')::uuid else campaign_id end,
    reach = case when p_data ? 'reach' then nullif(p_data ->> 'reach', '')::integer else reach end, likes = case when p_data ? 'likes' then nullif(p_data ->> 'likes', '')::integer else likes end,
    saves = case when p_data ? 'saves' then nullif(p_data ->> 'saves', '')::integer else saves end, replies = case when p_data ? 'replies' then nullif(p_data ->> 'replies', '')::integer else replies end,
    published_at = case when p_data ->> 'state' = 'published' then coalesce(published_at, least(coalesce(publish_at, now()), now())) when p_data ? 'state' then null else published_at end,
    archived_at = case when p_data ? 'archived' then case when (p_data ->> 'archived')::boolean then now() end else archived_at end where id = v_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('id', v_id);
end $$;
create or replace function public.crm_campaign_save(p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid := p_id;
begin
  perform public.crm_require_owner();
  if v_id is null then insert into public.crm_campaigns (name) values (btrim(p_data ->> 'name')) returning id into v_id; end if;
  update public.crm_campaigns set name = coalesce(nullif(btrim(p_data ->> 'name'), ''), name), goal = case when p_data ? 'goal' then nullif(btrim(p_data ->> 'goal'), '') else goal end,
    starts_on = case when p_data ? 'startsOn' then nullif(p_data ->> 'startsOn', '')::date else starts_on end, ends_on = case when p_data ? 'endsOn' then nullif(p_data ->> 'endsOn', '')::date else ends_on end,
    budget_agorot = case when p_data ? 'budgetAgorot' then nullif(p_data ->> 'budgetAgorot', '')::bigint else budget_agorot end,
    archived_at = case when (p_data ->> 'archived')::boolean then now() else archived_at end where id = v_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('id', v_id);
end $$;

create or replace function public.crm_growth(p_from date, p_to date)
returns jsonb language sql stable security definer set search_path = public as $$
  with s as (select * from public.analytics_sessions z where public.crm_il(z.started_at) between p_from and p_to and not public.analytics_excluded(z.visitor_id)),
       l as (select l.id, l.status, exists (select 1 from public.crm_lead_links k where k.lead_source_id = l.id) won,
               case when exists (select 1 from public.crm_prospects p where p.lead_id = l.id) then 'פנייה בוואטסאפ'
                    when l.source <> 'manual' then 'האתר: ' || coalesce((select case z.channel when 'google' then 'גוגל' when 'instagram' then 'אינסטגרם' when 'facebook' then 'פייסבוק' when 'tiktok' then 'טיקטוק' when 'paid' then 'ממומן' when 'direct' then 'כניסה ישירה' else z.channel end
                                                                          from public.analytics_sessions z where z.lead_id = l.id order by z.started_at desc limit 1), 'לא ידוע')
                    else coalesce(nullif(btrim(l.source_detail), ''), 'נרשם ביד') end src
               from public.site_leads l where public.crm_il(l.created_at) between p_from and p_to)
  select jsonb_build_object('from', p_from, 'to', p_to, 'visits', (select count(*) from s), 'visitors', (select count(distinct visitor_id) from s),
    'channels', coalesce((select jsonb_agg(jsonb_build_object('name', channel, 'n', n) order by n desc) from (select channel, count(*) n from s group by 1) x), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'n', n) order by d) from (select public.crm_il(started_at) d, count(*) n from s group by 1) x), '[]'::jsonb),
    'leads', (select count(*) from l), 'siteLeads', (select count(*) from l where src like 'האתר%'), 'won', (select count(*) from l where won),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('name', src, 'n', n, 'won', w) order by n desc) from (select src, count(*) n, count(*) filter (where won) w from l group by 1) x), '[]'::jsonb),
    'published', (select count(*) from public.crm_content where state = 'published' and archived_at is null and public.crm_il(published_at) between p_from and p_to),
    'reach', (select coalesce(sum(reach), 0) from public.crm_content where state = 'published' and archived_at is null and public.crm_il(published_at) between p_from and p_to))
$$;
create or replace function public.crm_growth_get(p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  if p_to < p_from or p_to - p_from > 800 then raise exception 'range' using errcode = '22023'; end if;
  return public.crm_growth(p_from, p_to) || jsonb_build_object('today', public.crm_today(),
    'metrics', coalesce((select jsonb_agg(jsonb_build_object('metric', metric, 'day', day, 'value', value) order by day) from public.crm_metrics where day between p_from - 400 and p_to), '[]'::jsonb));
end $$;

-- ───────────────────────── CEO report ─────────────────────────
create table public.crm_reports (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  period     text not null check (period in ('week', 'month')),
  starts_on  date not null,
  ends_on    date not null,
  data       jsonb not null,
  unique (period, starts_on)
);
alter table public.crm_reports enable row level security;
revoke all on public.crm_reports from public, anon, authenticated;

create or replace function public.crm_report_data(p_from date, p_to date)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('income', public.crm_metric('income', p_from, p_to), 'expenses', public.crm_metric('expenses', p_from, p_to),
    'dealsClosed', public.crm_metric('deals', p_from, p_to), 'newLeads', public.crm_metric('new_leads', p_from, p_to),
    'lostLeads', (select count(distinct e.lead_id) from public.site_lead_events e join public.site_leads l on l.id = e.lead_id where l.status = 'irrelevant' and e.kind = 'status' and public.crm_il(e.at) between p_from and p_to),
    'openQuotes', (select count(*) from public.crm_quotes q join public.site_leads l on l.id = q.lead_id where q.sent_at is not null and l.status in ('proposal', 'thinking', 'waiting', 'quoting')),
    'pipelineAgorot', (select coalesce(sum(deal_agorot), 0) from public.site_leads where status not in ('won', 'irrelevant')),
    'projectsDone', coalesce((select jsonb_agg(title) from public.crm_projects where status = 'done' and done_on between p_from and p_to), '[]'::jsonb),
    'upcoming', coalesce((select jsonb_agg(jsonb_build_object('title', title, 'day', due_on) order by due_on) from public.crm_projects where status in ('active', 'waiting_client') and due_on between p_to + 1 and p_to + 14), '[]'::jsonb),
    'tasksNext', (select count(*) from public.crm_tasks where status not in ('done', 'cancelled') and public.crm_il(due_at) between p_to + 1 and p_to + 7),
    'lateTasks', coalesce((select jsonb_agg(title) from (select title from public.crm_tasks where status not in ('done', 'cancelled') and public.crm_il(due_at) <= p_to order by due_at limit 20) x), '[]'::jsonb),
    'unpaid', coalesce((select jsonb_agg(jsonb_build_object('title', h.title, 'client', c.name, 'agorot', h.amount_agorot - public.crm_charge_paid(h.id), 'day', h.due_on) order by h.due_on)
                from public.crm_charges h join public.crm_clients c on c.id = h.client_id where h.cancelled_at is null and h.due_on <= p_to and h.amount_agorot > public.crm_charge_paid(h.id)), '[]'::jsonb),
    'careClients', public.crm_metric('care_clients', p_from, p_to), 'mrr', public.crm_metric('mrr', p_from, p_to), 'hours', public.crm_metric('hours', p_from, p_to),
    'reviews', public.crm_metric('reviews', p_from, p_to), 'reviewsAsked', (select count(*) from public.crm_review_requests where public.crm_il(sent_at) between p_from and p_to),
    'sitesDown', (select count(*) from public.crm_site_incidents where public.crm_il(opened_at) between p_from and p_to),
    'marketing', public.crm_growth(p_from, p_to) - 'days',
    'instagram', (select value from public.crm_metrics where metric = 'instagram_followers' and day <= p_to order by day desc limit 1),
    'goals', coalesce((select jsonb_agg(jsonb_build_object('title', g.title, 'unit', g.unit, 'target', g.target, 'value', public.crm_goal_value(g, p_to), 'startsOn', g.starts_on, 'endsOn', g.ends_on) order by g.period = 'year' desc, g.ends_on)
                from public.crm_goals g where g.archived_at is null and g.starts_on <= p_to and g.ends_on >= p_from), '[]'::jsonb))
$$;
create or replace function public.crm_report_build(p_period text, p_from date)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare v_from date := case p_period when 'month' then date_trunc('month', p_from)::date else p_from - extract(dow from p_from)::integer end; v_to date; v_prev date; v_id uuid;
begin
  v_to := case p_period when 'month' then (v_from + interval '1 month - 1 day')::date else v_from + 6 end;
  v_prev := case p_period when 'month' then (v_from - interval '1 month')::date else v_from - 7 end;
  insert into public.crm_reports (period, starts_on, ends_on, data)
  values (p_period, v_from, v_to, public.crm_report_data(v_from, v_to) || jsonb_build_object('before', public.crm_report_data(v_prev, v_from - 1) - 'goals' - 'unpaid' - 'lateTasks' - 'upcoming' - 'projectsDone' - 'marketing'))
  on conflict (period, starts_on) do update set data = excluded.data, created_at = now() returning id into v_id;
  return v_id;
end $$;
-- Sunday morning and the first of the month; a day that was missed is made up for on the next run.
create or replace function public.crm_reports_tick()
returns void language plpgsql volatile security definer set search_path = public as $$
declare t date := public.crm_today(); w date := t - extract(dow from t)::integer - 7; m date := (date_trunc('month', t) - interval '1 month')::date; v uuid;
begin
  if extract(hour from now() at time zone 'Asia/Jerusalem') < 8 then return; end if;
  if not exists (select 1 from public.crm_reports where period = 'week' and starts_on = w) then
    v := public.crm_report_build('week', w);
    perform public.crm_notify('report:' || v, 'report', 'הדוח השבועי מוכן', 'הכנסות, לידים, משימות ומה לעשות השבוע', '/crm/reports/' || v, 'report', v);
  end if;
  if not exists (select 1 from public.crm_reports where period = 'month' and starts_on = m) then
    v := public.crm_report_build('month', m);
    perform public.crm_notify('report:' || v, 'report', 'הדוח החודשי מוכן', 'סיכום החודש מול היעדים', '/crm/reports/' || v, 'report', v);
  end if;
end $$;
create or replace function public.crm_reports_list()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin perform public.crm_require_owner();
  return jsonb_build_object('today', public.crm_today(), 'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'period', period, 'startsOn', starts_on, 'endsOn', ends_on, 'createdAt', created_at,
    'income', data -> 'income', 'expenses', data -> 'expenses', 'newLeads', data -> 'newLeads', 'dealsClosed', data -> 'dealsClosed') order by starts_on desc, period) from public.crm_reports), '[]'::jsonb)); end $$;
create or replace function public.crm_report_get(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v jsonb;
begin perform public.crm_require_owner();
  select jsonb_build_object('id', id, 'period', period, 'startsOn', starts_on, 'endsOn', ends_on, 'createdAt', created_at, 'data', data) into v from public.crm_reports where id = p_id;
  if v is null then raise exception 'not found' using errcode = 'P0002'; end if; return v; end $$;
-- The owner can also ask for the running week or month, or refresh one.
create or replace function public.crm_report_make(p_period text, p_from date)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin perform public.crm_require_owner();
  if p_from > public.crm_today() or p_from < public.crm_today() - 1200 then raise exception 'range' using errcode = '22023'; end if;
  return jsonb_build_object('id', public.crm_report_build(p_period, p_from)); end $$;

revoke all on function public.crm_project_json(public.crm_projects), public.crm_site_json(public.crm_sites), public.crm_project_apply(uuid), public.crm_on_project_new(), public.crm_project_done_day(), public.crm_monitor_tick(), public.crm_growth(date, date),
  public.crm_report_data(date, date), public.crm_report_build(text, date), public.crm_reports_tick() from public, anon, authenticated;
revoke all on function public.crm_project_extra(uuid, jsonb), public.crm_project_template_run(uuid), public.crm_work_templates_list(), public.crm_work_template_save(text, jsonb), public.crm_site_ideas_list(uuid), public.crm_site_idea(uuid, uuid, jsonb),
  public.crm_site_backup(uuid, date, text), public.crm_monitor_claim(text), public.crm_monitor_report(text, uuid, text, integer, integer, text, date), public.crm_content_list(), public.crm_content_save(uuid, jsonb), public.crm_campaign_save(uuid, jsonb),
  public.crm_growth_get(date, date), public.crm_reports_list(), public.crm_report_get(uuid), public.crm_report_make(text, date) from public, anon;
grant execute on function public.crm_project_extra(uuid, jsonb), public.crm_project_template_run(uuid), public.crm_work_templates_list(), public.crm_work_template_save(text, jsonb), public.crm_site_ideas_list(uuid), public.crm_site_idea(uuid, uuid, jsonb),
  public.crm_site_backup(uuid, date, text), public.crm_content_list(), public.crm_content_save(uuid, jsonb), public.crm_campaign_save(uuid, jsonb),
  public.crm_growth_get(date, date), public.crm_reports_list(), public.crm_report_get(uuid), public.crm_report_make(text, date) to authenticated;
grant execute on function public.crm_monitor_claim(text), public.crm_monitor_report(text, uuid, text, integer, integer, text, date) to anon, authenticated;

do $$ begin
  if to_regnamespace('cron') is not null then
    perform cron.schedule('crm-monitor', '*/15 * * * *', 'select public.crm_monitor_tick()');
    perform cron.schedule('crm-reports', '10 * * * *', 'select public.crm_reports_tick()');
  end if;
end $$;
