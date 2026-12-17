-- RIMOV CRM · core (clients, contacts, lead conversion, projects, stages, tasks, reminders, files, audit)
--
-- Same access model as site_*: every crm_* table is closed to anon/authenticated;
-- reads and writes go through SECURITY DEFINER functions that check the caller first.
-- Owner  = an enabled row in crm_internal_members (role 'owner').
-- Portal = a client login (crm_portal_accounts, next migration); never an internal member.
-- Money is stored in agorot (bigint). Times are timestamptz (UTC); "today" is Asia/Jerusalem.

-- ───────────────────────── Internal members ─────────────────────────

create table public.crm_internal_members (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  auth_user_id  uuid not null unique references auth.users (id) on delete cascade,
  email         text not null,
  role          text not null default 'owner' check (role in ('owner', 'staff')),
  enabled       boolean not null default true,
  capabilities  text[] not null default '{}'
);
create unique index crm_one_owner on public.crm_internal_members ((true)) where role = 'owner' and enabled;

create table public.crm_audit (
  id           bigint generated always as identity primary key,
  happened_at  timestamptz not null default now(),
  actor_id     uuid,
  actor_kind   text not null check (actor_kind in ('owner', 'staff', 'portal', 'system', 'anon')),
  client_id    uuid,
  action       text not null,
  target_type  text not null,
  target_id    text,
  safe_details jsonb not null default '{}'::jsonb
);
create index crm_audit_target on public.crm_audit (target_type, target_id, happened_at);
create index crm_audit_at on public.crm_audit (happened_at desc);

-- ───────────────────────── Portal identities ─────────────────────────
-- A client login. Self-registered (email + password), verified by email, then waits
-- until the owner links it to a contact of a client. Deleting the login keeps the
-- client, its history and signatures (auth_user_id is detached, the row stays).

create table public.crm_portal_accounts (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  auth_user_id  uuid unique references auth.users (id) on delete set null,
  email         text not null check (char_length(email) <= 200),
  display_name  text not null check (char_length(btrim(display_name)) between 1 and 80),
  state         text not null default 'unverified' check (state in ('unverified', 'pending', 'active', 'blocked', 'deleted')),
  verified_at   timestamptz,
  disabled_at   timestamptz,
  deleted_at    timestamptz
);
create index crm_portal_accounts_state on public.crm_portal_accounts (state, created_at);

-- ───────────────────────── Clients & contacts ─────────────────────────

create table public.crm_clients (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  revision    integer not null default 1,
  name        text not null check (char_length(btrim(name)) between 1 and 120),
  status      text not null default 'active' check (status in ('active', 'retainer', 'finished', 'inactive')),
  industry    text check (char_length(industry) <= 80),
  source      text check (char_length(source) <= 80),
  id_kind     text check (id_kind in ('company', 'osek', 'person', 'other')),
  legal_id    text check (char_length(legal_id) <= 20),
  address     text check (char_length(address) <= 200),
  notes       text check (char_length(notes) <= 4000),
  tags        text[] not null default '{}',
  archived_at timestamptz
);
create index crm_clients_status on public.crm_clients (status, name);
create index crm_clients_tags on public.crm_clients using gin (tags);

