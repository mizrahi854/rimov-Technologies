-- הנכסים והמסמכים של RIMOV: one private shelf with two areas. An asset is something the business owns or pays for
-- (a domain, a subscription, a logo, a skill); a doc is a file, a text or a link kept so it is not forgotten.
create table public.crm_shelf (
  id            uuid primary key default gen_random_uuid(),
  area          text not null check (area in ('asset', 'doc')),
  category      text not null check (char_length(btrim(category)) between 1 and 40),
  title         text not null check (char_length(btrim(title)) between 1 and 160),
  note          text check (char_length(note) <= 100000),
  url           text check (url ~* '^https?://' and char_length(url) <= 2000),
  file_id       uuid references public.crm_files (id) on delete restrict,
  renews_on     date,
  amount_agorot bigint check (amount_agorot > 0),
  currency      text not null default 'ILS' check (currency in ('ILS', 'USD', 'EUR')),
  period        text check (period in ('month', 'year', 'once')),
  pinned        boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  archived_at   timestamptz
);
create index crm_shelf_area on public.crm_shelf (area, created_at desc) where archived_at is null;
alter table public.crm_shelf enable row level security;
revoke all on public.crm_shelf from public, anon, authenticated;

create or replace function public.crm_shelf_json(s public.crm_shelf)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', s.id, 'area', s.area, 'category', s.category, 'title', s.title, 'note', s.note, 'url', s.url,
    'renewsOn', s.renews_on, 'amountAgorot', s.amount_agorot, 'currency', s.currency, 'period', s.period, 'pinned', s.pinned, 'createdAt', s.created_at,
    'file', (select jsonb_build_object('id', f.id, 'name', f.original_name, 'mime', f.mime, 'bytes', f.bytes) from public.crm_files f where f.id = s.file_id and f.state = 'ready'))
$$;

create or replace function public.crm_shelf_list(p_area text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(public.crm_shelf_json(s) order by s.pinned desc, s.created_at desc, s.title)
                   from public.crm_shelf s where s.area = p_area and s.archived_at is null), '[]'::jsonb);
end $$;

-- A field that is not in p_data stays as it was.
create or replace function public.crm_shelf_save(p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v public.crm_shelf; v_file uuid := nullif(p_data ->> 'fileId', '')::uuid;
begin
  perform public.crm_require_owner();
  if v_file is not null and not exists (select 1 from public.crm_files where id = v_file and state = 'ready') then
    raise exception 'file' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.crm_shelf (area, category, title) values (p_data ->> 'area', btrim(coalesce(p_data ->> 'category', '')), btrim(coalesce(p_data ->> 'title', '')))
    returning * into v;
  else
    select * into v from public.crm_shelf where id = p_id for update;
    if v.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  end if;
  update public.crm_shelf s set
    category      = case when p_data ? 'category' then btrim(p_data ->> 'category') else s.category end,
    title         = case when p_data ? 'title' then btrim(p_data ->> 'title') else s.title end,
    note          = case when p_data ? 'note' then nullif(btrim(p_data ->> 'note'), '') else s.note end,
    url           = case when p_data ? 'url' then nullif(btrim(p_data ->> 'url'), '') else s.url end,
    file_id       = case when p_data ? 'fileId' then v_file else s.file_id end,
    renews_on     = case when p_data ? 'renewsOn' then nullif(p_data ->> 'renewsOn', '')::date else s.renews_on end,
    amount_agorot = case when p_data ? 'amountAgorot' then (p_data ->> 'amountAgorot')::bigint else s.amount_agorot end,
    currency      = coalesce(p_data ->> 'currency', s.currency),
    period        = case when p_data ? 'period' then nullif(p_data ->> 'period', '') else s.period end,
    pinned        = coalesce((p_data ->> 'pinned')::boolean, s.pinned),
    archived_at   = case when p_data ? 'archived' then case when (p_data ->> 'archived')::boolean then now() end else s.archived_at end,
    updated_at    = now()
  where s.id = v.id returning * into v;
  return public.crm_shelf_json(v);
end $$;

-- ── Receipts: one charge, one row ──
-- A mail often carries an invoice and a receipt for the same charge: the second file hangs on the first row.
alter table public.crm_expenses
  add column main_id uuid references public.crm_expenses (id) on delete cascade,
  add column category text not null default 'other' check (category in ('subscription', 'domain', 'other'));
create index crm_expenses_main on public.crm_expenses (main_id) where main_id is not null;

create or replace function public.crm_expense_kind(p_vendor text, p_subject text)
returns text language sql immutable set search_path = public as $$
  select case
    when concat_ws(' ', p_vendor, p_subject) ~* '(hostinger|box\.co\.il|namecheap|godaddy|livedns|domain|דומיין)' then 'domain'
    when concat_ws(' ', p_vendor, p_subject) ~* '(anthropic|openai|chatgpt|google play|google one|vercel|supabase|github|animtd|adobe|figma|canva|subscription|מנוי)' then 'subscription'
    else 'other' end
$$;
update public.crm_expenses set category = public.crm_expense_kind(vendor, subject);
with g as (
  select id, first_value(id) over (partition by split_part(source_key, ':', 1) order by (status = 'approved') desc, (status = 'pending') desc, source_key) as main
  from public.crm_expenses where source_key not like 'manual:%')
update public.crm_expenses e set main_id = g.main from g where g.id = e.id and g.main <> e.id;

create or replace function public.crm_expense_json(e public.crm_expenses)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', e.id, 'vendor', e.vendor, 'subject', e.subject, 'issuedOn', e.issued_on, 'amountAgorot', e.amount_agorot,
    'currency', e.currency, 'status', e.status, 'category', e.category, 'fileName', e.file_name, 'hasFile', e.content is not null,
    'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.file_name) order by f.source_key)
                       from public.crm_expenses f where (f.id = e.id or f.main_id = e.id) and f.content is not null), '[]'::jsonb))
