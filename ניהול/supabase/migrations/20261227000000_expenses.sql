-- הוצאות: invoices the business received. A script in the owner's own Gmail sends each attachment here with a
-- personal token; nothing is counted until the owner approves it. The system never reads the mailbox itself.
create table public.crm_expenses (
  id            uuid primary key default gen_random_uuid(),
  source_key    text not null unique check (char_length(source_key) between 1 and 200),
  vendor        text not null check (char_length(btrim(vendor)) between 1 and 160),
  subject       text check (char_length(subject) <= 300),
  issued_on     date not null,
  amount_agorot bigint check (amount_agorot > 0),
  currency      text not null default 'ILS' check (currency in ('ILS', 'USD', 'EUR')),
  status        text not null default 'pending' check (status in ('pending', 'approved', 'ignored')),
  file_name     text check (char_length(file_name) <= 200),
  mime          text check (mime in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  content       bytea check (octet_length(content) <= 3145728),
  created_at    timestamptz not null default now()
);
create index crm_expenses_date on public.crm_expenses (issued_on desc);

-- One token at a time; only its hash is kept.
create table public.crm_expense_token (
  singleton    boolean primary key default true check (singleton),
  token_hash   text not null,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz
);
alter table public.crm_expenses enable row level security;
alter table public.crm_expense_token enable row level security;
revoke all on public.crm_expenses, public.crm_expense_token from public, anon, authenticated;

create or replace function public.crm_expense_json(e public.crm_expenses)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', e.id, 'vendor', e.vendor, 'subject', e.subject, 'issuedOn', e.issued_on, 'amountAgorot', e.amount_agorot,
    'currency', e.currency, 'status', e.status, 'fileName', e.file_name, 'hasFile', e.content is not null)
$$;

create or replace function public.crm_expenses()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return jsonb_build_object(
    'items', coalesce((select jsonb_agg(public.crm_expense_json(e) order by e.issued_on desc, e.created_at desc)
                       from public.crm_expenses e where e.status <> 'ignored'), '[]'::jsonb),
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
    status        = coalesce(p_data ->> 'status', e.status)
  where e.id = p_id returning * into v;
  if v.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return public.crm_expense_json(v);
end $$;

create or replace function public.crm_expense_file(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v public.crm_expenses;
begin
  perform public.crm_require_owner();
  select * into v from public.crm_expenses where id = p_id and content is not null;
  if v.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('name', v.file_name, 'mime', v.mime, 'base64', encode(v.content, 'base64'));
end $$;

-- A new token replaces the old one, so a lost script stops working.
create or replace function public.crm_expense_token_set(p_token text)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  if char_length(coalesce(p_token, '')) < 32 then raise exception 'token' using errcode = '22023'; end if;
  insert into public.crm_expense_token (token_hash) values (encode(sha256(convert_to(p_token, 'UTF8')), 'hex'))
  on conflict (singleton) do update set token_hash = excluded.token_hash, created_at = now(), last_used_at = null;
end $$;

create or replace function public.crm_expense_ingest(p_token text, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid;
begin
  update public.crm_expense_token set last_used_at = now()
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
  if not found then return jsonb_build_object('status', 'unauthorized'); end if;
  if (select count(*) from public.crm_expenses where created_at > now() - interval '1 hour') >= 300 then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  insert into public.crm_expenses (source_key, vendor, subject, issued_on, amount_agorot, currency, file_name, mime, content)
  values (p_data ->> 'key', left(btrim(p_data ->> 'vendor'), 160), left(p_data ->> 'subject', 300), (p_data ->> 'date')::date,
          (p_data ->> 'amountAgorot')::bigint, coalesce(p_data ->> 'currency', 'ILS'), left(p_data ->> 'fileName', 200),
          p_data ->> 'mime', decode(p_data ->> 'base64', 'base64'))
  on conflict (source_key) do nothing returning id into v_id;
  return jsonb_build_object('status', case when v_id is null then 'exists' else 'created' end);
end $$;

revoke all on function public.crm_expense_json(public.crm_expenses) from public, anon, authenticated;
revoke all on function public.crm_expenses(), public.crm_expense_save(uuid, jsonb), public.crm_expense_file(uuid),
  public.crm_expense_token_set(text), public.crm_expense_ingest(text, jsonb) from public, anon, authenticated;
grant execute on function public.crm_expenses(), public.crm_expense_save(uuid, jsonb), public.crm_expense_file(uuid),
  public.crm_expense_token_set(text) to authenticated;
grant execute on function public.crm_expense_ingest(text, jsonb) to anon, authenticated;
