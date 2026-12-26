-- A reminder the owner writes rings the phone at its time.
-- Every minute: a due reminder → push_outbox row → pg_net calls the app → the app claims the token and sends (the same road as a new lead).
-- Automatic reminders stay quiet (notify = false), and so do the ones written before this.
alter table public.crm_reminders add column notify boolean not null default false, add column notified_at timestamptz;
alter table public.push_outbox add column reminder_id uuid references public.crm_reminders (id) on delete cascade;
alter table public.push_outbox drop constraint push_outbox_kind_check;
alter table public.push_outbox add constraint push_outbox_kind_check check (kind in ('lead', 'test', 'portal', 'reminder'));
create index push_outbox_reminder on public.push_outbox (reminder_id);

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
  insert into public.crm_reminders (client_id, project_id, task_id, label, kind, due_at, recipient_member_id, notify)
  values (v_client, v_project, nullif(p_data ->> 'taskId', '')::uuid, btrim(p_data ->> 'label'), coalesce(nullif(p_data ->> 'kind', ''), 'call'),
          (p_data ->> 'dueAt')::timestamptz, v_member, true)
  returning * into r;
  return public.crm_reminder_json(r);
end;
$$;

-- Once per time: a snoozed reminder has a later due_at than its last ring, so it rings again.
create or replace function public.push_reminders()
returns void language plpgsql volatile security definer set search_path = public as $$
declare r record; v text;
begin
  if not exists (select 1 from public.push_subscriptions) then return; end if; -- nothing connected yet: they ring once a phone is
  for r in
    update public.crm_reminders set notified_at = now()
     where id in (select id from public.crm_reminders
                   where state = 'open' and notify and due_at <= now() and (notified_at is null or notified_at < due_at)
                   order by due_at limit 20 for update skip locked)
    returning id
  loop
    insert into public.push_outbox (kind, reminder_id) values ('reminder', r.id) returning token into v;
    begin
      perform public.push_post(v);
    exception when others then raise warning 'push_reminders: %', sqlerrm; -- push_retry tries again
    end;
  end loop;
end $$;

create or replace function public.push_claim(p_token text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare o public.push_outbox; l public.site_leads; m public.crm_reminders;
begin
  update public.push_outbox set claimed_at = now()
   where token = p_token and claimed_at is null and created_at > now() - interval '1 hour' returning * into o;
  if o.token is null then return null; end if;
  if o.lead_id is not null then select * into l from public.site_leads where id = o.lead_id; end if;
  if o.reminder_id is not null then select * into m from public.crm_reminders where id = o.reminder_id; end if;
  return jsonb_build_object(
    'kind', o.kind, 'leadId', o.lead_id, 'reminderId', o.reminder_id, 'title', o.title, 'path', o.path,
    'name', case when o.kind = 'reminder' then m.label else coalesce(nullif(btrim(l.contact_name), ''), nullif(btrim(l.business_name), ''), l.phone) end,
    'message', case when o.kind = 'reminder' then coalesce((select name from public.crm_clients where id = m.client_id), '')
                    else left(coalesce(o.body, nullif(btrim(l.message), ''), l.industry, l.phone, ''), 140) end,
    'subs', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb) from public.push_subscriptions s));
end $$;

create or replace function public.push_retry()
returns void language sql volatile security definer set search_path = public as $$
  select public.push_post(token) from public.push_outbox
   where claimed_at is null and kind in ('lead', 'portal', 'reminder') and created_at between now() - interval '55 minutes' and now() - interval '90 seconds' limit 20
$$;

revoke all on function public.push_reminders() from public, anon, authenticated;

do $$
begin
  if to_regnamespace('cron') is not null then perform cron.schedule('push-reminders', '* * * * *', 'select public.push_reminders()'); end if;
end $$;