$$;

create or replace function public.crm_expenses()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return jsonb_build_object(
    'items', coalesce((select jsonb_agg(public.crm_expense_json(e) order by e.issued_on desc, e.created_at desc)
                       from public.crm_expenses e where e.status <> 'ignored' and e.main_id is null), '[]'::jsonb),
    'connectedAt', (select created_at from public.crm_expense_token),
    'lastSyncAt', (select last_used_at from public.crm_expense_token));
end $$;

create or replace function public.crm_expense_save(p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v public.crm_expenses;
begin
  perform public.crm_require_owner();
  update public.crm_expenses e set
    vendor        = case when p_data ? 'vendor' then btrim(p_data ->> 'vendor') else e.vendor end,
    issued_on     = case when p_data ? 'issuedOn' then (p_data ->> 'issuedOn')::date else e.issued_on end,
    amount_agorot = case when p_data ? 'amountAgorot' then (p_data ->> 'amountAgorot')::bigint else e.amount_agorot end,
    currency      = coalesce(p_data ->> 'currency', e.currency),
    category      = coalesce(p_data ->> 'category', e.category),
    status        = coalesce(p_data ->> 'status', e.status)
  where e.id = p_id returning * into v;
  if v.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return public.crm_expense_json(v);
end $$;

create or replace function public.crm_expense_add(p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v public.crm_expenses;
begin
  perform public.crm_require_owner();
  insert into public.crm_expenses (source_key, vendor, issued_on, amount_agorot, currency, status, category)
  values ('manual:' || gen_random_uuid(), btrim(coalesce(p_data ->> 'vendor', '')), (p_data ->> 'issuedOn')::date,
          (p_data ->> 'amountAgorot')::bigint, coalesce(p_data ->> 'currency', 'ILS'), 'approved',
          coalesce(p_data ->> 'category', public.crm_expense_kind(p_data ->> 'vendor', null)))
  returning * into v;
  return public.crm_expense_json(v);
end $$;

-- Known already: only what was missing (the file, the amount) is filled in. What the owner decided is never touched.
create or replace function public.crm_expense_ingest(p_token text, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid; v_main uuid; v_key text := p_data ->> 'key';
begin
  update public.crm_expense_token set last_used_at = now()
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
  if not found then return jsonb_build_object('status', 'unauthorized'); end if;
  if (select count(*) from public.crm_expenses where created_at > now() - interval '1 hour') >= 300 then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  select id into v_main from public.crm_expenses
   where split_part(source_key, ':', 1) = split_part(v_key, ':', 1) and source_key <> v_key and source_key not like 'manual:%' and main_id is null limit 1;
  insert into public.crm_expenses (source_key, vendor, subject, issued_on, amount_agorot, currency, file_name, mime, content, category, main_id)
  values (v_key, left(btrim(p_data ->> 'vendor'), 160), left(p_data ->> 'subject', 300), (p_data ->> 'date')::date,
          (p_data ->> 'amountAgorot')::bigint, coalesce(p_data ->> 'currency', 'ILS'), left(p_data ->> 'fileName', 200),
          p_data ->> 'mime', decode(p_data ->> 'base64', 'base64'), public.crm_expense_kind(p_data ->> 'vendor', p_data ->> 'subject'), v_main)
  on conflict (source_key) do nothing returning id into v_id;
  if v_id is null then
    update public.crm_expenses e set content = decode(p_data ->> 'base64', 'base64'), mime = p_data ->> 'mime', file_name = left(p_data ->> 'fileName', 200),
      currency = case when e.amount_agorot is null then coalesce(p_data ->> 'currency', e.currency) else e.currency end,
      amount_agorot = coalesce(e.amount_agorot, (p_data ->> 'amountAgorot')::bigint)
    where e.source_key = v_key and e.content is null;
  end if;
  return jsonb_build_object('status', case when v_id is null then 'exists' else 'created' end);
end $$;

revoke all on function public.crm_shelf_json(public.crm_shelf), public.crm_expense_kind(text, text) from public, anon, authenticated;
revoke all on function public.crm_shelf_list(text), public.crm_shelf_save(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.crm_shelf_list(text), public.crm_shelf_save(uuid, jsonb) to authenticated;
