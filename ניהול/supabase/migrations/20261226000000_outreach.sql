-- שיווק: businesses the owner wants to write to on WhatsApp, each with its own text.
-- The system never sends. It opens the chat with the text, the owner presses send and tells it what happened.
create table public.crm_prospects (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 120),
  phone      text not null check (char_length(phone) <= 40),
  phone_key  text not null unique check (phone_key ~ '^[0-9]{8,15}$'),
  kind       text not null default 'business' check (kind in ('business', 'partner')),
  category   text check (char_length(category) <= 80),
  city       text check (char_length(city) <= 80),
  website    text check (char_length(website) <= 400),
  issue      text check (char_length(issue) <= 200),
  note       text check (char_length(note) <= 2000),
  message    text not null default '' check (char_length(message) <= 3000),
  status     text not null default 'ready' check (status in ('ready', 'call', 'sent', 'replied', 'no')),
  reply      text check (char_length(reply) <= 2000),
  sent_at    timestamptz,
  replied_at timestamptz,
  lead_id    uuid references public.site_leads (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index crm_prospects_lead on public.crm_prospects (lead_id);
alter table public.crm_prospects enable row level security;
revoke all on public.crm_prospects from public, anon, authenticated;

-- 050-1234567, +972 50 123 4567 and 0097250… are the same number.
create or replace function public.crm_phone_key(p text)
returns text language sql immutable set search_path = public as $$
  select case when d like '00%' then substr(d, 3) when d like '0%' then '972' || substr(d, 2) else d end
  from (select regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') d) x
$$;

create or replace function public.crm_prospect_json(p public.crm_prospects)
returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'phone', p.phone, 'kind', p.kind, 'category', p.category, 'city', p.city,
    'website', p.website, 'issue', p.issue, 'note', p.note, 'message', p.message, 'status', p.status, 'reply', p.reply,
    'sentAt', p.sent_at, 'repliedAt', p.replied_at, 'leadId', p.lead_id, 'createdAt', p.created_at)
$$;

create or replace function public.crm_prospects()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(public.crm_prospect_json(p) order by p.created_at desc, p.name) from public.crm_prospects p), '[]'::jsonb);
end $$;

-- p_id null = a new business. Only the keys that were sent are changed.
create or replace function public.crm_prospect_save(p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v public.crm_prospects; v_key text := public.crm_phone_key(p_data ->> 'phone');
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
  end if;
  return public.crm_prospect_json(v);
end $$;

create or replace function public.crm_prospect_status(p_id uuid, p_status text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v public.crm_prospects;
begin
  perform public.crm_require_owner();
  update public.crm_prospects p set status = p_status, updated_at = now(),
    sent_at    = case when p_status in ('ready', 'call') then null when p_status = 'sent' then now() else p.sent_at end,
    replied_at = case when p_status = 'replied' then coalesce(p.replied_at, now()) when p_status in ('ready', 'call', 'sent') then null else p.replied_at end
  where p.id = p_id returning * into v;
  if v.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return public.crm_prospect_json(v);
end $$;

-- Someone answered and is interested: open a lead once, with what they wrote.
create or replace function public.crm_prospect_lead(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v public.crm_prospects; v_lead jsonb;
begin
  perform public.crm_require_owner();
  select * into v from public.crm_prospects where id = p_id for update;
  if v.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if v.lead_id is null then
    v_lead := public.site_lead_create(jsonb_build_object('businessName', v.name, 'phone', v.phone, 'message', coalesce(v.reply, v.issue, ''),
      'industry', v.category, 'sourceDetail', 'שיווק בוואטסאפ'));
    update public.crm_prospects set lead_id = (v_lead ->> 'id')::uuid, status = 'replied', replied_at = coalesce(replied_at, now()), updated_at = now()
     where id = p_id returning * into v;
    perform public.site_lead_update(v.lead_id, '{"status":"contacted"}'::jsonb);
  end if;
  return public.crm_prospect_json(v);
end $$;

create or replace function public.crm_prospect_delete(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  delete from public.crm_prospects where id = p_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('deleted', true);
end $$;

revoke all on function public.crm_phone_key(text), public.crm_prospect_json(public.crm_prospects) from public, anon, authenticated;
revoke all on function public.crm_prospects(), public.crm_prospect_save(uuid, jsonb), public.crm_prospect_status(uuid, text),
  public.crm_prospect_lead(uuid), public.crm_prospect_delete(uuid) from public, anon;
grant execute on function public.crm_prospects(), public.crm_prospect_save(uuid, jsonb), public.crm_prospect_status(uuid, text),
  public.crm_prospect_lead(uuid), public.crm_prospect_delete(uuid) to authenticated;
