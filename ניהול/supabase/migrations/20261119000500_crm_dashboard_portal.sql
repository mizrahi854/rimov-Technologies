-- RIMOV CRM · morning dashboard, portal read functions, file access (Storage) and privileges.

-- ───────────────────────── Morning dashboard ─────────────────────────

create or replace function public.crm_dashboard()
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_start timestamptz := (public.crm_today()::timestamp at time zone 'Asia/Jerusalem'); v_end timestamptz := v_start + interval '1 day';
begin
  perform public.crm_require_owner();
  perform public.crm_retainers_run();
  return jsonb_build_object(
    'generatedAt', now(),
    'sitesDown', coalesce((select jsonb_agg(public.crm_site_json(s) order by s.health = 'down' desc, s.name) from public.crm_sites s
                           where s.lifecycle = 'live' and (s.health in ('down', 'suspect', 'limited')
                             or (s.monitor_enabled and (s.last_probe_at is null or s.last_probe_at < now() - interval '45 minutes')))), '[]'::jsonb),
    'overdue', coalesce((select jsonb_agg(public.crm_task_json(t) order by t.due_at) from public.crm_tasks t
                         where t.status not in ('done', 'cancelled') and t.due_at < least(now(), v_start)), '[]'::jsonb),
    'today', jsonb_build_object(
      'reminders', coalesce((select jsonb_agg(public.crm_reminder_json(r) order by r.due_at) from public.crm_reminders r
                             where r.state = 'open' and r.due_at < v_end), '[]'::jsonb),
      'tasks', coalesce((select jsonb_agg(public.crm_task_json(t) order by t.due_at) from public.crm_tasks t
                         where t.status not in ('done', 'cancelled') and t.due_at >= v_start and t.due_at < v_end), '[]'::jsonb),
      'leadCalls', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', coalesce(l.business_name, l.contact_name, l.phone, l.email),
                                                                 'nextAction', l.next_action, 'at', l.next_action_at, 'phone', l.phone) order by l.next_action_at)
                             from public.site_leads l where l.status not in ('won', 'irrelevant') and l.next_action_at < v_end), '[]'::jsonb)),
    'newLeads', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', coalesce(l.business_name, l.contact_name, l.phone, l.email),
                                                              'source', l.source, 'createdAt', l.created_at, 'message', left(l.message, 140), 'phone', l.phone)
                                           order by l.created_at desc)
                          from (select * from public.site_leads where status = 'new' and first_reply_at is null order by created_at desc limit 12) l), '[]'::jsonb),
    'wonNotConverted', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', coalesce(l.business_name, l.contact_name, l.phone, l.email)))
                                 from public.site_leads l where l.status = 'won'
                                   and not exists (select 1 from public.crm_lead_links k where k.lead_source_id = l.id)), '[]'::jsonb),
    'stuck', coalesce((select jsonb_agg(public.crm_project_json(p) order by p.due_on nulls last) from public.crm_projects p
                       where p.archived_at is null and jsonb_array_length(public.crm_project_flags(p)) > 0), '[]'::jsonb),
    'money', jsonb_build_object(
      'late', coalesce((select jsonb_agg(public.crm_charge_json(c) order by c.due_on) from public.crm_charges c
                        where c.cancelled_at is null and c.due_on < public.crm_today() and c.amount_agorot > public.crm_charge_paid(c.id)), '[]'::jsonb),
      'dueSoon', coalesce((select jsonb_agg(public.crm_charge_json(c) order by c.due_on) from public.crm_charges c
                           where c.cancelled_at is null and c.due_on between public.crm_today() and public.crm_today() + 3
                             and c.amount_agorot > public.crm_charge_paid(c.id)), '[]'::jsonb)),
    'renewals', coalesce((select jsonb_agg(public.crm_asset_json(a) || jsonb_build_object('siteId', s.id, 'siteName', s.name, 'clientName', c.name)
                                           order by a.renew_on)
                          from public.crm_site_assets a join public.crm_sites s on s.id = a.site_id join public.crm_clients c on c.id = s.client_id
                          where s.lifecycle <> 'archived' and a.renew_on <= public.crm_today() + 30), '[]'::jsonb),
    'missingRenewalDates', (select count(*) from public.crm_site_assets a join public.crm_sites s on s.id = a.site_id
                            where s.lifecycle <> 'archived' and a.renew_on is null),
    'maintenance', coalesce((select jsonb_agg(public.crm_site_json(s) order by coalesce(s.last_service_at, s.maintenance_started_at)) from public.crm_sites s
                             where s.maintenance_plan <> 'none' and s.lifecycle = 'live'
                               and coalesce(s.last_service_at, s.maintenance_started_at, s.created_at) < now() - interval '7 days'), '[]'::jsonb),
    'clientUpdates', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'at', a.happened_at, 'clientId', a.client_id, 'clientName', c.name,
                                                                   'note', a.note, 'kind', a.kind, 'projectId', a.project_id) order by a.happened_at desc)
                               from (select * from public.crm_activities where source_type = 'portal' and happened_at > now() - interval '7 days'
                                      order by happened_at desc limit 10) a join public.crm_clients c on c.id = a.client_id), '[]'::jsonb),
    'portalPending', (select count(*) from public.crm_portal_accounts where state = 'pending'));
