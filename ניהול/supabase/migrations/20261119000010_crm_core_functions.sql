-- RIMOV CRM · core functions (owner side). JSON keys are camelCase for the app.

-- ───────────────────────── JSON shapes ─────────────────────────

create or replace function public.crm_client_json(c public.crm_clients)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'id', c.id, 'createdAt', c.created_at, 'updatedAt', c.updated_at, 'revision', c.revision, 'name', c.name,
    'status', c.status, 'industry', c.industry, 'source', c.source, 'idKind', c.id_kind, 'legalId', c.legal_id,
    'address', c.address, 'notes', c.notes, 'tags', to_jsonb(c.tags), 'archivedAt', c.archived_at)
$$;

create or replace function public.crm_contact_json(t public.crm_contacts)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'id', t.id, 'clientId', t.client_id, 'name', t.name, 'email', t.email, 'phone', t.phone_e164,
    'phoneDisplay', coalesce(t.phone_display, t.phone_e164), 'roleTitle', t.role_title, 'primary', t.primary_contact,
    'archivedAt', t.archived_at)
$$;

create or replace function public.crm_stage_json(s public.crm_project_stages)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'id', s.id, 'position', s.position, 'key', s.key, 'label', s.label, 'status', s.status, 'dueOn', s.due_on,
    'needsApproval', s.needs_approval, 'required', s.required, 'skipReason', s.skip_reason, 'publishedAt', s.published_at,
    'startedAt', s.started_at, 'finishedAt', s.finished_at)
$$;

-- Reasons a project needs attention (dashboard + project card). Empty array = fine.
create or replace function public.crm_project_flags(p public.crm_projects)
returns jsonb language sql stable security definer set search_path = public
as $$
  select coalesce(jsonb_agg(f), '[]'::jsonb) from (
    select jsonb_build_object('code', 'overdue', 'label', 'עבר הדדליין', 'since', p.due_on) f
     where p.status in ('active', 'waiting_client') and p.due_on is not null and p.due_on < public.crm_today()
    union all
    select jsonb_build_object('code', 'stalled', 'label', 'לא זז 7 ימים', 'since', p.last_progress_at)
     where p.status = 'active' and p.last_progress_at < now() - interval '7 days'
    union all
    select jsonb_build_object('code', 'waiting', 'label', 'מחכה ללקוח', 'reason', p.wait_reason)
     where p.status = 'waiting_client'
  ) x
$$;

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
    'flags', public.crm_project_flags(p))
$$;

create or replace function public.crm_task_json(t public.crm_tasks)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'id', t.id, 'clientId', t.client_id, 'clientName', (select name from public.crm_clients where id = t.client_id),
    'projectId', t.project_id, 'projectTitle', (select title from public.crm_projects where id = t.project_id),
    'stageId', t.stage_id, 'siteId', t.site_id, 'assigneeContactId', t.assignee_contact_id,
    'assigneeName', (select name from public.crm_contacts where id = t.assignee_contact_id),
    'title', t.title, 'description', t.description, 'status', t.status, 'dueAt', t.due_at, 'publishedAt', t.published_at,
    'completedAt', t.completed_at, 'completedByKind', t.completed_by_kind, 'revision', t.revision,
    'overdue', t.status not in ('done', 'cancelled') and t.due_at is not null and t.due_at < now(),
    'checklist', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'label', i.label, 'required', i.required,
                                                              'checked', i.checked_at is not null) order by i.position)
                           from public.crm_checklist_items i where i.task_id = t.id), '[]'::jsonb))
$$;

create or replace function public.crm_reminder_json(r public.crm_reminders)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'id', r.id, 'label', r.label, 'kind', r.kind, 'dueAt', r.due_at, 'state', r.state, 'taskId', r.task_id,
    'clientId', r.client_id, 'clientName', (select name from public.crm_clients where id = r.client_id),
    'projectId', r.project_id, 'siteId', r.site_id)
$$;

-- ───────────────────────── Clients ─────────────────────────

create or replace function public.crm_clients_list(p_query text default null, p_status text default null, p_tag text default null,
                                                   p_archived boolean default false)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare q text := lower(btrim(coalesce(p_query, '')));
begin
  perform public.crm_require_owner();
  return coalesce((
    select jsonb_agg(public.crm_client_json(c) || jsonb_build_object(
             'primaryContact', (select public.crm_contact_json(t) from public.crm_contacts t
                                 where t.client_id = c.id and t.primary_contact and t.archived_at is null),
             'openProjects', (select count(*) from public.crm_projects p where p.client_id = c.id and p.status in ('draft', 'active', 'waiting_client')),
             'openTasks', (select count(*) from public.crm_tasks t where t.client_id = c.id and t.status not in ('done', 'cancelled')))
           order by c.name)
    from public.crm_clients c
    where (case when p_archived then c.archived_at is not null else c.archived_at is null end)
      and (p_status is null or p_status = '' or c.status = p_status)
      and (p_tag is null or p_tag = '' or p_tag = any (c.tags))
      and (q = '' or lower(c.name) like '%' || q || '%'
           or exists (select 1 from public.crm_contacts t where t.client_id = c.id
                       and (lower(t.name) like '%' || q || '%' or lower(coalesce(t.email, '')) like '%' || q || '%'
                            or coalesce(t.phone_e164, '') like '%' || regexp_replace(q, '[^0-9]', '', 'g') || '%' and length(regexp_replace(q, '[^0-9]', '', 'g')) >= 3)))
  ), '[]'::jsonb);
end;
$$;

create or replace function public.crm_client_timeline(p_client uuid, p_limit integer default 200)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  return coalesce((
    select jsonb_agg(x.e order by x.at desc, x.k desc) from (
      select * from (
        select jsonb_build_object('id', a.id::text, 'at', a.happened_at, 'kind', a.kind, 'source', a.source_type,
                                  'by', a.actor_label, 'note', a.note, 'projectId', a.project_id, 'siteId', a.site_id,
                                  'published', a.published_summary) as e, a.happened_at as at, a.id::text as k
          from public.crm_activities a where a.client_id = p_client
        union all
        select jsonb_build_object('id', 'lead-' || ev.id, 'at', ev.at, 'kind', 'lead_' || ev.kind, 'source', 'lead',
                                  'by', ev.actor_email, 'note', coalesce(ev.body ->> 'text', ''), 'body', ev.body,
                                  'leadId', ev.lead_id), ev.at, 'lead-' || lpad(ev.id::text, 12, '0')
          from public.crm_lead_links l join public.site_lead_events ev on ev.lead_id = l.lead_source_id
         where l.client_id = p_client
      ) u order by u.at desc, u.k desc limit greatest(1, least(p_limit, 500))
    ) x
  ), '[]'::jsonb);
