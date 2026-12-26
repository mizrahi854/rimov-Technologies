-- Everyone who got a message from שיווק is a lead in the CRM, with the details and the message itself. Leads can be moved and deleted, one or many.

-- The message as an entry in the lead's history. 'auto' = written by the system, not a summary of a call.
create or replace function public.crm_prospect_log(p_id uuid)
returns void language sql volatile security definer set search_path = public as $$
  insert into public.site_lead_events (lead_id, at, actor_email, kind, body)
  select p.lead_id, coalesce(p.sent_at, now()), public.site_email(), 'contact',
         jsonb_build_object('text', left('הודעה בוואטסאפ:' || chr(10) || coalesce(nullif(p.message, ''), 'הנוסח לא נשמר'), 4000), 'auto', true)
    from public.crm_prospects p where p.id = p_id and p.lead_id is not null
$$;

-- Connects to a lead with the same phone, or opens one. The status in שיווק stays as it is.
create or replace function public.crm_prospect_open_lead(p_id uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v public.crm_prospects; v_lead uuid;
begin
  select * into v from public.crm_prospects where id = p_id for update;
  if v.id is null or v.lead_id is not null then return; end if;
  v_lead := public.crm_lead_by_phone(v.phone_key);
  if v_lead is null then
    insert into public.site_leads (created_at, source, source_detail, business_name, phone, message, industry, owner_id, status, first_reply_at)
    values (coalesce(v.sent_at, now()), 'manual', 'שיווק בוואטסאפ', v.name, v.phone, v.reply, v.category, auth.uid(), 'contacted', coalesce(v.sent_at, now()))
    returning id into v_lead;
    insert into public.site_lead_events (lead_id, at, actor_email, kind, body)
    values (v_lead, coalesce(v.sent_at, now()), public.site_email(), 'created', jsonb_build_object('source', 'manual'));
  end if;
  update public.crm_prospects set lead_id = v_lead, status = v.status, replied_at = v.replied_at where id = p_id;
end $$;

-- Opened by a message and nothing was done with it since.
create or replace function public.crm_prospect_untouched(l public.site_leads)
returns boolean language sql stable security definer set search_path = public as $$
  select l.source = 'manual' and l.source_detail = 'שיווק בוואטסאפ' and l.status = 'contacted' and l.temp is null and l.next_action_at is null
    and not exists (select 1 from public.crm_lead_links k where k.lead_source_id = l.id)
    and not exists (select 1 from public.site_lead_events e where e.lead_id = l.id and e.kind <> 'created' and not e.body ? 'auto')
$$;

create or replace function public.crm_prospect_status(p_id uuid, p_status text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v public.crm_prospects; l public.site_leads;
begin
  perform public.crm_require_owner();
  update public.crm_prospects p set status = p_status, updated_at = now(),
    sent_at    = case when p_status = 'ready' then null when p_status = 'sent' then now() else p.sent_at end,
    replied_at = case when p_status = 'replied' then coalesce(p.replied_at, now()) when p_status in ('ready', 'sent') then null else p.replied_at end
  where p.id = p_id returning * into v;
  if v.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_status in ('sent', 'replied') then
    perform public.crm_prospect_open_lead(p_id);
    if p_status = 'sent' then perform public.crm_prospect_log(p_id); end if;
  end if;
  select x.* into l from public.crm_prospects p join public.site_leads x on x.id = p.lead_id where p.id = p_id;
  if l.id is not null then
    if p_status = 'no' and l.status not in ('irrelevant', 'won') then
      perform public.site_lead_update(l.id, '{"status":"irrelevant"}'::jsonb);
    elsif p_status = 'replied' and l.status in ('contacted', 'irrelevant') then
      perform public.site_lead_update(l.id, '{"status":"discovery"}'::jsonb);
    elsif p_status <> 'no' and l.status = 'irrelevant' then
      perform public.site_lead_update(l.id, '{"status":"contacted"}'::jsonb);
    elsif p_status = 'ready' and public.crm_prospect_untouched(l) then
      -- "נשלח" was a mistake: the lead it opened goes too, unless someone already worked on it.
      delete from public.site_leads where id = l.id;
    end if;
    -- The trigger on the lead may have moved the business; what was asked for here wins.
    update public.crm_prospects set status = v.status, sent_at = v.sent_at, replied_at = v.replied_at where id = p_id;
  end if;
  select * into v from public.crm_prospects where id = p_id;
  return public.crm_prospect_json(v);
end $$;

create or replace function public.crm_prospect_lead(p_id uuid)
returns jsonb language sql volatile security definer set search_path = public as $$ select public.crm_prospect_status(p_id, 'replied') $$;

create or replace function public.crm_prospect_save(p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v public.crm_prospects; v_key text := public.crm_phone_key(p_data ->> 'phone'); v_lead uuid;
begin
  perform public.crm_require_owner();
  if (p_id is null or p_data ? 'phone') and v_key !~ '^[0-9]{8,15}$' then
    raise exception 'phone' using errcode = '22023', hint = 'phone';
  end if;
  if p_id is null then
    insert into public.crm_prospects (name, phone, phone_key, kind, category, city, website, issue, note, message)
    values (btrim(coalesce(p_data ->> 'name', '')), btrim(p_data ->> 'phone'), v_key, coalesce(nullif(p_data ->> 'kind', ''), 'business'),
            nullif(btrim(p_data ->> 'category'), ''), nullif(btrim(p_data ->> 'city'), ''), nullif(btrim(p_data ->> 'website'), ''),
            nullif(btrim(p_data ->> 'issue'), ''), nullif(btrim(p_data ->> 'note'), ''), coalesce(p_data ->> 'message', ''))
    returning * into v;
    -- Already in the CRM: connect to that lead instead of treating them as a stranger.
    v_lead := public.crm_lead_by_phone(v_key);
    if v_lead is not null then
      update public.crm_prospects set lead_id = v_lead, status = case when (select status from public.site_leads where id = v_lead) = 'irrelevant' then 'no' else 'replied' end
       where id = v.id returning * into v;
    end if;
  else
    update public.crm_prospects p set
      name     = case when p_data ? 'name' then btrim(p_data ->> 'name') else p.name end,
      phone    = case when p_data ? 'phone' then btrim(p_data ->> 'phone') else p.phone end,
      phone_key = case when p_data ? 'phone' then v_key else p.phone_key end,
      kind     = coalesce(nullif(p_data ->> 'kind', ''), p.kind),
      category = case when p_data ? 'category' then nullif(btrim(p_data ->> 'category'), '') else p.category end,
      city     = case when p_data ? 'city' then nullif(btrim(p_data ->> 'city'), '') else p.city end,
      website  = case when p_data ? 'website' then nullif(btrim(p_data ->> 'website'), '') else p.website end,
      issue    = case when p_data ? 'issue' then nullif(btrim(p_data ->> 'issue'), '') else p.issue end,
      note     = case when p_data ? 'note' then nullif(btrim(p_data ->> 'note'), '') else p.note end,
      message  = coalesce(p_data ->> 'message', p.message),
      reply    = case when p_data ? 'reply' then nullif(btrim(p_data ->> 'reply'), '') else p.reply end,
      updated_at = now()
    where p.id = p_id returning * into v;
    if v.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
    -- The lead that was opened from here carries the same details.
    update public.site_leads l set business_name = v.name, phone = v.phone, industry = v.category, message = coalesce(v.reply, l.message), updated_at = now()
     where l.id = v.lead_id and l.source = 'manual' and l.source_detail = 'שיווק בוואטסאפ'
       and (l.business_name, l.phone, l.industry, l.message) is distinct from (v.name, v.phone, v.category, coalesce(v.reply, l.message));
  end if;
  return public.crm_prospect_json(v);
end $$;

create or replace function public.crm_prospect_sync()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    if tg_op = 'INSERT' or new.phone is distinct from old.phone then
      update public.crm_prospects set lead_id = new.id, updated_at = now(), replied_at = coalesce(replied_at, now()),
        status = case when new.status = 'irrelevant' then 'no' else 'replied' end
       where lead_id is null and phone_key = public.crm_phone_key(new.phone);
    end if;
    if tg_op = 'UPDATE' and new.status is distinct from old.status then
      if new.status = 'irrelevant' then
        update public.crm_prospects set status = 'no', updated_at = now() where lead_id = new.id and status <> 'no';
      elsif new.status in ('new', 'contacted') then
        update public.crm_prospects set status = case when replied_at is null and sent_at is not null then 'sent' else 'replied' end, updated_at = now()
         where lead_id = new.id and status = 'no';
      else
        -- In talks, got an offer, closed: they answered, so no reminder to someone who is already talking.
        update public.crm_prospects set status = 'replied', replied_at = coalesce(replied_at, now()), updated_at = now()
         where lead_id = new.id and status in ('sent', 'no');
      end if;
    end if;
  exception when others then raise warning 'crm_prospect_sync: %', sqlerrm;
  end;
  return null;
end $$;

create or replace function public.crm_leads()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(public.site_lead_json(l) || jsonb_build_object(
      'clientId', (select k.client_id from public.crm_lead_links k where k.lead_source_id = l.id),
      'prospectId', (select p.id from public.crm_prospects p where p.lead_id = l.id limit 1),
      'prospect', (select public.crm_prospect_json(p) from public.crm_prospects p where p.lead_id = l.id limit 1),
      'lastNote', (select jsonb_build_object('text', e.body ->> 'text', 'at', e.at, 'kind', e.kind) from public.site_lead_events e
                    where e.lead_id = l.id and e.kind in ('note', 'contact') and not e.body ? 'auto' order by e.at desc limit 1))
    order by l.next_action_at nulls last, l.created_at desc)
    from (select * from public.site_leads order by created_at desc limit 500) l), '[]'::jsonb);
end $$;

create or replace function public.crm_phone_lookup(p_phone text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare k text := public.crm_phone_key(p_phone);
begin
  perform public.crm_require_owner();
  if k !~ '^[0-9]{8,15}$' then raise exception 'phone' using errcode = '22023', hint = 'phone'; end if;
  return jsonb_build_object(
    'prospect', (select public.crm_prospect_json(p) from public.crm_prospects p where p.phone_key = k),
    'leads', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', coalesce(l.contact_name, l.business_name), 'business', l.business_name, 'status', l.status,
        'message', l.message, 'createdAt', l.created_at, 'nextAction', l.next_action, 'nextActionAt', l.next_action_at,
        'lastNote', (select e.body ->> 'text' from public.site_lead_events e where e.lead_id = l.id and e.kind in ('note', 'contact') and not e.body ? 'auto' order by e.at desc limit 1))
        order by l.created_at desc) from public.site_leads l where l.phone is not null and public.crm_phone_key(l.phone) = k), '[]'::jsonb),
    'clients', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'status', c.status,
        'projects', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'title', j.title, 'status', j.status, 'dueOn', j.due_on) order by j.created_at desc)
          from public.crm_projects j where j.client_id = c.id and j.archived_at is null), '[]'::jsonb),
        'sites', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'url', s.public_url, 'health', s.health) order by s.created_at desc)
          from public.crm_sites s where s.client_id = c.id and s.lifecycle <> 'archived'), '[]'::jsonb)) order by c.created_at desc)
      from public.crm_clients c where c.archived_at is null and (
        exists (select 1 from public.crm_contacts t where t.client_id = c.id and t.archived_at is null and k in (public.crm_phone_key(t.phone_e164), public.crm_phone_key(t.phone_display)))
        or exists (select 1 from public.crm_lead_links x join public.site_leads l on l.id = x.lead_source_id where x.client_id = c.id and public.crm_phone_key(l.phone) = k))), '[]'::jsonb));