end;
$$;

-- ───────────────────────── Portal reads ─────────────────────────

create or replace function public.crm_portal_project_json(p public.crm_projects)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('id', p.id, 'title', p.title, 'kind', p.kind, 'status', p.status, 'dueOn', p.due_on,
    'waitReason', case when p.status = 'waiting_client' then p.wait_reason end,
    'stages', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'label', s.label, 'status', s.status, 'dueOn', s.due_on,
                                                            'needsApproval', s.needs_approval) order by s.position)
                        from public.crm_project_stages s where s.project_id = p.id and s.published_at is not null), '[]'::jsonb))
$$;

create or replace function public.crm_portal_home(p_client uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare m public.crm_portal_memberships := public.crm_portal_ctx(p_client);
begin
  return jsonb_build_object(
    'clientName', (select name from public.crm_clients where id = p_client),
    'permissions', jsonb_build_object('finance', m.can_finance, 'approve', m.can_approve, 'sign', m.can_sign),
    'waiting', jsonb_build_object(
      'tasks', coalesce((select jsonb_agg(public.crm_portal_task_json(t) order by t.due_at nulls last) from public.crm_tasks t
                         where t.client_id = p_client and t.assignee_contact_id = m.contact_id and t.published_at is not null
                           and t.status not in ('done', 'cancelled')), '[]'::jsonb),
      'approvals', case when m.can_approve then coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'version', r.version, 'stageLabel', s.label,
                                                                                 'projectTitle', p.title, 'publishedAt', r.published_at))
                         from public.crm_approval_requests r join public.crm_project_stages s on s.id = r.stage_id
                         join public.crm_projects p on p.id = s.project_id
                         where r.client_id = p_client and r.state = 'open' and r.published_at is not null and p.published_at is not null), '[]'::jsonb)
                       else '[]'::jsonb end,
      'documents', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'title', d.title, 'number', d.number))
                             from public.crm_document_recipients r join public.crm_documents d on d.id = r.document_id
                             where r.membership_id = m.id and r.purpose = 'signer' and r.revoked_at is null and m.can_sign
                               and d.status in ('sent', 'viewed') and r.version_id = d.active_version_id), '[]'::jsonb)),
    'projects', coalesce((select jsonb_agg(public.crm_portal_project_json(p) order by p.created_at desc) from public.crm_projects p
                          where p.client_id = p_client and p.published_at is not null and p.archived_at is null
                            and p.status in ('active', 'waiting_client', 'done')), '[]'::jsonb),
    'updates', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'siteName', s.name, 'title', e.title, 'summary', e.client_summary,
                                                             'at', e.performed_at) order by e.performed_at desc)
                         from (select * from public.crm_maintenance_entries where client_id = p_client and published_at is not null
                                order by performed_at desc limit 8) e join public.crm_sites s on s.id = e.site_id
                         where s.published_at is not null), '[]'::jsonb));
end;
$$;

create or replace function public.crm_portal_project(p_client uuid, p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare m public.crm_portal_memberships := public.crm_portal_ctx(p_client); p public.crm_projects;
begin
  select * into p from public.crm_projects where id = p_id and client_id = p_client and published_at is not null and archived_at is null;
  if p.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return public.crm_portal_project_json(p) || jsonb_build_object(
    'tasks', coalesce((select jsonb_agg(public.crm_portal_task_json(t) order by t.status = 'done', t.due_at nulls last) from public.crm_tasks t
                       where t.project_id = p_id and t.assignee_contact_id = m.contact_id and t.published_at is not null
                         and t.status <> 'cancelled'), '[]'::jsonb),
    'approvals', coalesce((select jsonb_agg(public.crm_approval_json(r) order by r.version desc)
                           from public.crm_approval_requests r join public.crm_project_stages s on s.id = r.stage_id
                           where s.project_id = p_id and r.published_at is not null), '[]'::jsonb),
    'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.original_name, 'mime', f.mime, 'bytes', f.bytes, 'createdAt', f.created_at)
                                        order by f.created_at desc)
                       from public.crm_files f where f.project_id = p_id and f.visibility = 'client' and f.state = 'ready'), '[]'::jsonb),
    'canApprove', m.can_approve);