end;
$$;

create or replace function public.crm_client_get(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare c public.crm_clients;
begin
  perform public.crm_require_owner();
  select * into c from public.crm_clients where id = p_id;
  if c.id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  return public.crm_client_json(c) || jsonb_build_object(
    'contacts', coalesce((select jsonb_agg(public.crm_contact_json(t) order by t.primary_contact desc, t.name)
                          from public.crm_contacts t where t.client_id = p_id and t.archived_at is null), '[]'::jsonb),
    'projects', coalesce((select jsonb_agg(public.crm_project_json(p) order by p.created_at desc)
                          from public.crm_projects p where p.client_id = p_id and p.archived_at is null), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(public.crm_task_json(t) order by t.due_at nulls last)
                       from public.crm_tasks t where t.client_id = p_id and t.status not in ('done', 'cancelled')), '[]'::jsonb),
    'reminders', coalesce((select jsonb_agg(public.crm_reminder_json(r) order by r.due_at)
                           from public.crm_reminders r where r.client_id = p_id and r.state = 'open'), '[]'::jsonb),
    'leads', coalesce((select jsonb_agg(jsonb_build_object('leadId', l.lead_source_id, 'convertedAt', l.created_at,
                                                           'status', sl.status, 'source', sl.source, 'message', sl.message,
                                                           'nextAction', sl.next_action, 'nextActionAt', sl.next_action_at,
                                                           'hasQuiz', sl.quiz_session is not null))
                       from public.crm_lead_links l join public.site_leads sl on sl.id = l.lead_source_id
                       where l.client_id = p_id), '[]'::jsonb),
    'timeline', public.crm_client_timeline(p_id));
end;
$$;

