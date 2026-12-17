-- RIMOV CRM · client portal: memberships, design approvals, portal-side actions,
-- and the owner's account management screen.
--
-- A portal account sees nothing until the owner links it to a contact of a client.
-- Every portal function re-reads the account and membership state on each call, so
-- blocking or deleting takes effect on the next request even if the JWT is still valid.

create table public.crm_portal_memberships (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  account_id   uuid not null references public.crm_portal_accounts (id) on delete restrict,
  client_id    uuid not null references public.crm_clients (id) on delete restrict,
  contact_id   uuid not null,
  state        text not null default 'active' check (state in ('active', 'revoked')),
  can_finance  boolean not null default false,
  can_approve  boolean not null default false,
  can_sign     boolean not null default false,
  approved_at  timestamptz,
  revoked_at   timestamptz,
  foreign key (client_id, contact_id) references public.crm_contacts (client_id, id) on delete restrict
);
create unique index crm_portal_memberships_active on public.crm_portal_memberships (account_id, client_id) where state = 'active';
create index crm_portal_memberships_client on public.crm_portal_memberships (client_id);

create table public.crm_approval_requests (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  client_id     uuid not null,
  stage_id      uuid not null,
  version       integer not null,
  file_id       uuid not null references public.crm_files (id) on delete restrict,
  file_sha256   bytea,
  message       text check (char_length(message) <= 2000),
  state         text not null default 'open' check (state in ('draft', 'open', 'approved', 'changes', 'replaced')),
  published_at  timestamptz,
  foreign key (client_id, stage_id) references public.crm_project_stages (client_id, id) on delete restrict,
  unique (stage_id, version)
);
create unique index crm_approval_one_open on public.crm_approval_requests (stage_id) where state = 'open';

create table public.crm_approval_decisions (
  id                  uuid primary key default gen_random_uuid(),
  created_at          timestamptz not null default now(),
  request_id          uuid not null unique references public.crm_approval_requests (id) on delete restrict,
  actor_account_id    uuid not null references public.crm_portal_accounts (id) on delete restrict,
  actor_name_snapshot text not null,
  outcome             text not null check (outcome in ('approved', 'changes')),
  reason              text check (char_length(reason) <= 2000),
  decided_at          timestamptz not null default now(),
  constraint crm_decision_reason check (outcome <> 'changes' or char_length(btrim(coalesce(reason, ''))) >= 3)
);

alter table public.crm_portal_memberships enable row level security;
alter table public.crm_approval_requests enable row level security;
alter table public.crm_approval_decisions enable row level security;
revoke all on public.crm_portal_memberships, public.crm_approval_requests, public.crm_approval_decisions from anon, authenticated, public;

-- ───────────────────────── Fix: never bootstrap a portal login as site admin ─────────────────────────
-- site_me made the very first signed-in user the site admin. Once clients can register,
-- a portal account must never be promoted that way.
create or replace function public.site_me()
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v_email text := public.site_email();
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if exists (select 1 from public.crm_portal_accounts where auth_user_id = auth.uid()) then
    return null;
  end if;
  if not exists (select 1 from public.site_members) then
    insert into public.site_members (user_id, email, role) values (auth.uid(), coalesce(v_email, ''), 'admin');
    perform public.site_log('team.bootstrap', v_email, jsonb_build_object('role', 'admin'));
  end if;
  return (
    select jsonb_build_object('role', m.role, 'email', m.email, 'name', m.name, 'id', m.user_id)
    from public.site_members m where m.user_id = auth.uid()
  );
end;
$$;

-- What kind of user is calling: 'owner' | 'staff' | 'portal' | 'none'. Used by every internal layout
-- so a client login never reaches the references app, site admin or the CRM.
create or replace function public.crm_whoami()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare m public.crm_internal_members; a public.crm_portal_accounts;
begin
  if auth.uid() is null then return jsonb_build_object('kind', 'none'); end if;
  select * into m from public.crm_internal_members where auth_user_id = auth.uid() and enabled;
  if m.id is not null then return jsonb_build_object('kind', m.role); end if;
  select * into a from public.crm_portal_accounts where auth_user_id = auth.uid();
  if a.id is not null then return jsonb_build_object('kind', 'portal', 'state', a.state); end if;
  return jsonb_build_object('kind', 'none');
end;
$$;

-- ───────────────────────── Approvals ─────────────────────────

