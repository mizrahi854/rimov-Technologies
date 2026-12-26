-- Client portal: a draft (file or link) can go out from any project, the client can ask for a change at any time,
-- and the owner's phone hears about every sign-up, decision and request.

-- ───────────────────────── Drafts ─────────────────────────
alter table public.crm_approval_requests alter column file_id drop not null;
alter table public.crm_approval_requests add column link_url text
  check (char_length(link_url) <= 1000 and link_url ~ '^https://[^\s/]+\.[^\s]+$');
alter table public.crm_approval_requests add constraint crm_approval_has_content check (file_id is not null or link_url is not null);

create or replace function public.crm_approval_json(r public.crm_approval_requests)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('id', r.id, 'stageId', r.stage_id, 'version', r.version, 'fileId', r.file_id, 'linkUrl', r.link_url,
    'fileName', (select original_name from public.crm_files where id = r.file_id),
    'mime', (select mime from public.crm_files where id = r.file_id),
    'fileSha256', encode(r.file_sha256, 'hex'), 'message', r.message, 'state', r.state, 'publishedAt', r.published_at,
    'createdAt', r.created_at,
    'decision', (select jsonb_build_object('outcome', d.outcome, 'reason', d.reason, 'by', d.actor_name_snapshot, 'at', d.decided_at)
                   from public.crm_approval_decisions d where d.request_id = r.id))
$$;