end;
$$;

create or replace function public.crm_portal_tasks(p_client uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare m public.crm_portal_memberships := public.crm_portal_ctx(p_client);
begin
  return coalesce((select jsonb_agg(public.crm_portal_task_json(t) order by t.status = 'done', t.due_at nulls last) from public.crm_tasks t
                   where t.client_id = p_client and t.assignee_contact_id = m.contact_id and t.published_at is not null
                     and t.status <> 'cancelled' and (t.status <> 'done' or t.completed_at > now() - interval '60 days')), '[]'::jsonb);
end;
$$;

create or replace function public.crm_portal_approval(p_client uuid, p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare m public.crm_portal_memberships := public.crm_portal_ctx(p_client); r public.crm_approval_requests; s public.crm_project_stages;
  v_latest uuid;
begin
  select * into r from public.crm_approval_requests where id = p_id and client_id = p_client and published_at is not null;
  if r.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into s from public.crm_project_stages where id = r.stage_id;
  if not exists (select 1 from public.crm_projects where id = s.project_id and published_at is not null) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  select id into v_latest from public.crm_approval_requests where stage_id = r.stage_id and state <> 'draft' order by version desc limit 1;
  return public.crm_approval_json(r) || jsonb_build_object('stageLabel', s.label, 'projectId', s.project_id,
    'projectTitle', (select title from public.crm_projects where id = s.project_id), 'latestId', v_latest,
    'canDecide', m.can_approve and r.state = 'open' and v_latest = r.id);
end;
$$;

create or replace function public.crm_portal_sites(p_client uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare m public.crm_portal_memberships := public.crm_portal_ctx(p_client);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'url', s.public_url, 'plan', s.maintenance_plan,
      'health', case when s.monitor_enabled then s.health else null end, 'lastProbeAt', case when s.monitor_enabled then s.last_probe_at end,
      'retainer', (select jsonb_build_object('name', r.name, 'scope', r.scope_text, 'monthlyAgorot', case when m.can_finance then r.monthly_agorot end)
                     from public.crm_retainer_plans r where r.site_id = s.id and r.state = 'active' and r.published_at is not null limit 1),
      'updates', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'summary', e.client_summary, 'at', e.performed_at,
                                                               'fileId', e.artifact_file_id) order by e.performed_at desc)
                           from public.crm_maintenance_entries e where e.site_id = s.id and e.published_at is not null), '[]'::jsonb))
    order by s.name)
    from public.crm_sites s where s.client_id = p_client and s.published_at is not null and s.lifecycle <> 'archived'), '[]'::jsonb);
end;
$$;

create or replace function public.crm_portal_files(p_client uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare m public.crm_portal_memberships := public.crm_portal_ctx(p_client);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.original_name, 'mime', f.mime, 'bytes', f.bytes, 'createdAt', f.created_at,
                                                       'projectTitle', (select title from public.crm_projects where id = f.project_id))
                                    order by f.created_at desc)
                   from public.crm_files f where f.client_id = p_client and f.visibility = 'client' and f.state = 'ready'
                     and (f.project_id is null or exists (select 1 from public.crm_projects p where p.id = f.project_id and p.published_at is not null))),
                  '[]'::jsonb);
end;
$$;

create or replace function public.crm_portal_finance(p_client uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare m public.crm_portal_memberships := public.crm_portal_ctx(p_client);
begin
  if not m.can_finance then raise exception 'not found' using errcode = 'P0002'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'amountAgorot', c.amount_agorot, 'dueOn', c.due_on,
                                                       'paidAgorot', public.crm_charge_paid(c.id),
                                                       'balanceAgorot', c.amount_agorot - public.crm_charge_paid(c.id)) order by c.due_on desc)
                   from public.crm_charges c where c.client_id = p_client and c.published_at is not null and c.cancelled_at is null), '[]'::jsonb);
end;
$$;

-- ───────────────────────── File access (owner + portal) ─────────────────────────