create or replace function public.crm_stage_approved(p_stage uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select coalesce((select r.state = 'approved' from public.crm_approval_requests r
                    where r.stage_id = p_stage and r.state <> 'draft' order by r.version desc limit 1), false)
$$;

create or replace function public.crm_approval_json(r public.crm_approval_requests)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('id', r.id, 'stageId', r.stage_id, 'version', r.version, 'fileId', r.file_id,
    'fileName', (select original_name from public.crm_files where id = r.file_id),
    'fileSha256', encode(r.file_sha256, 'hex'), 'message', r.message, 'state', r.state, 'publishedAt', r.published_at,
    'createdAt', r.created_at,
    'decision', (select jsonb_build_object('outcome', d.outcome, 'reason', d.reason, 'by', d.actor_name_snapshot, 'at', d.decided_at)
                   from public.crm_approval_decisions d where d.request_id = r.id))
$$;

create or replace function public.crm_approvals_list(p_project uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(public.crm_approval_json(r) order by s.position, r.version desc)
                   from public.crm_approval_requests r join public.crm_project_stages s on s.id = r.stage_id
                   where s.project_id = p_project), '[]'::jsonb);
end;
$$;

-- Publishes a new design version for approval. The previous open version is replaced.
create or replace function public.crm_approval_create(p_stage uuid, p_file uuid, p_message text default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare s public.crm_project_stages; f public.crm_files; r public.crm_approval_requests; v_version integer;
begin
  perform public.crm_require_owner();
  select * into s from public.crm_project_stages where id = p_stage for update;
  if s.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if not s.needs_approval then raise exception 'stage has no approval' using errcode = '22023', hint = 'no_approval'; end if;
  select * into f from public.crm_files where id = p_file and state = 'ready';
  if f.id is null or f.client_id is distinct from s.client_id then
    raise exception 'invalid file' using errcode = '22023', hint = 'file';
  end if;
  update public.crm_approval_requests set state = 'replaced' where stage_id = p_stage and state = 'open';
  select coalesce(max(version), 0) + 1 into v_version from public.crm_approval_requests where stage_id = p_stage;
  insert into public.crm_approval_requests (client_id, stage_id, version, file_id, file_sha256, message, state, published_at)
  values (s.client_id, p_stage, v_version, p_file, f.sha256, nullif(btrim(p_message), ''), 'open', now())
  returning * into r;
  update public.crm_files set visibility = 'client' where id = p_file;
  update public.crm_project_stages set published_at = coalesce(published_at, now()) where id = p_stage;
  perform public.crm_activity(s.client_id, 'approval', 'נשלחה גרסה ' || v_version || ' לאישור: ' || s.label, s.project_id);
  perform public.crm_log('approval.publish', 'approval', r.id::text, s.client_id, jsonb_build_object('version', v_version));
  return public.crm_approval_json(r);
end;
$$;

-- ───────────────────────── Portal context ─────────────────────────

create or replace function public.crm_portal_account_active()
returns public.crm_portal_accounts
language plpgsql stable security definer set search_path = public
as $$
declare a public.crm_portal_accounts;
begin
  select * into a from public.crm_portal_accounts where auth_user_id = auth.uid() and state = 'active';
  if auth.uid() is null or a.id is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return a;
end;
$$;

-- The caller's active membership for a client, or 404 (never reveals whether the client exists).
create or replace function public.crm_portal_ctx(p_client uuid)
returns public.crm_portal_memberships
language plpgsql stable security definer set search_path = public
as $$
declare a public.crm_portal_accounts := public.crm_portal_account_active(); m public.crm_portal_memberships;
begin
  select * into m from public.crm_portal_memberships where account_id = a.id and client_id = p_client and state = 'active';
  if m.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return m;
end;
$$;

-- Called after sign-up, after email verification and on every portal sign-in.
-- Creates the account for this login (a new identity after a deleted one), or refreshes
-- its verification state. Internal members can never become portal accounts.
create or replace function public.crm_portal_enroll(p_display_name text default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare a public.crm_portal_accounts; v_email text; v_confirmed timestamptz;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if exists (select 1 from public.crm_internal_members where auth_user_id = auth.uid()) then
    raise exception 'internal account' using errcode = '42501', hint = 'internal';
  end if;
  select email, email_confirmed_at into v_email, v_confirmed from auth.users where id = auth.uid();
  select * into a from public.crm_portal_accounts where auth_user_id = auth.uid();
  if a.id is null then
    insert into public.crm_portal_accounts (auth_user_id, email, display_name, state, verified_at)
    values (auth.uid(), lower(coalesce(v_email, '')),
            left(coalesce(nullif(btrim(p_display_name), ''), split_part(coalesce(v_email, 'לקוח'), '@', 1)), 80),
            case when v_confirmed is null then 'unverified' else 'pending' end, v_confirmed)
    returning * into a;
    perform public.crm_log('portal.register', 'portal_account', a.id::text, null, '{}'::jsonb, 'portal');
  elsif a.state = 'unverified' and v_confirmed is not null then
    update public.crm_portal_accounts set state = 'pending', verified_at = v_confirmed where id = a.id returning * into a;
    perform public.crm_log('portal.verified', 'portal_account', a.id::text, null, '{}'::jsonb, 'portal');
  end if;
  return jsonb_build_object('state', a.state, 'displayName', a.display_name, 'email', a.email);
end;
$$;

create or replace function public.crm_portal_me()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare a public.crm_portal_accounts;
begin
  select * into a from public.crm_portal_accounts where auth_user_id = auth.uid();
  if auth.uid() is null or a.id is null then return null; end if;
  return jsonb_build_object('id', a.id, 'state', a.state, 'displayName', a.display_name, 'email', a.email,
    'clients', case when a.state <> 'active' then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('clientId', m.client_id, 'clientName', c.name, 'contactName', t.name,
                                          'canFinance', m.can_finance, 'canApprove', m.can_approve, 'canSign', m.can_sign)
                       order by c.name)
        from public.crm_portal_memberships m join public.crm_clients c on c.id = m.client_id
        join public.crm_contacts t on t.id = m.contact_id
       where m.account_id = a.id and m.state = 'active'), '[]'::jsonb) end);
