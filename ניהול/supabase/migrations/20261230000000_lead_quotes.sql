-- A price quote for a lead: prepared from what is known, finished by the owner, opened by the customer from a link.
alter table public.site_leads drop constraint if exists site_leads_status_check;
alter table public.site_leads add constraint site_leads_status_check
  check (status in ('new', 'contacted', 'thinking', 'waiting', 'discovery', 'quoting', 'proposal', 'won', 'irrelevant'));

create table public.crm_quotes (
  lead_id       uuid primary key references public.site_leads (id) on delete cascade,
  token         text not null unique default replace(gen_random_uuid()::text, '-', ''),
  data          jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 40000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  published_at  timestamptz,
  sent_at       timestamptz,
  first_seen_at timestamptz,
  last_seen_at  timestamptz
);
alter table public.crm_quotes enable row level security;
revoke all on public.crm_quotes from public, anon, authenticated;

create or replace function public.crm_quote_json(q public.crm_quotes)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('token', q.token, 'data', q.data, 'updatedAt', q.updated_at, 'publishedAt', q.published_at, 'sentAt', q.sent_at,
    'firstSeenAt', q.first_seen_at, 'lastSeenAt', q.last_seen_at)
$$;

-- The lead with everything the draft is made from, and the quote if there is one.
create or replace function public.crm_quote_get(p_lead uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare l public.site_leads;
begin
  perform public.crm_require_owner();
  select * into l from public.site_leads where id = p_lead;
  if l.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('lead', public.site_lead_json(l),
    'prospect', (select public.crm_prospect_json(p) from public.crm_prospects p where p.lead_id = p_lead limit 1),
    'quote', (select public.crm_quote_json(q) from public.crm_quotes q where q.lead_id = p_lead));
end $$;

-- p_new = the prepared draft: kept only if there is no quote yet, and the lead moves to "הכנת הצעת מחיר".
create or replace function public.crm_quote_save(p_lead uuid, p_data jsonb, p_new boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v text; q public.crm_quotes;
begin
  perform public.crm_require_owner();
  select status into v from public.site_leads where id = p_lead for update;
  if v is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_new then
    insert into public.crm_quotes (lead_id, data) values (p_lead, p_data) on conflict (lead_id) do nothing;
    if v not in ('quoting', 'proposal', 'won') then perform public.site_lead_update(p_lead, '{"status":"quoting"}'::jsonb); end if;
  else
    update public.crm_quotes set data = p_data, updated_at = now() where lead_id = p_lead;
    if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  end if;
  select * into q from public.crm_quotes where lead_id = p_lead;
  return public.crm_quote_json(q);
end $$;

-- Two steps: the link starts to work when the chat opens; "sent" is what the owner says after sending.
create or replace function public.crm_quote_send(p_lead uuid, p_sent boolean)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare q public.crm_quotes; v text;
begin
  perform public.crm_require_owner();
  select * into q from public.crm_quotes where lead_id = p_lead for update;
  if q.lead_id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if coalesce((q.data ->> 'price')::bigint, 0) <= 0 then raise exception 'price' using errcode = '22023', hint = 'price'; end if;
  update public.crm_quotes set published_at = coalesce(published_at, now()), sent_at = case when p_sent then now() else sent_at end
   where lead_id = p_lead returning * into q;
  if p_sent then
    insert into public.site_lead_events (lead_id, actor_email, kind, body)
    values (p_lead, public.site_email(), 'contact', jsonb_build_object('text', 'נשלחה הצעת מחיר: ₪' || trim(to_char((q.data ->> 'price')::bigint / 100, 'FM999,999,999')), 'auto', true));
    select status into v from public.site_leads where id = p_lead;
    if v not in ('proposal', 'won') then perform public.site_lead_update(p_lead, '{"status":"proposal"}'::jsonb); end if;
  end if;
  return public.crm_quote_json(q);
end $$;

create or replace function public.crm_quote_public_get(p_token text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('data', q.data, 'at', coalesce(q.sent_at, q.published_at)) from public.crm_quotes q where q.token = p_token and q.published_at is not null
$$;

create or replace function public.crm_quote_public_seen(p_token text)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' or not public.site_rate_hit('quote:' || left(p_token, 12), 20) then return; end if;
  update public.crm_quotes set first_seen_at = coalesce(first_seen_at, now()), last_seen_at = now() where token = p_token and published_at is not null;
end $$;

create or replace function public.crm_leads()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(public.site_lead_json(l) || jsonb_build_object(
      'clientId', (select k.client_id from public.crm_lead_links k where k.lead_source_id = l.id),
      'quote', (select public.crm_quote_json(q) from public.crm_quotes q where q.lead_id = l.id),
      'prospectId', (select p.id from public.crm_prospects p where p.lead_id = l.id limit 1),
      'prospect', (select public.crm_prospect_json(p) from public.crm_prospects p where p.lead_id = l.id limit 1),
      'lastNote', (select jsonb_build_object('text', e.body ->> 'text', 'at', e.at, 'kind', e.kind) from public.site_lead_events e
                    where e.lead_id = l.id and e.kind in ('note', 'contact') and not e.body ? 'auto' order by e.at desc limit 1))
    order by l.next_action_at nulls last, l.created_at desc)
    from (select * from public.site_leads order by created_at desc limit 500) l), '[]'::jsonb);
end $$;

revoke all on function public.crm_quote_json(public.crm_quotes) from public, anon, authenticated;
revoke all on function public.crm_quote_get(uuid), public.crm_quote_save(uuid, jsonb, boolean), public.crm_quote_send(uuid, boolean),
  public.crm_quote_public_get(text), public.crm_quote_public_seen(text) from public, anon;
grant execute on function public.crm_quote_get(uuid), public.crm_quote_save(uuid, jsonb, boolean), public.crm_quote_send(uuid, boolean) to authenticated;
grant execute on function public.crm_quote_public_get(text), public.crm_quote_public_seen(text) to anon, authenticated;