-- p_data: name, status, industry, source, idKind, legalId, address, notes, tags[]
create or replace function public.crm_client_save(p_id uuid, p_revision integer, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare c public.crm_clients; v_tags text[]; v_old text;
begin
  perform public.crm_require_owner();
  v_tags := coalesce((select array_agg(distinct left(btrim(x), 30)) from jsonb_array_elements_text(coalesce(p_data -> 'tags', '[]'::jsonb)) x
                      where btrim(x) <> ''), '{}');
  if p_id is null then
    insert into public.crm_clients (name, status, industry, source, id_kind, legal_id, address, notes, tags)
    values (btrim(p_data ->> 'name'), coalesce(nullif(p_data ->> 'status', ''), 'active'), nullif(btrim(p_data ->> 'industry'), ''),
            nullif(btrim(p_data ->> 'source'), ''), nullif(p_data ->> 'idKind', ''), nullif(btrim(p_data ->> 'legalId'), ''),
            nullif(btrim(p_data ->> 'address'), ''), nullif(btrim(p_data ->> 'notes'), ''), v_tags)
    returning * into c;
    perform public.crm_activity(c.id, 'status', 'הלקוח נוצר');
    perform public.crm_log('client.create', 'client', c.id::text, c.id);
    return public.crm_client_json(c);
  end if;
  select * into c from public.crm_clients where id = p_id for update;
  if c.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_revision is distinct from c.revision then perform public.crm_conflict(); end if;
  v_old := c.status;
  if coalesce(p_data ->> 'status', c.status) = 'retainer' and c.status <> 'retainer'
     and to_regclass('public.crm_retainer_plans') is not null then
    if not exists (select 1 from public.crm_retainer_plans r where r.client_id = p_id and r.state = 'active') then
      raise exception 'retainer requires an active plan' using errcode = '22023', hint = 'retainer_plan';
    end if;
  end if;
  update public.crm_clients set
    name = coalesce(nullif(btrim(p_data ->> 'name'), ''), name),
    status = coalesce(nullif(p_data ->> 'status', ''), status),
    industry = case when p_data ? 'industry' then nullif(btrim(p_data ->> 'industry'), '') else industry end,
    source = case when p_data ? 'source' then nullif(btrim(p_data ->> 'source'), '') else source end,
    id_kind = case when p_data ? 'idKind' then nullif(p_data ->> 'idKind', '') else id_kind end,
    legal_id = case when p_data ? 'legalId' then nullif(btrim(p_data ->> 'legalId'), '') else legal_id end,
    address = case when p_data ? 'address' then nullif(btrim(p_data ->> 'address'), '') else address end,
    notes = case when p_data ? 'notes' then nullif(btrim(p_data ->> 'notes'), '') else notes end,
    tags = case when p_data ? 'tags' then v_tags else tags end,
    revision = revision + 1, updated_at = now()
  where id = p_id returning * into c;
  if c.status is distinct from v_old then
    perform public.crm_activity(c.id, 'status', 'סטטוס לקוח: ' || c.status);
  end if;
  perform public.crm_log('client.update', 'client', c.id::text, c.id);
  return public.crm_client_json(c);
end;
$$;

create or replace function public.crm_client_archive(p_id uuid, p_archived boolean)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare c public.crm_clients;
begin
  perform public.crm_require_owner();
  update public.crm_clients set archived_at = case when p_archived then coalesce(archived_at, now()) end,
         revision = revision + 1, updated_at = now()
   where id = p_id returning * into c;
  if c.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  perform public.crm_log(case when p_archived then 'client.archive' else 'client.unarchive' end, 'client', p_id::text, p_id);
  return public.crm_client_json(c);
end;
$$;

-- p_data: name, email, phone, roleTitle, primary
create or replace function public.crm_contact_save(p_client uuid, p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare t public.crm_contacts; v_phone text := nullif(btrim(p_data ->> 'phone'), ''); v_e164 text;
begin
  perform public.crm_require_owner();
  if not exists (select 1 from public.crm_clients where id = p_client) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  v_e164 := public.crm_phone_e164(v_phone);
  if v_phone is not null and v_e164 is null then
    raise exception 'invalid phone' using errcode = '22023', hint = 'phone';
  end if;
  if coalesce((p_data ->> 'primary')::boolean, false) then
    update public.crm_contacts set primary_contact = false where client_id = p_client and id is distinct from p_id;
  end if;
  if p_id is null then
    insert into public.crm_contacts (client_id, name, email, phone_e164, phone_display, role_title, primary_contact)
    values (p_client, btrim(p_data ->> 'name'), nullif(lower(btrim(p_data ->> 'email')), ''), v_e164, v_phone,
            nullif(btrim(p_data ->> 'roleTitle'), ''),
            coalesce((p_data ->> 'primary')::boolean, false)
              or not exists (select 1 from public.crm_contacts where client_id = p_client and primary_contact and archived_at is null))
    returning * into t;
  else
    update public.crm_contacts set
      name = coalesce(nullif(btrim(p_data ->> 'name'), ''), name),
      email = case when p_data ? 'email' then nullif(lower(btrim(p_data ->> 'email')), '') else email end,
      phone_e164 = case when p_data ? 'phone' then v_e164 else phone_e164 end,
      phone_display = case when p_data ? 'phone' then v_phone else phone_display end,
      role_title = case when p_data ? 'roleTitle' then nullif(btrim(p_data ->> 'roleTitle'), '') else role_title end,
      primary_contact = coalesce((p_data ->> 'primary')::boolean, primary_contact),
      updated_at = now()
    where id = p_id and client_id = p_client returning * into t;
    if t.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  end if;
  perform public.crm_log('contact.save', 'contact', t.id::text, p_client);
  return public.crm_contact_json(t);
end;
$$;

create or replace function public.crm_contact_archive(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare t public.crm_contacts;
begin
  perform public.crm_require_owner();
  update public.crm_contacts set archived_at = now(), primary_contact = false where id = p_id and archived_at is null returning * into t;
  if t.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  perform public.crm_log('contact.archive', 'contact', p_id::text, t.client_id);
  return jsonb_build_object('archived', true);
end;
$$;

-- Manual timeline entries and the "I opened WhatsApp / dialer / mail" marks (kept apart from call notes).
create or replace function public.crm_timeline_add(p_client uuid, p_kind text, p_note text, p_project uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  if p_kind not in ('note', 'call', 'meeting', 'call_opened', 'whatsapp_opened', 'email_opened') then
    raise exception 'invalid kind' using errcode = '22023';
  end if;
  if p_kind in ('note', 'call', 'meeting') and char_length(btrim(coalesce(p_note, ''))) not between 1 and 4000 then
    raise exception 'invalid note' using errcode = '22023';
  end if;
  if not exists (select 1 from public.crm_clients where id = p_client) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if p_project is not null and not exists (select 1 from public.crm_projects where id = p_project and client_id = p_client) then
    raise exception 'invalid project' using errcode = '22023';
  end if;
  perform public.crm_activity(p_client, p_kind, nullif(btrim(coalesce(p_note, '')), ''), p_project);
  return public.crm_client_timeline(p_client);
end;
$$;

-- ───────────────────────── Lead conversion ─────────────────────────

-- Existing clients that might be the same business as the lead (never merged automatically).
create or replace function public.crm_lead_candidates(p_lead uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare l public.site_leads; v_phone text;
begin
  perform public.crm_require_owner();
  select * into l from public.site_leads where id = p_lead;
  if l.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  v_phone := public.crm_phone_e164(l.phone);
  return coalesce((
    select jsonb_agg(distinct jsonb_build_object('id', c.id, 'name', c.name, 'status', c.status))
    from public.crm_clients c
    where c.archived_at is null and (
      (l.business_name is not null and lower(c.name) = lower(btrim(l.business_name)))
      or exists (select 1 from public.crm_contacts t where t.client_id = c.id and t.archived_at is null
                  and ((l.email is not null and lower(t.email) = lower(l.email)) or (v_phone is not null and t.phone_e164 = v_phone))))
  ), '[]'::jsonb);
end;
$$;

-- Turns a won lead into a client (or links it to an existing one). Idempotent: the lead
-- row is locked, and a second call (double click, two windows) returns the same client.
-- Returns {clientId, created} or {needs: 'choice', candidates} / {needs: 'name'}.
create or replace function public.crm_lead_convert(p_lead uuid, p_client uuid default null, p_business_name text default null,
                                                   p_force_new boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  v_member uuid := public.crm_require_owner();
  l public.site_leads; v_link public.crm_lead_links; v_client uuid; v_contact uuid; v_cands jsonb; v_name text; v_phone text;
begin
  select * into l from public.site_leads where id = p_lead for update;
  if l.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into v_link from public.crm_lead_links where lead_source_id = p_lead;
  if v_link.id is not null then
    return jsonb_build_object('clientId', v_link.client_id, 'created', false, 'already', true);
  end if;
  if l.status <> 'won' then
    raise exception 'lead is not won' using errcode = '22023', hint = 'not_won';
  end if;

  if p_client is not null then
    if not exists (select 1 from public.crm_clients where id = p_client and archived_at is null) then
      raise exception 'not found' using errcode = 'P0002';
    end if;
    v_client := p_client;
  else
    if not p_force_new then
      v_cands := public.crm_lead_candidates(p_lead);
      if jsonb_array_length(v_cands) > 0 then
        return jsonb_build_object('needs', 'choice', 'candidates', v_cands);
      end if;
    end if;
    v_name := coalesce(nullif(btrim(p_business_name), ''), nullif(btrim(l.business_name), ''));
    if v_name is null then
      return jsonb_build_object('needs', 'name', 'suggestion', l.contact_name);
    end if;
    insert into public.crm_clients (name, industry, source)
    values (left(v_name, 120), l.industry, 'ליד · ' || l.source) returning id into v_client;
  end if;

  v_phone := public.crm_phone_e164(l.phone);
  select id into v_contact from public.crm_contacts
   where client_id = v_client and archived_at is null
     and ((l.email is not null and lower(email) = lower(l.email)) or (v_phone is not null and phone_e164 = v_phone))
   limit 1;
  if v_contact is null and (l.contact_name is not null or l.email is not null or v_phone is not null) then
    insert into public.crm_contacts (client_id, name, email, phone_e164, phone_display, primary_contact)
    values (v_client, coalesce(l.contact_name, l.business_name, l.email, l.phone), lower(l.email), v_phone, l.phone,
            not exists (select 1 from public.crm_contacts where client_id = v_client and primary_contact and archived_at is null))
    returning id into v_contact;
  end if;

  insert into public.crm_lead_links (lead_source_id, client_id, contact_id, converted_by)
  values (p_lead, v_client, v_contact, v_member);
  perform public.crm_activity(v_client, 'converted', 'הומר מליד (' || l.source || ')', null, null, 'crm', 'lead-convert:' || p_lead);
  insert into public.site_lead_events (lead_id, actor_email, kind, body)
  values (p_lead, (select email from public.crm_internal_members where id = v_member), 'note',
          jsonb_build_object('text', 'הומר ללקוח ב־CRM'));
  perform public.crm_log('lead.convert', 'lead', p_lead::text, v_client, jsonb_build_object('existingClient', p_client is not null));
  return jsonb_build_object('clientId', v_client, 'created', p_client is null, 'already', false);
end;
$$;

-- Which leads became clients (for the lead card in ניהול האתר).
create or replace function public.crm_lead_link(p_lead uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  if public.crm_member() is null then return null; end if;
  return (select jsonb_build_object('clientId', l.client_id, 'clientName', c.name, 'convertedAt', l.created_at)
            from public.crm_lead_links l join public.crm_clients c on c.id = l.client_id where l.lead_source_id = p_lead);
end;
$$;

-- ───────────────────────── Templates ─────────────────────────

create or replace function public.crm_templates_list()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'version', t.version,
                                                       'stages', t.stages) order by t.kind)
                   from public.crm_project_templates t where t.active), '[]'::jsonb);
end;
$$;

-- Publishes a new version of a kind's template. Existing projects keep their own copy of stages.
create or replace function public.crm_template_save(p_kind text, p_title text, p_stages jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_version integer; s jsonb; v_id uuid;
begin
  perform public.crm_require_owner();
  if jsonb_typeof(p_stages) <> 'array' or jsonb_array_length(p_stages) not between 1 and 12 then
    raise exception 'invalid stages' using errcode = '22023';
  end if;
  for s in select * from jsonb_array_elements(p_stages) loop
    if not (s ->> 'key') = any (public.crm_stage_keys()) or char_length(btrim(coalesce(s ->> 'label', ''))) not between 1 and 60 then
      raise exception 'invalid stage' using errcode = '22023';
    end if;
  end loop;
  select coalesce(max(version), 0) + 1 into v_version from public.crm_project_templates where kind = p_kind;
  update public.crm_project_templates set active = false where kind = p_kind and active;
  insert into public.crm_project_templates (kind, title, version, stages)
  values (p_kind, coalesce(nullif(btrim(p_title), ''), p_kind), v_version, p_stages) returning id into v_id;
  perform public.crm_log('template.publish', 'project_template', v_id::text, null, jsonb_build_object('kind', p_kind, 'version', v_version));
  return public.crm_templates_list();
end;
$$;

-- ───────────────────────── Projects ─────────────────────────

create or replace function public.crm_projects_list(p_status text default 'open', p_client uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return coalesce((
    select jsonb_agg(public.crm_project_json(p) order by p.due_on nulls last, p.created_at desc)
    from public.crm_projects p
    where p.archived_at is null
      and (p_client is null or p.client_id = p_client)
      and (case coalesce(p_status, 'open')
             when 'open' then p.status in ('draft', 'active', 'waiting_client')
             when 'done' then p.status in ('done', 'cancelled')
             else true end)
  ), '[]'::jsonb);
end;
$$;

create or replace function public.crm_project_get(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare p public.crm_projects;
begin
  perform public.crm_require_owner();
  select * into p from public.crm_projects where id = p_id;
  if p.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return public.crm_project_json(p) || jsonb_build_object(
    'stages', coalesce((select jsonb_agg(public.crm_stage_json(s) order by s.position) from public.crm_project_stages s where s.project_id = p_id), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(public.crm_task_json(t) order by t.status = 'done', t.due_at nulls last, t.created_at)
                       from public.crm_tasks t where t.project_id = p_id and t.status <> 'cancelled'), '[]'::jsonb),
    'contacts', coalesce((select jsonb_agg(public.crm_contact_json(t) order by t.primary_contact desc, t.name)
                          from public.crm_contacts t where t.client_id = p.client_id and t.archived_at is null), '[]'::jsonb),
    'timeline', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'at', a.happened_at, 'kind', a.kind, 'by', a.actor_label, 'note', a.note)
                                           order by a.happened_at desc)
                          from (select * from public.crm_activities where project_id = p_id order by happened_at desc limit 60) a), '[]'::jsonb));
end;
$$;

create or replace function public.crm_project_create(p_client uuid, p_kind text, p_title text, p_price_agorot bigint default null,
                                                     p_due_on date default null, p_scope text default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare t public.crm_project_templates; p public.crm_projects; s jsonb; i integer := 0;
begin
  perform public.crm_require_owner();
  if not exists (select 1 from public.crm_clients where id = p_client and archived_at is null) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  select * into t from public.crm_project_templates where kind = p_kind and active;
  if t.id is null then raise exception 'invalid kind' using errcode = '22023'; end if;
  insert into public.crm_projects (client_id, template_id, kind, title, scope_text, status, fixed_price_agorot, due_on)
  values (p_client, t.id, p_kind, btrim(p_title), nullif(btrim(p_scope), ''), 'active', p_price_agorot, p_due_on)
  returning * into p;
  for s in select * from jsonb_array_elements(t.stages) loop
    i := i + 1;
    insert into public.crm_project_stages (project_id, client_id, position, key, label, status, needs_approval, required, started_at)
    values (p.id, p_client, i, s ->> 'key', s ->> 'label', case when i = 1 then 'in_progress' else 'pending' end,
            coalesce((s ->> 'needsApproval')::boolean, false), coalesce((s ->> 'required')::boolean, true),
            case when i = 1 then now() end);
  end loop;
  perform public.crm_activity(p_client, 'project', 'נפתח פרויקט: ' || p.title, p.id);
  perform public.crm_log('project.create', 'project', p.id::text, p_client, jsonb_build_object('template', t.version));
  return public.crm_project_get(p.id);
end;
$$;

-- p_patch: title, scope, priceAgorot, dueOn, status, waitReason, published (bool)
create or replace function public.crm_project_update(p_id uuid, p_revision integer, p_patch jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare p public.crm_projects; v_status text; v_reason text;
begin
  perform public.crm_require_owner();
  select * into p from public.crm_projects where id = p_id for update;
  if p.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_revision is distinct from p.revision then perform public.crm_conflict(); end if;
  v_status := coalesce(nullif(p_patch ->> 'status', ''), p.status);
  v_reason := case when p_patch ? 'waitReason' then nullif(btrim(p_patch ->> 'waitReason'), '') else p.wait_reason end;
  if v_status = 'waiting_client' and v_reason is null then
    raise exception 'wait reason required' using errcode = '22023', hint = 'wait_reason';
  end if;
  if v_status = 'done' and p.status <> 'done' and exists (
       select 1 from public.crm_project_stages where project_id = p_id and required and status not in ('done', 'skipped')) then
    raise exception 'required stages open' using errcode = '22023', hint = 'stages_open';
  end if;
  update public.crm_projects set
    title = coalesce(nullif(btrim(p_patch ->> 'title'), ''), title),
    scope_text = case when p_patch ? 'scope' then nullif(btrim(p_patch ->> 'scope'), '') else scope_text end,
    fixed_price_agorot = case when p_patch ? 'priceAgorot' then nullif(p_patch ->> 'priceAgorot', '')::bigint else fixed_price_agorot end,
    due_on = case when p_patch ? 'dueOn' then nullif(p_patch ->> 'dueOn', '')::date else due_on end,
    status = v_status,
    wait_reason = case when v_status = 'waiting_client' then v_reason else null end,
    published_at = case when p_patch ? 'published' then case when (p_patch ->> 'published')::boolean then coalesce(published_at, now()) end
                        else published_at end,
    revision = revision + 1, updated_at = now()
  where id = p_id returning * into p;
  -- Publishing a project shares its stage list with the client portal (a stage can be hidden again).
  if p_patch ? 'published' and (p_patch ->> 'published')::boolean then
    update public.crm_project_stages set published_at = coalesce(published_at, now()) where project_id = p_id;
  end if;
  -- The active stage mirrors "waiting for the client".
  update public.crm_project_stages set status = case when p.status = 'waiting_client' then 'waiting_client' else 'in_progress' end
   where project_id = p_id and status in ('in_progress', 'waiting_client');
  if p_patch ? 'status' then
    perform public.crm_activity(p.client_id, 'project', 'סטטוס פרויקט: ' || p.status || coalesce(' · ' || p.wait_reason, ''), p.id);
  end if;
  perform public.crm_log('project.update', 'project', p.id::text, p.client_id);
  return public.crm_project_get(p_id);
end;
$$;

-- Moves the project to the stage with p_key (kanban / menu). Forward: stages in between
-- are closed as done (an approval stage only if its latest version was approved).
-- Backward: the target reopens and later stages go back to pending.
create or replace function public.crm_project_move(p_id uuid, p_revision integer, p_key text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare p public.crm_projects; cur public.crm_project_stages; tgt public.crm_project_stages; s public.crm_project_stages;
begin
  perform public.crm_require_owner();
  select * into p from public.crm_projects where id = p_id for update;
  if p.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_revision is distinct from p.revision then perform public.crm_conflict(); end if;
  if p.status in ('done', 'cancelled') then raise exception 'project closed' using errcode = '22023', hint = 'closed'; end if;
  select * into tgt from public.crm_project_stages where project_id = p_id and key = p_key order by position limit 1;
  if tgt.id is null then raise exception 'no such stage' using errcode = '22023', hint = 'stage'; end if;
  select * into cur from public.crm_project_stages where project_id = p_id and status in ('in_progress', 'waiting_client');
  if cur.id = tgt.id then return public.crm_project_get(p_id); end if;

  if cur.id is null or tgt.position > cur.position then
    for s in select * from public.crm_project_stages where project_id = p_id and position < tgt.position and status not in ('done', 'skipped') order by position loop
      if s.needs_approval and not public.crm_stage_approved(s.id) then
        raise exception 'approval required' using errcode = '22023', hint = 'approval_required';
      end if;
    end loop;
    update public.crm_project_stages set status = 'done', finished_at = now()
     where project_id = p_id and position < tgt.position and status not in ('done', 'skipped');
  else
    update public.crm_project_stages set status = 'pending', started_at = null, finished_at = null
     where project_id = p_id and position > tgt.position;
  end if;
  update public.crm_project_stages set status = case when p.status = 'waiting_client' then 'waiting_client' else 'in_progress' end,
         started_at = now(), finished_at = null
   where id = tgt.id;
  update public.crm_projects set last_progress_at = now(), revision = revision + 1, updated_at = now() where id = p_id;
  perform public.crm_activity(p.client_id, 'stage', 'שלב: ' || tgt.label, p.id);
  perform public.crm_log('project.stage', 'project', p.id::text, p.client_id, jsonb_build_object('to', p_key));
  return public.crm_project_get(p_id);
end;
$$;

-- Approval gate; replaced in the portal migration once approvals exist.
create or replace function public.crm_stage_approved(p_stage uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select false $$;

-- p_patch: label, dueOn, skipReason (marks skipped), published (bool)
create or replace function public.crm_stage_update(p_stage uuid, p_patch jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare s public.crm_project_stages;
begin
  perform public.crm_require_owner();
  select * into s from public.crm_project_stages where id = p_stage for update;
  if s.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_patch ? 'skipReason' and s.status in ('in_progress', 'waiting_client') then
    raise exception 'cannot skip the active stage' using errcode = '22023', hint = 'active_stage';
  end if;
  update public.crm_project_stages set
    label = coalesce(nullif(btrim(p_patch ->> 'label'), ''), label),
    due_on = case when p_patch ? 'dueOn' then nullif(p_patch ->> 'dueOn', '')::date else due_on end,
    status = case when nullif(btrim(p_patch ->> 'skipReason'), '') is not null then 'skipped' else status end,
    skip_reason = case when p_patch ? 'skipReason' then nullif(btrim(p_patch ->> 'skipReason'), '') else skip_reason end,
    published_at = case when p_patch ? 'published' then case when (p_patch ->> 'published')::boolean then coalesce(published_at, now()) end
                        else published_at end
  where id = p_stage returning * into s;
  perform public.crm_log('stage.update', 'stage', s.id::text, s.client_id);
  return public.crm_project_get(s.project_id);
end;
$$;

create or replace function public.crm_project_archive(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare p public.crm_projects;
begin
  perform public.crm_require_owner();
  update public.crm_projects set archived_at = now(), revision = revision + 1 where id = p_id and archived_at is null returning * into p;
  if p.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  perform public.crm_log('project.archive', 'project', p_id::text, p.client_id);
  return jsonb_build_object('archived', true);
end;
$$;

-- ───────────────────────── Tasks ─────────────────────────

create or replace function public.crm_tasks_list(p_view text default 'open')
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare v_start timestamptz := (public.crm_today()::timestamp at time zone 'Asia/Jerusalem'); v_end timestamptz := v_start + interval '1 day';
begin
  perform public.crm_require_owner();
  return jsonb_build_object(
    'tasks', coalesce((
      select jsonb_agg(public.crm_task_json(t) order by t.due_at nulls last, t.created_at)
      from public.crm_tasks t
      where case coalesce(p_view, 'open')
              when 'today' then t.status not in ('done', 'cancelled') and t.due_at >= v_start and t.due_at < v_end
              when 'overdue' then t.status not in ('done', 'cancelled') and t.due_at < now()
              when 'waiting' then t.status = 'waiting_client'
              when 'done' then t.status = 'done' and t.completed_at > now() - interval '30 days'
              else t.status not in ('done', 'cancelled') end
      limit 400), '[]'::jsonb),
    'reminders', coalesce((select jsonb_agg(public.crm_reminder_json(r) order by r.due_at)
                           from public.crm_reminders r where r.state = 'open' and (p_view not in ('today', 'overdue') or r.due_at < v_end)), '[]'::jsonb));
end;
$$;

-- p_data: title, description, status, dueAt, clientId, projectId, siteId, stageId, assigneeContactId, published,
--         checklist: [{id?, label, required, checked}]
create or replace function public.crm_task_save(p_id uuid, p_revision integer, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  t public.crm_tasks; v_client uuid := nullif(p_data ->> 'clientId', '')::uuid; v_project uuid := nullif(p_data ->> 'projectId', '')::uuid;
  v_contact uuid := nullif(p_data ->> 'assigneeContactId', '')::uuid; v_site uuid := nullif(p_data ->> 'siteId', '')::uuid;
  v_stage uuid := nullif(p_data ->> 'stageId', '')::uuid;
  it jsonb; i integer := 0; v_keep uuid[] := '{}';
begin
  perform public.crm_require_owner();
  if v_project is not null then
    select client_id into v_client from public.crm_projects where id = v_project and (v_client is null or client_id = v_client);
    if v_client is null then raise exception 'invalid project' using errcode = '22023'; end if;
  end if;
  if v_client is not null and not exists (select 1 from public.crm_clients where id = v_client) then
    raise exception 'invalid client' using errcode = '22023';
  end if;
  if v_contact is not null and not exists (select 1 from public.crm_contacts where id = v_contact and client_id = v_client and archived_at is null) then
    raise exception 'invalid contact' using errcode = '22023', hint = 'contact';
  end if;
  if v_stage is not null and not exists (select 1 from public.crm_project_stages where id = v_stage and project_id = v_project) then
    raise exception 'invalid stage' using errcode = '22023';
  end if;
  if v_site is not null and to_regclass('public.crm_sites') is not null then
    if not exists (select 1 from public.crm_sites where id = v_site and client_id = v_client) then
      raise exception 'invalid site' using errcode = '22023';
    end if;
  end if;

  if p_id is null then
    insert into public.crm_tasks (client_id, project_id, stage_id, site_id, assignee_contact_id, title, description, status, due_at, published_at)
    values (v_client, v_project, v_stage, v_site, v_contact, btrim(p_data ->> 'title'), nullif(btrim(p_data ->> 'description'), ''),
            coalesce(nullif(p_data ->> 'status', ''), 'open'), nullif(p_data ->> 'dueAt', '')::timestamptz,
            case when coalesce((p_data ->> 'published')::boolean, false) then now() end)
    returning * into t;
  else
    select * into t from public.crm_tasks where id = p_id for update;
    if t.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
    if p_revision is distinct from t.revision then perform public.crm_conflict(); end if;
    update public.crm_tasks set
      client_id = v_client, project_id = v_project, stage_id = v_stage, site_id = v_site, assignee_contact_id = v_contact,
      title = coalesce(nullif(btrim(p_data ->> 'title'), ''), title),
      description = case when p_data ? 'description' then nullif(btrim(p_data ->> 'description'), '') else description end,
      due_at = case when p_data ? 'dueAt' then nullif(p_data ->> 'dueAt', '')::timestamptz else due_at end,
      published_at = case when p_data ? 'published' then case when (p_data ->> 'published')::boolean then coalesce(published_at, now()) end
                          else published_at end,
      revision = revision + 1, updated_at = now()
    where id = p_id returning * into t;
  end if;
  if t.assignee_contact_id is not null and t.published_at is null then
    -- A task for a client contact is a shared task by definition.
    update public.crm_tasks set published_at = now() where id = t.id returning * into t;
  end if;

  if p_data ? 'checklist' then
    for it in select * from jsonb_array_elements(coalesce(p_data -> 'checklist', '[]'::jsonb)) loop
      if nullif(it ->> 'id', '') is not null then v_keep := v_keep || (it ->> 'id')::uuid; end if;
    end loop;
    delete from public.crm_checklist_items where task_id = t.id and not (id = any (v_keep));
    update public.crm_checklist_items set position = position + 1000 where task_id = t.id;
    for it in select * from jsonb_array_elements(coalesce(p_data -> 'checklist', '[]'::jsonb)) loop
      i := i + 1;
      if nullif(it ->> 'id', '') is not null then
        update public.crm_checklist_items set label = btrim(it ->> 'label'), required = coalesce((it ->> 'required')::boolean, false), position = i
         where id = (it ->> 'id')::uuid and task_id = t.id;
      else
        insert into public.crm_checklist_items (task_id, label, position, required, checked_at)
        values (t.id, btrim(it ->> 'label'), i, coalesce((it ->> 'required')::boolean, false),
                case when coalesce((it ->> 'checked')::boolean, false) then now() end);
      end if;
    end loop;
  end if;
  if p_id is null and v_client is not null then
    perform public.crm_activity(v_client, 'task', 'משימה: ' || t.title, v_project);
  end if;
  perform public.crm_log(case when p_id is null then 'task.create' else 'task.update' end, 'task', t.id::text, v_client);
  return public.crm_task_json(t);
end;
$$;

-- Owner changes a task's status. Done needs every required checklist item checked.
create or replace function public.crm_task_status(p_id uuid, p_status text, p_due_at timestamptz default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare t public.crm_tasks;
begin
  perform public.crm_require_owner();
  select * into t from public.crm_tasks where id = p_id for update;
  if t.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_status not in ('open', 'in_progress', 'waiting_client', 'done', 'cancelled', 'postpone') then
    raise exception 'invalid status' using errcode = '22023';
  end if;
  if p_status = 'done' and exists (select 1 from public.crm_checklist_items where task_id = p_id and required and checked_at is null) then
    raise exception 'checklist incomplete' using errcode = '22023', hint = 'checklist';
  end if;
  if p_status = 'postpone' then
    if p_due_at is null then raise exception 'date required' using errcode = '22023'; end if;
    update public.crm_tasks set due_at = p_due_at, revision = revision + 1, updated_at = now() where id = p_id returning * into t;
  else
    update public.crm_tasks set status = p_status,
           completed_at = case when p_status = 'done' then now() end,
           completed_by_kind = case when p_status = 'done' then 'owner' end,
           revision = revision + 1, updated_at = now()
     where id = p_id returning * into t;
    if p_status = 'done' and t.project_id is not null then
      update public.crm_projects set last_progress_at = now() where id = t.project_id;
    end if;
    if p_status = 'done' and t.client_id is not null then
      perform public.crm_activity(t.client_id, 'task', 'הושלמה משימה: ' || t.title, t.project_id);
    end if;
  end if;
  perform public.crm_log('task.status', 'task', p_id::text, t.client_id, jsonb_build_object('status', p_status));
  return public.crm_task_json(t);
end;
$$;

create or replace function public.crm_checklist_toggle(p_item uuid, p_checked boolean)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_task uuid; t public.crm_tasks;
begin
  perform public.crm_require_owner();
  update public.crm_checklist_items set checked_at = case when p_checked then now() end, checked_actor_id = auth.uid()
   where id = p_item returning task_id into v_task;
  if v_task is null then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into t from public.crm_tasks where id = v_task;
  return public.crm_task_json(t);
end;
$$;

-- ───────────────────────── Reminders ─────────────────────────

create or replace function public.crm_reminder_save(p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_member uuid := public.crm_require_owner(); r public.crm_reminders; v_client uuid := nullif(p_data ->> 'clientId', '')::uuid;
  v_project uuid := nullif(p_data ->> 'projectId', '')::uuid;
begin
  if v_project is not null and not exists (select 1 from public.crm_projects where id = v_project and client_id = v_client) then
    raise exception 'invalid project' using errcode = '22023';
  end if;
  if v_client is not null and not exists (select 1 from public.crm_clients where id = v_client) then
    raise exception 'invalid client' using errcode = '22023';
  end if;
  insert into public.crm_reminders (client_id, project_id, task_id, label, kind, due_at, recipient_member_id)
  values (v_client, v_project, nullif(p_data ->> 'taskId', '')::uuid, btrim(p_data ->> 'label'), coalesce(nullif(p_data ->> 'kind', ''), 'call'),
          (p_data ->> 'dueAt')::timestamptz, v_member)
  returning * into r;
  return public.crm_reminder_json(r);
end;
$$;

-- p_action: done | cancel | snooze (p_until)
create or replace function public.crm_reminder_act(p_id uuid, p_action text, p_until timestamptz default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare r public.crm_reminders;
begin
  perform public.crm_require_owner();
  if p_action = 'snooze' and p_until is null then raise exception 'date required' using errcode = '22023'; end if;
  update public.crm_reminders set
    state = case p_action when 'done' then 'done' when 'cancel' then 'cancelled' else state end,
    done_at = case when p_action = 'done' then now() else done_at end,
    due_at = case when p_action = 'snooze' then p_until else due_at end
  where id = p_id and state = 'open' returning * into r;
  if r.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_action = 'done' and r.client_id is not null then
    perform public.crm_activity(r.client_id, 'note', 'בוצעה תזכורת: ' || r.label, r.project_id);
  end if;
  return public.crm_reminder_json(r);
end;
$$;

-- ───────────────────────── Files ─────────────────────────

create or replace function public.crm_file_json(f public.crm_files)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('id', f.id, 'createdAt', f.created_at, 'clientId', f.client_id,
    'clientName', (select name from public.crm_clients where id = f.client_id), 'projectId', f.project_id,
    'projectTitle', (select title from public.crm_projects where id = f.project_id), 'siteId', f.site_id, 'taskId', f.task_id,
    'name', f.original_name, 'mime', f.mime, 'bytes', f.bytes, 'state', f.state, 'visibility', f.visibility,
    'uploadedByKind', f.uploaded_by_kind)
$$;

create or replace function public.crm_file_types()
returns jsonb language sql immutable
as $$ select '{"application/pdf":"pdf","image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/heic":"heic",
               "text/plain":"txt","text/csv":"csv","application/zip":"zip",
               "application/vnd.openxmlformats-officedocument.wordprocessingml.document":"docx",
               "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":"xlsx",
               "application/vnd.openxmlformats-officedocument.presentationml.presentation":"pptx",
               "video/mp4":"mp4","video/quicktime":"mov"}'::jsonb $$;

-- Reserves a private object key. The file is "pending" until crm_file_ready confirms the upload.
create or replace function public.crm_file_begin(p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  f public.crm_files; v_client uuid := nullif(p_data ->> 'clientId', '')::uuid; v_project uuid := nullif(p_data ->> 'projectId', '')::uuid;
  v_task uuid := nullif(p_data ->> 'taskId', '')::uuid; v_ext text := public.crm_file_types() ->> (p_data ->> 'mime');
  v_bytes bigint := coalesce((p_data ->> 'bytes')::bigint, 0); v_id uuid := gen_random_uuid();
begin
  perform public.crm_require_owner();
  if v_ext is null then raise exception 'type' using errcode = '22023', hint = 'type'; end if;
  if v_bytes <= 0 or v_bytes > 15 * 1024 * 1024 then raise exception 'size' using errcode = '22023', hint = 'size'; end if;
  if v_project is not null then
    select client_id into v_client from public.crm_projects where id = v_project and (v_client is null or client_id = v_client);
    if v_client is null then raise exception 'invalid project' using errcode = '22023'; end if;
  end if;
  if v_task is not null and not exists (select 1 from public.crm_tasks where id = v_task and client_id is not distinct from v_client) then
    raise exception 'invalid task' using errcode = '22023';
  end if;
  if v_client is not null and not exists (select 1 from public.crm_clients where id = v_client) then
    raise exception 'invalid client' using errcode = '22023';
  end if;
  insert into public.crm_files (id, client_id, project_id, task_id, object_key, original_name, mime, bytes, uploaded_by)
  values (v_id, v_client, v_project, v_task, coalesce(v_client, '00000000-0000-0000-0000-000000000000'::uuid)::text || '/' || v_id || '.' || v_ext,
          left(btrim(coalesce(nullif(p_data ->> 'name', ''), 'קובץ')), 200), p_data ->> 'mime', v_bytes, auth.uid())
  returning * into f;
  return public.crm_file_json(f) || jsonb_build_object('objectKey', f.object_key);
end;
$$;

create or replace function public.crm_file_ready(p_id uuid, p_bytes bigint, p_sha256 text default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare f public.crm_files;
begin
  perform public.crm_require_owner();
  if p_bytes is null or p_bytes <= 0 or p_bytes > 15 * 1024 * 1024 then raise exception 'size' using errcode = '22023', hint = 'size'; end if;
  if p_sha256 is not null and p_sha256 !~ '^[0-9a-f]{64}$' then raise exception 'hash' using errcode = '22023'; end if;
  update public.crm_files set state = 'ready', bytes = p_bytes, sha256 = decode(p_sha256, 'hex')
   where id = p_id and state = 'pending' returning * into f;
  if f.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if f.client_id is not null then
    perform public.crm_activity(f.client_id, 'file', 'קובץ: ' || f.original_name, f.project_id);
  end if;
  perform public.crm_log('file.upload', 'file', f.id::text, f.client_id);
  return public.crm_file_json(f);
end;
$$;

create or replace function public.crm_files_list(p_client uuid default null, p_project uuid default null, p_query text default null)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return coalesce((
    select jsonb_agg(public.crm_file_json(f) order by f.created_at desc)
    from public.crm_files f
    where f.state = 'ready'
      and (p_client is null or f.client_id = p_client)
      and (p_project is null or f.project_id = p_project)
      and (p_query is null or btrim(p_query) = '' or f.original_name ilike '%' || btrim(p_query) || '%')
    limit 500), '[]'::jsonb);
end;
$$;

-- p_action: share | hide | archive
create or replace function public.crm_file_set(p_id uuid, p_action text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare f public.crm_files;
begin
  perform public.crm_require_owner();
  select * into f from public.crm_files where id = p_id for update;
  if f.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_action = 'share' and f.client_id is null then
    raise exception 'file has no client' using errcode = '22023', hint = 'no_client';
  end if;
  update public.crm_files set
    visibility = case p_action when 'share' then 'client' when 'hide' then 'internal' else visibility end,
    state = case when p_action = 'archive' then 'archived' else state end,
    archived_at = case when p_action = 'archive' then now() else archived_at end
  where id = p_id returning * into f;
  perform public.crm_log('file.' || p_action, 'file', p_id::text, f.client_id);
  return public.crm_file_json(f);
end;
$$;

-- ───────────────────────── Search (⌘K) ─────────────────────────

create or replace function public.crm_search(p_q text)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare q text := lower(btrim(coalesce(p_q, ''))); d text;
begin
  perform public.crm_require_owner();
  if char_length(q) < 2 then return '[]'::jsonb; end if;
  d := regexp_replace(q, '[^0-9]', '', 'g');
  return coalesce((select jsonb_agg(x.r order by x.rank, x.k) from (
    (select jsonb_build_object('type', 'client', 'id', c.id, 'title', c.name, 'sub', c.status) r, 0 as rank, c.name as k
       from public.crm_clients c where c.archived_at is null and lower(c.name) like '%' || q || '%' order by lower(c.name) like q || '%' desc limit 8)
    union all
    (select jsonb_build_object('type', 'client', 'id', t.client_id, 'title', c.name, 'sub', t.name), 1, t.name
       from public.crm_contacts t join public.crm_clients c on c.id = t.client_id
      where t.archived_at is null and c.archived_at is null
        and (lower(t.name) like '%' || q || '%' or lower(coalesce(t.email, '')) like '%' || q || '%'
             or (char_length(d) >= 3 and coalesce(t.phone_e164, '') like '%' || d || '%')) limit 6)
    union all
    (select jsonb_build_object('type', 'project', 'id', p.id, 'title', p.title, 'sub', c.name), 2, p.title
       from public.crm_projects p join public.crm_clients c on c.id = p.client_id
      where p.archived_at is null and lower(p.title) like '%' || q || '%' limit 6)
    union all
    (select jsonb_build_object('type', 'task', 'id', t.id, 'title', t.title, 'sub', coalesce(c.name, 'משימה')), 3, t.title
       from public.crm_tasks t left join public.crm_clients c on c.id = t.client_id
      where t.status not in ('done', 'cancelled') and lower(t.title) like '%' || q || '%' limit 6)
    union all
    (select jsonb_build_object('type', 'file', 'id', f.id, 'title', f.original_name, 'sub', coalesce(c.name, 'קובץ')), 5, f.original_name
       from public.crm_files f left join public.crm_clients c on c.id = f.client_id
      where f.state = 'ready' and lower(f.original_name) like '%' || q || '%' limit 4)
    order by 2, 3 limit 20
  ) x), '[]'::jsonb);
end;
$$;