-- Sends a new draft. Without a stage: the thread already running, else the approval stage, else the current one.
-- Sending a draft shares the project, otherwise the client would never see it.
create or replace function public.crm_draft_send(p_project uuid, p_stage uuid default null, p_file uuid default null,
                                                 p_link text default null, p_message text default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare p public.crm_projects; s public.crm_project_stages; f public.crm_files; r public.crm_approval_requests; v_version integer;
  v_link text := nullif(btrim(p_link), '');
begin
  perform public.crm_require_owner();
  select * into p from public.crm_projects where id = p_project and archived_at is null for update;
  if p.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_file is null and v_link is null then raise exception 'empty draft' using errcode = '22023', hint = 'draft'; end if;
  select * into s from public.crm_project_stages x where x.project_id = p_project and (p_stage is null or x.id = p_stage)
   order by (x.id = (select q.stage_id from public.crm_approval_requests q join public.crm_project_stages y on y.id = q.stage_id
                      where y.project_id = p_project order by q.created_at desc limit 1)) desc nulls last,
            (x.needs_approval and x.status <> 'skipped') desc, (x.status in ('in_progress', 'waiting_client')) desc, x.position desc
   limit 1;
  if s.id is null then raise exception 'no stage' using errcode = '22023', hint = 'stage'; end if;
  if p_file is not null then
    select * into f from public.crm_files where id = p_file and state = 'ready';
    if f.id is null or f.client_id is distinct from p.client_id then
      raise exception 'invalid file' using errcode = '22023', hint = 'file';
    end if;
    update public.crm_files set visibility = 'client' where id = p_file;
  end if;
  update public.crm_approval_requests set state = 'replaced' where stage_id = s.id and state = 'open';
  select coalesce(max(version), 0) + 1 into v_version from public.crm_approval_requests where stage_id = s.id;
  insert into public.crm_approval_requests (client_id, stage_id, version, file_id, link_url, file_sha256, message, state, published_at)
  values (p.client_id, s.id, v_version, p_file, v_link, f.sha256, nullif(btrim(p_message), ''), 'open', now())
  returning * into r;
  update public.crm_project_stages set published_at = coalesce(published_at, now()) where id = s.id;
  update public.crm_projects set published_at = coalesce(published_at, now()) where id = p_project;
  perform public.crm_activity(p.client_id, 'approval', 'נשלחה טיוטה ' || v_version || ' לאישור: ' || s.label, p_project);
  perform public.crm_log('approval.publish', 'approval', r.id::text, p.client_id, jsonb_build_object('version', v_version));
  return public.crm_approval_json(r);
end;
$$;

-- ───────────────────────── Change requests ─────────────────────────
create table public.crm_change_requests (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  client_id   uuid not null references public.crm_clients (id) on delete cascade,
  project_id  uuid not null references public.crm_projects (id) on delete cascade,
  account_id  uuid references public.crm_portal_accounts (id) on delete set null,
  actor_name  text not null,
  body        text not null check (char_length(btrim(body)) between 3 and 2000),
  reply       text check (char_length(reply) <= 1000),
  done_at     timestamptz
);
create index crm_change_requests_project on public.crm_change_requests (project_id, created_at desc);
create index crm_change_requests_client on public.crm_change_requests (client_id);
create index crm_change_requests_account on public.crm_change_requests (account_id);
alter table public.crm_change_requests enable row level security;
revoke all on public.crm_change_requests from public, anon, authenticated;

create or replace function public.crm_change_request_json(q public.crm_change_requests)
returns jsonb language sql stable security definer set search_path = public
as $$ select jsonb_build_object('id', q.id, 'at', q.created_at, 'by', q.actor_name, 'body', q.body, 'reply', q.reply, 'doneAt', q.done_at) $$;

create or replace function public.crm_portal_request_add(p_client uuid, p_project uuid, p_body text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare m public.crm_portal_memberships := public.crm_portal_ctx(p_client); a public.crm_portal_accounts := public.crm_portal_account_active();
  q public.crm_change_requests;
begin
  if not exists (select 1 from public.crm_projects where id = p_project and client_id = m.client_id and published_at is not null and archived_at is null) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if char_length(btrim(coalesce(p_body, ''))) < 3 then raise exception 'empty' using errcode = '22023', hint = 'request'; end if;
  if (select count(*) from public.crm_change_requests where account_id = a.id and created_at > now() - interval '1 day') >= 30 then
    raise exception 'too many' using errcode = 'RL429';
  end if;
  insert into public.crm_change_requests (client_id, project_id, account_id, actor_name, body)
  values (m.client_id, p_project, a.id, a.display_name, left(btrim(p_body), 2000)) returning * into q;
  perform public.crm_activity(m.client_id, 'portal', 'הלקוח ביקש שינוי: ' || q.body, p_project, null, 'portal', 'change-request:' || q.id, a.display_name);
  return public.crm_change_request_json(q);
end;
$$;

create or replace function public.crm_change_requests_list(p_project uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(public.crm_change_request_json(q) order by q.done_at is not null, q.created_at desc)
                   from public.crm_change_requests q where q.project_id = p_project), '[]'::jsonb);
end;
$$;

create or replace function public.crm_change_request_set(p_id uuid, p_done boolean, p_reply text default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare q public.crm_change_requests;
begin
  perform public.crm_require_owner();
  update public.crm_change_requests set done_at = case when p_done then coalesce(done_at, now()) end,
         reply = case when p_done then coalesce(nullif(left(btrim(p_reply), 1000), ''), reply) else reply end
   where id = p_id returning * into q;
  if q.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return public.crm_change_request_json(q);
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
    'approvals', coalesce((select jsonb_agg(public.crm_approval_json(r) order by r.created_at desc)
                           from public.crm_approval_requests r join public.crm_project_stages s on s.id = r.stage_id
                           where s.project_id = p_id and r.published_at is not null), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(public.crm_change_request_json(q) order by q.created_at desc)
                          from public.crm_change_requests q where q.project_id = p_id), '[]'::jsonb),
    'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.original_name, 'mime', f.mime, 'bytes', f.bytes, 'createdAt', f.created_at)
                                        order by f.created_at desc)
                       from public.crm_files f where f.project_id = p_id and f.visibility = 'client' and f.state = 'ready'), '[]'::jsonb),
    'canApprove', m.can_approve);
end;
$$;

