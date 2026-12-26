-- שיווק works on WhatsApp only: no separate "to call" list.
update public.crm_prospects set status = 'ready', updated_at = now() where status = 'call';
alter table public.crm_prospects drop constraint if exists crm_prospects_status_check;
alter table public.crm_prospects add constraint crm_prospects_status_check check (status in ('ready', 'sent', 'replied', 'no'));

-- One number in, everything the system knows about that person out: the message, the lead, the client with projects and sites.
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
        'lastNote', (select e.body ->> 'text' from public.site_lead_events e where e.lead_id = l.id and e.kind in ('note', 'contact') order by e.at desc limit 1))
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
revoke all on function public.crm_phone_lookup(text) from public, anon;
grant execute on function public.crm_phone_lookup(text) to authenticated;