end $$;

-- The menu no longer counts answers without a lead: every answer is in the CRM.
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

-- One or many at once. A lead that became a client is part of the client file and is left alone; the answer says how many.
create or replace function public.crm_leads_status(p_ids uuid[], p_status text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid; n integer := 0;
begin
  perform public.crm_require_owner();
  if p_status is null or p_status = 'won' or coalesce(array_length(p_ids, 1), 0) not between 1 and 500 then raise exception 'invalid' using errcode = '22023'; end if;
  for v_id in select l.id from public.site_leads l where l.id = any (p_ids) and not exists (select 1 from public.crm_lead_links k where k.lead_source_id = l.id) loop
    perform public.site_lead_update(v_id, jsonb_build_object('status', p_status));
    n := n + 1;
  end loop;
  return jsonb_build_object('done', n, 'kept', (select count(*) from public.site_leads where id = any (p_ids)) - n);
end $$;

create or replace function public.crm_leads_delete(p_ids uuid[])
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid; n integer := 0;
begin
  perform public.crm_require_owner();
  if coalesce(array_length(p_ids, 1), 0) not between 1 and 500 then raise exception 'invalid' using errcode = '22023'; end if;
  for v_id in select l.id from public.site_leads l where l.id = any (p_ids) and not exists (select 1 from public.crm_lead_links k where k.lead_source_id = l.id) loop
    perform public.site_lead_delete(v_id);
    n := n + 1;
  end loop;
  return jsonb_build_object('done', n, 'kept', (select count(*) from public.site_leads where id = any (p_ids)));
end $$;

revoke all on function public.crm_prospect_log(uuid), public.crm_prospect_open_lead(uuid), public.crm_prospect_untouched(public.site_leads) from public, anon, authenticated;
revoke all on function public.crm_leads_status(uuid[], text), public.crm_leads_delete(uuid[]) from public, anon;
grant execute on function public.crm_leads_status(uuid[], text), public.crm_leads_delete(uuid[]) to authenticated;

-- Everyone who already got a message. Those who answered go to "בשיחות".
do $$
declare p record;
begin
  for p in select id, status from public.crm_prospects where sent_at is not null and lead_id is null and status in ('sent', 'replied') order by sent_at loop
    perform public.crm_prospect_open_lead(p.id);
    perform public.crm_prospect_log(p.id);
    if p.status = 'replied' then
      update public.site_leads l set status = 'discovery' from public.crm_prospects x where x.id = p.id and l.id = x.lead_id and l.status = 'contacted';
    end if;
  end loop;
end $$;