revoke all on function public.crm_change_request_json(public.crm_change_requests) from public, anon, authenticated;
revoke all on function public.crm_draft_send(uuid, uuid, uuid, text, text), public.crm_portal_request_add(uuid, uuid, text),
  public.crm_change_requests_list(uuid), public.crm_change_request_set(uuid, boolean, text) from public, anon;
grant execute on function public.crm_draft_send(uuid, uuid, uuid, text, text), public.crm_portal_request_add(uuid, uuid, text),
  public.crm_change_requests_list(uuid), public.crm_change_request_set(uuid, boolean, text) to authenticated;

-- ───────────────────────── Phone notifications ─────────────────────────
alter table public.push_outbox drop constraint push_outbox_kind_check;
alter table public.push_outbox add constraint push_outbox_kind_check check (kind in ('lead', 'test', 'portal'));
alter table public.push_outbox add column title text, add column body text, add column path text;

create or replace function public.push_portal(p_title text, p_body text, p_path text)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v text;
begin
  if not exists (select 1 from public.push_subscriptions) then return; end if;
  insert into public.push_outbox (kind, title, body, path) values ('portal', left(p_title, 120), left(p_body, 140), p_path) returning token into v;
  perform public.push_post(v);
exception when others then raise warning 'push_portal: %', sqlerrm; -- never lose the client's action over a notification
end $$;

create or replace function public.push_on_portal()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_client text; v_project uuid; v_version integer;
begin
  if tg_table_name = 'crm_portal_accounts' then
    perform public.push_portal('לקוח נרשם לפורטל', new.display_name || ' מחכה לאישור שלך', '/crm/settings?tab=portal');
  elsif tg_table_name = 'crm_change_requests' then
    select name into v_client from public.crm_clients where id = new.client_id;
    perform public.push_portal('בקשת שינוי: ' || v_client, new.body, '/crm/projects/' || new.project_id);
  elsif new.actor_account_id is not null then
    select c.name, s.project_id, r.version into v_client, v_project, v_version from public.crm_approval_requests r
      join public.crm_project_stages s on s.id = r.stage_id join public.crm_clients c on c.id = r.client_id where r.id = new.request_id;
    perform public.push_portal(v_client || case when new.outcome = 'approved' then ': הטיוטה אושרה' else ': ביקשו תיקונים' end,
      coalesce(new.reason, 'טיוטה ' || v_version), '/crm/projects/' || v_project);
  end if;
  return new;
end $$;
create trigger crm_portal_accounts_push after insert on public.crm_portal_accounts for each row when (new.state = 'pending') execute function public.push_on_portal();
create trigger crm_change_requests_push after insert on public.crm_change_requests for each row execute function public.push_on_portal();
create trigger crm_approval_decisions_push after insert on public.crm_approval_decisions for each row execute function public.push_on_portal();

create or replace function public.push_claim(p_token text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare o public.push_outbox; l public.site_leads;
begin
  update public.push_outbox set claimed_at = now()
   where token = p_token and claimed_at is null and created_at > now() - interval '1 hour' returning * into o;
  if o.token is null then return null; end if;
  if o.lead_id is not null then select * into l from public.site_leads where id = o.lead_id; end if;
  return jsonb_build_object(
    'kind', o.kind, 'leadId', o.lead_id, 'title', o.title, 'path', o.path,
    'name', coalesce(nullif(btrim(l.contact_name), ''), nullif(btrim(l.business_name), ''), l.phone),
    'message', left(coalesce(o.body, nullif(btrim(l.message), ''), l.industry, l.phone, ''), 140),
    'subs', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb) from public.push_subscriptions s));
end $$;

create or replace function public.push_retry()
returns void language sql volatile security definer set search_path = public as $$
  select public.push_post(token) from public.push_outbox
   where claimed_at is null and kind in ('lead', 'portal') and created_at between now() - interval '55 minutes' and now() - interval '90 seconds' limit 20
$$;
revoke all on function public.push_portal(text, text, text), public.push_on_portal() from public, anon, authenticated;