create table public.crm_contacts (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  client_id       uuid not null references public.crm_clients (id) on delete restrict,
  name            text not null check (char_length(btrim(name)) between 1 and 120),
  email           text check (char_length(email) <= 200),
  phone_e164      text check (phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  phone_display   text check (char_length(phone_display) <= 40),
  role_title      text check (char_length(role_title) <= 80),
  primary_contact boolean not null default false,
  archived_at     timestamptz,
  unique (client_id, id)
);
create index crm_contacts_client on public.crm_contacts (client_id);
create index crm_contacts_email on public.crm_contacts (client_id, lower(email));
create unique index crm_contacts_one_primary on public.crm_contacts (client_id) where primary_contact and archived_at is null;

-- A won lead from "ניהול האתר" linked to the client it became. One link per lead.
create table public.crm_lead_links (
  id                 uuid primary key default gen_random_uuid(),
  created_at         timestamptz not null default now(),
  lead_source_id     uuid not null unique references public.site_leads (id) on delete restrict,
  client_id          uuid not null references public.crm_clients (id) on delete restrict,
  contact_id         uuid references public.crm_contacts (id) on delete set null,
  converted_by       uuid references public.crm_internal_members (id) on delete set null
);
create index crm_lead_links_client on public.crm_lead_links (client_id, created_at);

-- ───────────────────────── Projects ─────────────────────────

-- Stage keys are a closed set so the kanban has stable columns; labels are editable.
create or replace function public.crm_stage_keys()
returns text[] language sql immutable
as $$ select array['spec', 'design', 'design_approval', 'dev', 'content', 'qa', 'launch', 'care'] $$;

create table public.crm_project_templates (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  kind        text not null check (kind in ('brand', 'shop', 'crm', 'landing', 'maintenance', 'other')),
  title       text not null,
  version     integer not null,
  stages      jsonb not null,
  active      boolean not null default true,
  unique (kind, version)
);
create unique index crm_project_templates_active on public.crm_project_templates (kind) where active;

create table public.crm_projects (
  id                   uuid primary key default gen_random_uuid(),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  revision             integer not null default 1,
  client_id            uuid not null references public.crm_clients (id) on delete restrict,
  template_id          uuid references public.crm_project_templates (id) on delete restrict,
  kind                 text not null check (kind in ('brand', 'shop', 'crm', 'landing', 'maintenance', 'other')),
  title                text not null check (char_length(btrim(title)) between 1 and 120),
  scope_text           text check (char_length(scope_text) <= 8000),
  status               text not null default 'active' check (status in ('draft', 'active', 'waiting_client', 'done', 'cancelled')),
  fixed_price_agorot   bigint check (fixed_price_agorot >= 0),
  due_on               date,
  published_at         timestamptz,
  last_progress_at     timestamptz not null default now(),
  wait_reason          text check (char_length(wait_reason) <= 300),
  archived_at          timestamptz,
  unique (client_id, id),
  constraint crm_projects_wait check (status <> 'waiting_client' or wait_reason is not null)
);
create index crm_projects_client on public.crm_projects (client_id, status);
create index crm_projects_progress on public.crm_projects (status, last_progress_at);
create index crm_projects_due on public.crm_projects (status, due_on);

create table public.crm_project_stages (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  project_id     uuid not null,
  client_id      uuid not null,
  position       integer not null,
  key            text not null check (key = any (public.crm_stage_keys())),
  label          text not null check (char_length(label) between 1 and 60),
  status         text not null default 'pending' check (status in ('pending', 'in_progress', 'waiting_client', 'done', 'skipped')),
  due_on         date,
  needs_approval boolean not null default false,
  required       boolean not null default true,
  skip_reason    text check (char_length(skip_reason) <= 300),
  published_at   timestamptz,
  started_at     timestamptz,
  finished_at    timestamptz,
  foreign key (client_id, project_id) references public.crm_projects (client_id, id) on delete cascade,
  unique (project_id, position),
  unique (client_id, id),
  constraint crm_stage_skip check (status <> 'skipped' or skip_reason is not null)
);
create unique index crm_project_one_active_stage on public.crm_project_stages (project_id)
  where status in ('in_progress', 'waiting_client');

-- ───────────────────────── Tasks, checklists, reminders ─────────────────────────

create table public.crm_tasks (
  id                   uuid primary key default gen_random_uuid(),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  revision             integer not null default 1,
  client_id            uuid references public.crm_clients (id) on delete restrict,
  project_id           uuid,
  stage_id             uuid references public.crm_project_stages (id) on delete set null,
  site_id              uuid,
  assignee_contact_id  uuid references public.crm_contacts (id) on delete restrict,
  title                text not null check (char_length(btrim(title)) between 1 and 160),
  description          text check (char_length(description) <= 4000),
  status               text not null default 'open' check (status in ('open', 'in_progress', 'waiting_client', 'done', 'cancelled')),
  due_at               timestamptz,
  published_at         timestamptz,
  completed_at         timestamptz,
  completed_by_kind    text check (completed_by_kind in ('owner', 'portal')),
  foreign key (client_id, project_id) references public.crm_projects (client_id, id) on delete restrict,
  constraint crm_task_project_needs_client check (project_id is null or client_id is not null),
  constraint crm_task_contact_needs_client check (assignee_contact_id is null or client_id is not null)
);
create index crm_tasks_due on public.crm_tasks (status, due_at);
create index crm_tasks_project on public.crm_tasks (project_id);
create index crm_tasks_client on public.crm_tasks (client_id);
create index crm_tasks_assignee on public.crm_tasks (assignee_contact_id, status, due_at);

create table public.crm_checklist_items (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  task_id           uuid not null references public.crm_tasks (id) on delete cascade,
  label             text not null check (char_length(btrim(label)) between 1 and 200),
  position          integer not null,
  required          boolean not null default false,
  checked_at        timestamptz,
  checked_actor_id  uuid,
  unique (task_id, position)
);

create table public.crm_reminders (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  task_id     uuid references public.crm_tasks (id) on delete cascade,
  client_id   uuid references public.crm_clients (id) on delete cascade,
  project_id  uuid references public.crm_projects (id) on delete cascade,
  site_id     uuid,
  label       text not null check (char_length(btrim(label)) between 1 and 200),
  kind        text not null default 'call' check (kind in ('call', 'followup', 'task', 'other')),
  due_at      timestamptz not null,
  state       text not null default 'open' check (state in ('open', 'done', 'cancelled')),
  done_at     timestamptz,
  recipient_member_id uuid not null references public.crm_internal_members (id) on delete cascade
);
create index crm_reminders_due on public.crm_reminders (state, due_at);

-- ───────────────────────── Activity timeline ─────────────────────────

create table public.crm_activities (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  client_id         uuid not null references public.crm_clients (id) on delete restrict,
  project_id        uuid references public.crm_projects (id) on delete set null,
  site_id           uuid,
  actor_label       text not null,
  source_type       text not null default 'crm' check (source_type in ('crm', 'lead', 'portal', 'system')),
  source_id         text,
  kind              text not null check (kind in ('note', 'call', 'call_opened', 'whatsapp_opened', 'email_opened', 'meeting',
                                                 'status', 'converted', 'project', 'stage', 'task', 'file', 'approval',
                                                 'document', 'payment', 'site', 'maintenance', 'portal')),
  happened_at       timestamptz not null default now(),
  note              text check (char_length(note) <= 4000),
  published_summary text check (char_length(published_summary) <= 1000)
);
create index crm_activities_client on public.crm_activities (client_id, happened_at desc, id);
create unique index crm_activities_source on public.crm_activities (source_type, source_id) where source_id is not null;

-- ───────────────────────── Files ─────────────────────────

create table public.crm_files (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  client_id     uuid references public.crm_clients (id) on delete restrict,
  project_id    uuid references public.crm_projects (id) on delete restrict,
  site_id       uuid,
  task_id       uuid references public.crm_tasks (id) on delete set null,
  bucket        text not null default 'crm-files',
  object_key    text not null check (object_key ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{2,5}$'),
  original_name text not null check (char_length(original_name) between 1 and 200),
  mime          text not null,
  bytes         bigint not null default 0 check (bytes >= 0),
  sha256        bytea,
  state         text not null default 'pending' check (state in ('pending', 'ready', 'archived')),
  visibility    text not null default 'internal' check (visibility in ('internal', 'client')),
  uploaded_by_kind text not null default 'owner' check (uploaded_by_kind in ('owner', 'portal')),
  uploaded_by   uuid,
  archived_at   timestamptz,
  unique (bucket, object_key)
);
create index crm_files_client on public.crm_files (client_id, created_at desc);

alter table public.crm_internal_members enable row level security;
alter table public.crm_audit enable row level security;
alter table public.crm_portal_accounts enable row level security;
revoke all on public.crm_portal_accounts from anon, authenticated, public;
alter table public.crm_clients enable row level security;
alter table public.crm_contacts enable row level security;
alter table public.crm_lead_links enable row level security;
alter table public.crm_project_templates enable row level security;
alter table public.crm_projects enable row level security;
alter table public.crm_project_stages enable row level security;
alter table public.crm_tasks enable row level security;
alter table public.crm_checklist_items enable row level security;
alter table public.crm_reminders enable row level security;
alter table public.crm_activities enable row level security;
alter table public.crm_files enable row level security;
-- No policies on purpose: only the crm_* functions (owner rights) read or write these tables.
revoke all on public.crm_internal_members, public.crm_audit, public.crm_clients, public.crm_contacts, public.crm_lead_links,
  public.crm_project_templates, public.crm_projects, public.crm_project_stages, public.crm_tasks, public.crm_checklist_items,
  public.crm_reminders, public.crm_activities, public.crm_files from anon, authenticated, public;

-- ───────────────────────── Access helpers ─────────────────────────

create or replace function public.crm_member()
returns public.crm_internal_members
language sql stable security definer
set search_path = public
as $$ select * from public.crm_internal_members where auth_user_id = auth.uid() and enabled $$;

create or replace function public.crm_require_owner()
returns uuid
language plpgsql stable security definer
set search_path = public
as $$
declare v uuid;
begin
  select id into v from public.crm_internal_members where auth_user_id = auth.uid() and enabled and role = 'owner';
  if auth.uid() is null or v is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v;
end;
$$;

create or replace function public.crm_log(p_action text, p_target_type text, p_target_id text, p_client uuid default null,
                                          p_details jsonb default '{}'::jsonb, p_kind text default 'owner')
returns void
language sql volatile security definer
set search_path = public
as $$
  insert into public.crm_audit (actor_id, actor_kind, client_id, action, target_type, target_id, safe_details)
  values (auth.uid(), p_kind, p_client, p_action, p_target_type, p_target_id, coalesce(p_details, '{}'::jsonb))
$$;

create or replace function public.crm_activity(p_client uuid, p_kind text, p_note text, p_project uuid default null,
                                               p_site uuid default null, p_source_type text default 'crm', p_source_id text default null,
                                               p_actor text default null)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare v uuid;
begin
  insert into public.crm_activities (client_id, project_id, site_id, actor_label, source_type, source_id, kind, note)
  values (p_client, p_project, p_site, coalesce(p_actor, (select email from public.crm_internal_members where auth_user_id = auth.uid()), 'מערכת'),
          p_source_type, p_source_id, p_kind, left(p_note, 4000))
  on conflict (source_type, source_id) where source_id is not null do nothing
  returning id into v;
  return v;
end;
$$;

-- Normalises an Israeli or international phone number to E.164, or null.
create or replace function public.crm_phone_e164(p text)
returns text
language plpgsql immutable
as $$
declare d text := regexp_replace(coalesce(p, ''), '[^0-9+]', '', 'g');
begin
  if d = '' then return null; end if;
  if left(d, 2) = '00' then d := '+' || substr(d, 3); end if;
  if left(d, 1) = '0' then d := '+972' || substr(d, 2); end if;
  if left(d, 1) <> '+' then d := '+' || d; end if;
  if d !~ '^\+[1-9][0-9]{6,14}$' then return null; end if;
  return d;
end;
$$;

create or replace function public.crm_today()
returns date language sql stable
as $$ select (now() at time zone 'Asia/Jerusalem')::date $$;

create or replace function public.crm_conflict()
returns void language plpgsql
as $$ begin raise exception 'revision conflict' using errcode = 'CF409'; end; $$;

-- Who am I? The first internal user becomes the CRM owner if they are a site admin,
-- or if the workspace has no site team yet. Portal accounts are never promoted.
create or replace function public.crm_me()
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v public.crm_internal_members; v_email text;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select * into v from public.crm_internal_members where auth_user_id = auth.uid();
  if v.id is null and not exists (select 1 from public.crm_internal_members)
     and not exists (select 1 from public.crm_portal_accounts where auth_user_id = auth.uid())
     and (exists (select 1 from public.site_members where user_id = auth.uid() and role = 'admin')
          or not exists (select 1 from public.site_members)) then
    select email into v_email from auth.users where id = auth.uid();
    insert into public.crm_internal_members (auth_user_id, email, role) values (auth.uid(), coalesce(v_email, ''), 'owner')
    returning * into v;
    perform public.crm_log('owner.bootstrap', 'member', v.id::text);
  end if;
  if v.id is null or not v.enabled then
    return null;
  end if;
  return jsonb_build_object('id', v.id, 'email', v.email, 'role', v.role);
end;
$$;

-- ───────────────────────── Default templates ─────────────────────────

insert into public.crm_project_templates (kind, title, version, stages) values
  ('brand', 'אתר תדמית', 1, '[
    {"key":"spec","label":"אפיון"},{"key":"design","label":"עיצוב"},{"key":"design_approval","label":"אישור עיצוב","needsApproval":true},
    {"key":"dev","label":"פיתוח"},{"key":"content","label":"תוכן"},{"key":"qa","label":"בדיקות"},
    {"key":"launch","label":"עלייה לאוויר"},{"key":"care","label":"ליווי","required":false}]'::jsonb),
  ('shop', 'חנות אונליין', 1, '[
    {"key":"spec","label":"אפיון"},{"key":"design","label":"עיצוב"},{"key":"design_approval","label":"אישור עיצוב","needsApproval":true},
    {"key":"dev","label":"פיתוח וסליקה"},{"key":"content","label":"מוצרים ותוכן"},{"key":"qa","label":"בדיקות הזמנה"},
    {"key":"launch","label":"עלייה לאוויר"},{"key":"care","label":"ליווי","required":false}]'::jsonb),
  ('crm', 'מערכת CRM', 1, '[
    {"key":"spec","label":"אפיון תהליכים"},{"key":"design","label":"עיצוב ממשק"},{"key":"design_approval","label":"אישור עיצוב","needsApproval":true},
    {"key":"dev","label":"פיתוח"},{"key":"content","label":"הקמת נתונים"},{"key":"qa","label":"בדיקות והדרכה"},
    {"key":"launch","label":"הפעלה"},{"key":"care","label":"ליווי","required":false}]'::jsonb),
  ('landing', 'דף נחיתה', 1, '[
    {"key":"spec","label":"בריף"},{"key":"design","label":"עיצוב"},{"key":"design_approval","label":"אישור עיצוב","needsApproval":true},
    {"key":"dev","label":"פיתוח"},{"key":"qa","label":"בדיקות"},{"key":"launch","label":"עלייה לאוויר"}]'::jsonb),
  ('maintenance', 'תחזוקה', 1, '[
    {"key":"spec","label":"קליטת אתר"},{"key":"qa","label":"בדיקת מצב"},{"key":"care","label":"תחזוקה שוטפת"}]'::jsonb),
  ('other', 'פרויקט אחר', 1, '[
    {"key":"spec","label":"אפיון"},{"key":"dev","label":"ביצוע"},{"key":"launch","label":"מסירה"}]'::jsonb);