end;
$$;

create or replace function public.crm_portal_set_name(p_name text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare a public.crm_portal_accounts;
begin
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 80 then raise exception 'invalid' using errcode = '22023'; end if;
  update public.crm_portal_accounts set display_name = btrim(p_name)
   where auth_user_id = auth.uid() and state in ('unverified', 'pending', 'active') returning * into a;
  if a.id is null then raise exception 'forbidden' using errcode = '42501'; end if;
  return public.crm_portal_me();
end;
$$;

-- Portal task JSON: only fields meant for the client.
create or replace function public.crm_portal_task_json(t public.crm_tasks)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('id', t.id, 'title', t.title, 'description', t.description, 'status', t.status, 'dueAt', t.due_at,
    'projectId', t.project_id, 'projectTitle', (select title from public.crm_projects where id = t.project_id),
    'completedAt', t.completed_at,
    'checklist', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'label', i.label, 'required', i.required,
                                                              'checked', i.checked_at is not null) order by i.position)
                           from public.crm_checklist_items i where i.task_id = t.id), '[]'::jsonb))
$$;

create or replace function public.crm_portal_task_get(p_client uuid, p_task uuid)
returns public.crm_tasks language plpgsql stable security definer set search_path = public
as $$
declare m public.crm_portal_memberships := public.crm_portal_ctx(p_client); t public.crm_tasks;
begin
  select * into t from public.crm_tasks
   where id = p_task and client_id = p_client and published_at is not null and assignee_contact_id = m.contact_id
     and status <> 'cancelled';
  if t.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return t;
end;
$$;

create or replace function public.crm_portal_task_check(p_client uuid, p_task uuid, p_item uuid, p_checked boolean)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare t public.crm_tasks := public.crm_portal_task_get(p_client, p_task);
begin
  if t.status = 'done' then raise exception 'task closed' using errcode = '22023', hint = 'closed'; end if;
  update public.crm_checklist_items set checked_at = case when p_checked then now() end, checked_actor_id = auth.uid()
   where id = p_item and task_id = t.id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into t from public.crm_tasks where id = t.id;
  return public.crm_portal_task_json(t);
end;
$$;