create or replace function public.crm_file_can_read(f public.crm_files)
returns boolean language plpgsql stable security definer set search_path = public
as $$
declare a public.crm_portal_accounts;
begin
  if f.id is null or f.state <> 'ready' then return false; end if;
  if exists (select 1 from public.crm_internal_members where auth_user_id = auth.uid() and enabled and role = 'owner') then
    return true;
  end if;
  select * into a from public.crm_portal_accounts where auth_user_id = auth.uid() and state = 'active';
  if a.id is null or f.client_id is null or f.visibility <> 'client' then return false; end if;
  if not exists (select 1 from public.crm_portal_memberships m where m.account_id = a.id and m.client_id = f.client_id and m.state = 'active') then
    return false;
  end if;
  -- A file under a project is visible only once that project is shared.
  return f.project_id is null or exists (select 1 from public.crm_projects p where p.id = f.project_id and p.published_at is not null);
end;
$$;

-- Checked again by the download route on every request (no cached links for private files).
create or replace function public.crm_file_access(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare f public.crm_files;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into f from public.crm_files where id = p_id;
  if not public.crm_file_can_read(f) then raise exception 'not found' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.crm_internal_members where auth_user_id = auth.uid()) then
    perform public.crm_log('portal.file_download', 'file', f.id::text, f.client_id, '{}'::jsonb, 'portal');
  end if;
  return jsonb_build_object('bucket', f.bucket, 'objectKey', f.object_key, 'name', f.original_name, 'mime', f.mime, 'bytes', f.bytes);
end;
$$;

-- The object key of a file the owner is still uploading (to verify what landed in storage).
create or replace function public.crm_file_access_pending(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare f public.crm_files;
begin
  perform public.crm_require_owner();
  select * into f from public.crm_files where id = p_id and state = 'pending';
  if f.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('objectKey', f.object_key);
end;
$$;

create or replace function public.crm_storage_can_read(p_name text)
returns boolean language sql stable security definer set search_path = public
as $$ select coalesce((select public.crm_file_can_read(f) from public.crm_files f where f.bucket = 'crm-files' and f.object_key = p_name), false) $$;

create or replace function public.crm_storage_can_write(p_name text)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.crm_internal_members where auth_user_id = auth.uid() and enabled and role = 'owner')
     and exists (select 1 from public.crm_files f where f.bucket = 'crm-files' and f.object_key = p_name and f.state = 'pending')
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('crm-files', 'crm-files', false, 15728640, array[
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'text/plain', 'text/csv', 'application/zip',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'video/mp4', 'video/quicktime'])
on conflict (id) do nothing;

create policy crm_files_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'crm-files' and public.crm_storage_can_write(name));
create policy crm_files_read on storage.objects for select to authenticated
  using (bucket_id = 'crm-files' and public.crm_storage_can_read(name));

-- ───────────────────────── Privileges ─────────────────────────

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'crm\_%'
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;

-- Internal helpers: only called from inside other crm_* functions (owner rights).
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in (
             'crm_member', 'crm_require_owner', 'crm_log', 'crm_activity', 'crm_client_json', 'crm_contact_json', 'crm_stage_json',
             'crm_project_flags', 'crm_project_json', 'crm_task_json', 'crm_reminder_json', 'crm_client_timeline', 'crm_file_json',
             'crm_approval_json', 'crm_portal_account_active', 'crm_portal_ctx', 'crm_portal_task_json', 'crm_portal_task_get',
             'crm_portal_project_json', 'crm_stage_approved', 'crm_site_json', 'crm_asset_json', 'crm_maint_json',
             'crm_site_refresh_suggestions', 'crm_monitor_apply', 'crm_monitor_token_ok', 'crm_business_json', 'crm_charge_paid',
             'crm_charge_json', 'crm_retainers_run', 'crm_doc_data', 'crm_doc_missing', 'crm_document_json', 'crm_file_can_read',
             'crm_vault_log', 'crm_conflict', 'crm_phone_e164')
  loop
    execute format('revoke execute on function %s from authenticated, anon, public', f.sig);
  end loop;
end $$;

-- Storage policies call these as the signed-in user.
grant execute on function public.crm_storage_can_read(text), public.crm_storage_can_write(text) to authenticated;

-- The external scheduler (no user session) may only list targets and record results, with the owner's token.
grant execute on function
  public.crm_monitor_targets_with_token(text),
  public.crm_monitor_record_with_token(text, uuid, text, integer, integer, text)
to anon;