create or replace function public.crm_portal_task_complete(p_client uuid, p_task uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare t public.crm_tasks := public.crm_portal_task_get(p_client, p_task);
begin
  select * into t from public.crm_tasks where id = t.id for update;
  if t.status = 'done' then return public.crm_portal_task_json(t); end if;
  if exists (select 1 from public.crm_checklist_items where task_id = t.id and required and checked_at is null) then
    raise exception 'checklist incomplete' using errcode = '22023', hint = 'checklist';
  end if;
  update public.crm_tasks set status = 'done', completed_at = now(), completed_by_kind = 'portal', revision = revision + 1, updated_at = now()
   where id = t.id returning * into t;
  if t.project_id is not null then update public.crm_projects set last_progress_at = now() where id = t.project_id; end if;
  perform public.crm_activity(p_client, 'portal', 'הלקוח השלים משימה: ' || t.title, t.project_id, null, 'portal', null,
                              (select display_name from public.crm_portal_accounts where auth_user_id = auth.uid()));
  perform public.crm_log('portal.task_done', 'task', t.id::text, p_client, '{}'::jsonb, 'portal');
  return public.crm_portal_task_json(t);
end;
$$;

-- The client decides on the CURRENT version only. Deciding on a replaced version → 409.
-- One decision per version: a second click returns the stored decision.
create or replace function public.crm_portal_approval_decide(p_client uuid, p_request uuid, p_version integer, p_outcome text,
                                                             p_reason text default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  m public.crm_portal_memberships := public.crm_portal_ctx(p_client); a public.crm_portal_accounts := public.crm_portal_account_active();
  r public.crm_approval_requests; s public.crm_project_stages; v_latest integer;
begin
  if not m.can_approve then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_outcome not in ('approved', 'changes') then raise exception 'invalid' using errcode = '22023'; end if;
  select * into r from public.crm_approval_requests where id = p_request and client_id = p_client and published_at is not null for update;
  if r.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  select max(version) into v_latest from public.crm_approval_requests where stage_id = r.stage_id and state <> 'draft';
  if r.version <> p_version or r.version <> v_latest or r.state = 'replaced' then perform public.crm_conflict(); end if;
  if exists (select 1 from public.crm_approval_decisions where request_id = r.id) then
    return public.crm_approval_json(r);
  end if;
  if p_outcome = 'changes' and char_length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'reason required' using errcode = '22023', hint = 'reason';
  end if;
  insert into public.crm_approval_decisions (request_id, actor_account_id, actor_name_snapshot, outcome, reason)
  values (r.id, a.id, a.display_name || ' <' || a.email || '>', p_outcome, nullif(btrim(p_reason), ''));
  update public.crm_approval_requests set state = p_outcome where id = r.id returning * into r;
  select * into s from public.crm_project_stages where id = r.stage_id;
  if p_outcome = 'approved' then
    update public.crm_projects set last_progress_at = now() where id = s.project_id;
  end if;
  perform public.crm_activity(p_client, 'approval',
    case when p_outcome = 'approved' then 'הלקוח אישר גרסה ' || r.version || ' · ' || s.label
         else 'הלקוח ביקש תיקונים בגרסה ' || r.version || ': ' || btrim(p_reason) end,
    s.project_id, null, 'portal', 'approval-decision:' || r.id, a.display_name);
  perform public.crm_log('portal.approval_' || p_outcome, 'approval', r.id::text, p_client, jsonb_build_object('version', r.version), 'portal');
  return public.crm_approval_json(r);
end;
$$;

-- ───────────────────────── Owner: portal accounts ─────────────────────────

create or replace function public.crm_portal_accounts_list()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', a.id, 'email', a.email, 'displayName', a.display_name, 'state', a.state, 'createdAt', a.created_at,
      'verifiedAt', a.verified_at, 'hasLogin', a.auth_user_id is not null,
      'memberships', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'clientId', m.client_id, 'clientName', c.name,
                                                                   'contactId', m.contact_id, 'contactName', t.name, 'contactEmail', t.email,
                                                                   'canFinance', m.can_finance, 'canApprove', m.can_approve,
                                                                   'canSign', m.can_sign, 'approvedAt', m.approved_at) order by c.name)
                               from public.crm_portal_memberships m join public.crm_clients c on c.id = m.client_id
                               join public.crm_contacts t on t.id = m.contact_id
                               where m.account_id = a.id and m.state = 'active'), '[]'::jsonb),
      -- Contacts with the same email, as a hint only. Linking always needs the owner's explicit choice.
      'suggestions', coalesce((select jsonb_agg(jsonb_build_object('contactId', t.id, 'contactName', t.name, 'clientId', c.id, 'clientName', c.name))
                               from public.crm_contacts t join public.crm_clients c on c.id = t.client_id
                               where t.archived_at is null and lower(t.email) = lower(a.email)
                                 and not exists (select 1 from public.crm_portal_memberships m where m.account_id = a.id and m.client_id = c.id and m.state = 'active')),
                              '[]'::jsonb))
      order by case a.state when 'pending' then 0 when 'active' then 1 when 'unverified' then 2 when 'blocked' then 3 else 4 end, a.created_at desc)
    from public.crm_portal_accounts a where a.state <> 'deleted'), '[]'::jsonb);
end;
$$;

-- Links an account to a contact (and so to that contact's client). Only verified accounts.
create or replace function public.crm_portal_link(p_account uuid, p_contact uuid, p_finance boolean default false,
                                                  p_approve boolean default false, p_sign boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare a public.crm_portal_accounts; t public.crm_contacts;
begin
  perform public.crm_require_owner();
  select * into a from public.crm_portal_accounts where id = p_account for update;
  if a.id is null or a.state in ('deleted') then raise exception 'not found' using errcode = 'P0002'; end if;
  if a.state = 'unverified' or a.verified_at is null then
    raise exception 'email not verified' using errcode = '22023', hint = 'unverified';
  end if;
  select * into t from public.crm_contacts where id = p_contact and archived_at is null;
  if t.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.crm_portal_memberships where account_id = p_account and client_id = t.client_id and state = 'active') then
    update public.crm_portal_memberships set contact_id = t.id, can_finance = p_finance, can_approve = p_approve, can_sign = p_sign
     where account_id = p_account and client_id = t.client_id and state = 'active';
  else
    insert into public.crm_portal_memberships (account_id, client_id, contact_id, can_finance, can_approve, can_sign, approved_at)
    values (p_account, t.client_id, t.id, p_finance, p_approve, p_sign, now());
  end if;
  if a.state = 'pending' then
    update public.crm_portal_accounts set state = 'active' where id = p_account;
  end if;
  perform public.crm_activity(t.client_id, 'portal', 'גישה לפורטל: ' || a.email || ' (' || t.name || ')');
  perform public.crm_log('portal.link', 'portal_account', p_account::text, t.client_id,
                         jsonb_build_object('finance', p_finance, 'approve', p_approve, 'sign', p_sign));
  return public.crm_portal_accounts_list();
end;
$$;

create or replace function public.crm_portal_unlink(p_membership uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare m public.crm_portal_memberships;
begin
  perform public.crm_require_owner();
  update public.crm_portal_memberships set state = 'revoked', revoked_at = now() where id = p_membership and state = 'active' returning * into m;
  if m.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  -- No active membership left: back to waiting.
  update public.crm_portal_accounts set state = 'pending'
   where id = m.account_id and state = 'active'
     and not exists (select 1 from public.crm_portal_memberships where account_id = m.account_id and state = 'active');
  perform public.crm_log('portal.unlink', 'portal_account', m.account_id::text, m.client_id);
  return public.crm_portal_accounts_list();
end;
$$;

-- p_action: block | unblock | delete. Delete detaches the login and revokes every membership;
-- the client, its history, approvals and signatures stay.
create or replace function public.crm_portal_account_act(p_account uuid, p_action text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare a public.crm_portal_accounts;
begin
  perform public.crm_require_owner();
  select * into a from public.crm_portal_accounts where id = p_account for update;
  if a.id is null or a.state = 'deleted' then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_action = 'block' then
    update public.crm_portal_accounts set state = 'blocked', disabled_at = now() where id = p_account;
  elsif p_action = 'unblock' then
    if a.state <> 'blocked' then raise exception 'not blocked' using errcode = '22023'; end if;
    update public.crm_portal_accounts set disabled_at = null,
      state = case when exists (select 1 from public.crm_portal_memberships where account_id = p_account and state = 'active') then 'active'
                   when a.verified_at is null then 'unverified' else 'pending' end
     where id = p_account;
  elsif p_action = 'delete' then
    update public.crm_portal_memberships set state = 'revoked', revoked_at = now() where account_id = p_account and state = 'active';
    update public.crm_portal_accounts set state = 'deleted', deleted_at = now(), auth_user_id = null where id = p_account;
  else
    raise exception 'invalid' using errcode = '22023';
  end if;
  perform public.crm_log('portal.' || p_action, 'portal_account', p_account::text);
  return public.crm_portal_accounts_list();
end;
$$;

-- Records that the owner sent a password-reset link (the owner never sees or sets the password).
create or replace function public.crm_portal_reset_requested(p_account uuid)
returns text language plpgsql volatile security definer set search_path = public
as $$
declare a public.crm_portal_accounts;
begin
  perform public.crm_require_owner();
  select * into a from public.crm_portal_accounts where id = p_account and state not in ('deleted') and auth_user_id is not null;
  if a.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  perform public.crm_log('portal.reset_link', 'portal_account', p_account::text);
  return a.email;
end;
$$;
