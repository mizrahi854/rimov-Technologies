-- כספים: one picture of the money. Income the owner types in (not tied to a charge), payment details on expenses,
-- a monthly target, and one ledger function the dashboard is drawn from.
-- נכסים: a font library.

alter table public.crm_business_profile add column monthly_goal_agorot bigint check (monthly_goal_agorot > 0);

-- Income with no charge behind it. The same row moves צפוי → סוכם → התקבל, so it is never counted twice.
create table public.crm_incomes (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (char_length(btrim(title)) between 1 and 160),
  amount_agorot bigint not null check (amount_agorot > 0),
  happened_on   date,
  status        text not null check (status in ('expected', 'agreed', 'received')),
  category      text not null default 'other' check (category in ('site', 'system', 'care', 'promo', 'other')),
  method        text check (method in ('transfer', 'bit', 'paybox', 'cash', 'check', 'card', 'other')),
  note          text check (char_length(note) <= 1000),
  client_id     uuid references public.crm_clients (id) on delete set null,
  project_id    uuid references public.crm_projects (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  archived_at   timestamptz
);
alter table public.crm_incomes enable row level security;
revoke all on public.crm_incomes from public, anon, authenticated;

alter table public.crm_charges add column income_category text check (income_category in ('site', 'system', 'care', 'promo', 'other'));

alter table public.crm_expenses
  add column method text check (method in ('transfer', 'bit', 'paybox', 'cash', 'check', 'card', 'other')),
  add column note text check (char_length(note) <= 1000),
  add column client_id uuid references public.crm_clients (id) on delete set null,
  add column project_id uuid references public.crm_projects (id) on delete set null;

create or replace function public.crm_expense_json(e public.crm_expenses)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', e.id, 'vendor', e.vendor, 'subject', e.subject, 'issuedOn', e.issued_on, 'amountAgorot', e.amount_agorot,
    'currency', e.currency, 'status', e.status, 'category', e.category, 'fileName', e.file_name, 'hasFile', e.content is not null,
    'method', e.method, 'note', e.note, 'clientId', e.client_id, 'projectId', e.project_id,
    'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.file_name) order by f.source_key)
                       from public.crm_expenses f where (f.id = e.id or f.main_id = e.id) and f.content is not null), '[]'::jsonb))
$$;

-- The details the two expense forms share; a key that is absent stays as it was.
create or replace function public.crm_expense_details(p_id uuid, p_data jsonb)
returns public.crm_expenses language sql volatile security definer set search_path = public as $$
  update public.crm_expenses e set
    method     = case when p_data ? 'method' then nullif(p_data ->> 'method', '') else e.method end,
    note       = case when p_data ? 'note' then nullif(btrim(p_data ->> 'note'), '') else e.note end,
    client_id  = case when p_data ? 'clientId' then nullif(p_data ->> 'clientId', '')::uuid else e.client_id end,
    project_id = case when p_data ? 'projectId' then nullif(p_data ->> 'projectId', '')::uuid else e.project_id end
  where e.id = p_id returning *
$$;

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
  v := public.crm_expense_details(v.id, p_data);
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
  v := public.crm_expense_details(v.id, p_data);
  return public.crm_expense_json(v);
end $$;

-- p_data: title, amountAgorot, date, status, category, method, note, clientId, projectId, archived
create or replace function public.crm_income_save(p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid := p_id;
begin
  perform public.crm_require_owner();
  if v_id is null then
    insert into public.crm_incomes (title, amount_agorot, status)
    values (btrim(coalesce(p_data ->> 'title', '')), (p_data ->> 'amountAgorot')::bigint, coalesce(p_data ->> 'status', 'received'))
    returning id into v_id;
  end if;
  update public.crm_incomes i set
    title         = case when p_data ? 'title' then btrim(p_data ->> 'title') else i.title end,
    amount_agorot = case when p_data ? 'amountAgorot' then (p_data ->> 'amountAgorot')::bigint else i.amount_agorot end,
    happened_on   = case when p_data ? 'date' then nullif(p_data ->> 'date', '')::date else i.happened_on end,
    status        = coalesce(p_data ->> 'status', i.status),
    category      = coalesce(p_data ->> 'category', i.category),
    method        = case when p_data ? 'method' then nullif(p_data ->> 'method', '') else i.method end,
    note          = case when p_data ? 'note' then nullif(btrim(p_data ->> 'note'), '') else i.note end,
    client_id     = case when p_data ? 'clientId' then nullif(p_data ->> 'clientId', '')::uuid else i.client_id end,
    project_id    = case when p_data ? 'projectId' then nullif(p_data ->> 'projectId', '')::uuid else i.project_id end,
    archived_at   = case when coalesce((p_data ->> 'archived')::boolean, false) then now() else i.archived_at end,
    updated_at    = now()
  where i.id = v_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('id', v_id);
end $$;

-- A charge's amount and payments are locked; only what it is counted as can be changed here.
create or replace function public.crm_charge_tag(p_id uuid, p_category text, p_project uuid)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  update public.crm_charges c set income_category = nullif(p_category, ''), project_id = p_project
   where c.id = p_id and (p_project is null or exists (select 1 from public.crm_projects p where p.id = p_project and p.client_id = c.client_id));
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('id', p_id);
end $$;

create or replace function public.crm_finance_goal(p_agorot bigint)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  update public.crm_business_profile set monthly_goal_agorot = p_agorot, updated_at = now() where singleton;
  return jsonb_build_object('goalAgorot', p_agorot);
end $$;

create or replace function public.crm_charge_category(c public.crm_charges)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(c.income_category, case
    when c.retainer_id is not null then 'care'
    when c.title ~* '(תחזוק|ריטיינר)' then 'care'
    when c.title ~* '(קידום|seo)' then 'promo'
    when (select p.kind from public.crm_projects p where p.id = c.project_id) = 'maintenance' then 'care'
    when (select p.kind from public.crm_projects p where p.id = c.project_id) = 'crm' or c.title ~* '(מערכת|crm|אוטומצי)' then 'system'
    when (select p.kind from public.crm_projects p where p.id = c.project_id) in ('brand', 'shop', 'landing') or c.title ~* '(אתר|דף נחיתה|חנות)' then 'site'
    else 'other' end)
$$;

-- Every income entry: money that arrived (net of reversals), charges still open (agreed), and typed entries.
create or replace function public.crm_ledger()
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  perform public.crm_retainers_run();
  return jsonb_build_object(
    'today', public.crm_today(),
    'goalAgorot', (select monthly_goal_agorot from public.crm_business_profile),
    'recurringAgorot', coalesce((select sum(monthly_agorot) from public.crm_retainer_plans
                                 where state = 'active' and starts_on <= public.crm_today() and (ends_on is null or ends_on >= public.crm_today())), 0),
    'entries', coalesce((
      select jsonb_agg(x.j || jsonb_build_object('clientName', (select name from public.crm_clients where id = (x.j ->> 'clientId')::uuid),
                                                 'projectTitle', (select title from public.crm_projects where id = (x.j ->> 'projectId')::uuid))
                       order by x.j ->> 'date' desc nulls first)
      from (
        select jsonb_build_object('id', p.id, 'source', 'payment', 'status', 'received',
                 'amountAgorot', p.amount_agorot, 'date', (p.happened_at at time zone 'Asia/Jerusalem')::date,
                 'title', c.title, 'category', public.crm_charge_category(c), 'method', p.method, 'note', p.note,
                 'clientId', p.client_id, 'projectId', c.project_id, 'chargeId', c.id) j
          from public.crm_payment_events p join public.crm_charges c on c.id = p.charge_id
         where p.kind = 'receipt' and not exists (select 1 from public.crm_payment_events r where r.reverses_id = p.id)
        union all
        select jsonb_build_object('id', c.id, 'source', 'charge', 'status', 'agreed',
                 'amountAgorot', c.amount_agorot - public.crm_charge_paid(c.id), 'date', c.due_on,
                 'title', c.title, 'category', public.crm_charge_category(c), 'method', null, 'note', null,
                 'clientId', c.client_id, 'projectId', c.project_id, 'chargeId', c.id)
          from public.crm_charges c where c.cancelled_at is null and c.amount_agorot > public.crm_charge_paid(c.id)
        union all
        select jsonb_build_object('id', i.id, 'source', 'manual', 'status', i.status,
                 'amountAgorot', i.amount_agorot, 'date', i.happened_on, 'title', i.title, 'category', i.category,
                 'method', i.method, 'note', i.note, 'clientId', i.client_id, 'projectId', i.project_id, 'chargeId', null)
          from public.crm_incomes i where i.archived_at is null
      ) x), '[]'::jsonb),
    'clients', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name) from public.crm_clients where archived_at is null), '[]'::jsonb),
    'projects', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', title, 'clientId', client_id) order by title) from public.crm_projects where archived_at is null), '[]'::jsonb));
end $$;

-- ── Fonts ──
create table public.crm_fonts (
  id          uuid primary key default gen_random_uuid(),
  family      text not null check (char_length(btrim(family)) between 1 and 80),
  weight      integer not null default 400 check (weight between 1 and 1000),
  italic      boolean not null default false,
  variable    boolean not null default false,
  style       text not null default 'sans' check (style in ('sans', 'serif', 'display', 'script', 'mono')),
  license     text check (char_length(license) <= 500),
  source      text check (char_length(source) <= 500),
  project_ids uuid[] not null default '{}',
  file_id     uuid not null references public.crm_files (id) on delete restrict,
  created_at  timestamptz not null default now(),
  archived_at timestamptz
);
alter table public.crm_fonts enable row level security;
revoke all on public.crm_fonts from public, anon, authenticated;

create or replace function public.crm_fonts_list()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return jsonb_build_object(
    'fonts', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'family', f.family, 'weight', f.weight, 'italic', f.italic, 'variable', f.variable,
                          'style', f.style, 'license', f.license, 'source', f.source, 'projectIds', to_jsonb(f.project_ids), 'createdAt', f.created_at,
                          'file', jsonb_build_object('id', x.id, 'name', x.original_name, 'bytes', x.bytes)) order by lower(f.family), f.weight, f.italic)
                       from public.crm_fonts f join public.crm_files x on x.id = f.file_id and x.state = 'ready' where f.archived_at is null), '[]'::jsonb),
    'projects', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', title) order by title) from public.crm_projects where archived_at is null), '[]'::jsonb));
end $$;

create or replace function public.crm_font_save(p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid := p_id; v_file uuid := nullif(p_data ->> 'fileId', '')::uuid;
begin
  perform public.crm_require_owner();
  if v_id is null then
    if not exists (select 1 from public.crm_files where id = v_file and state = 'ready' and mime like 'font/%') then
      raise exception 'file' using errcode = '22023';
    end if;
    insert into public.crm_fonts (family, file_id) values (btrim(coalesce(p_data ->> 'family', '')), v_file) returning id into v_id;
  end if;
  update public.crm_fonts f set
    family      = case when p_data ? 'family' then btrim(p_data ->> 'family') else f.family end,
    weight      = coalesce((p_data ->> 'weight')::integer, f.weight),
    italic      = coalesce((p_data ->> 'italic')::boolean, f.italic),
    variable    = coalesce((p_data ->> 'variable')::boolean, f.variable),
    style       = coalesce(p_data ->> 'style', f.style),
    license     = case when p_data ? 'license' then nullif(btrim(p_data ->> 'license'), '') else f.license end,
    source      = case when p_data ? 'source' then nullif(btrim(p_data ->> 'source'), '') else f.source end,
    project_ids = case when p_data ? 'projectIds' then array(select jsonb_array_elements_text(p_data -> 'projectIds')::uuid) else f.project_ids end,
    archived_at = case when coalesce((p_data ->> 'archived')::boolean, false) then now() else f.archived_at end
  where f.id = v_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('id', v_id);
end $$;

create or replace function public.crm_file_types()
returns jsonb language sql immutable
as $$ select '{"application/pdf":"pdf","image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/heic":"heic",
               "text/plain":"txt","text/csv":"csv","application/zip":"zip",
               "application/vnd.openxmlformats-officedocument.wordprocessingml.document":"docx",
               "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":"xlsx",
               "application/vnd.openxmlformats-officedocument.presentationml.presentation":"pptx",
               "video/mp4":"mp4","video/quicktime":"mov",
               "font/ttf":"ttf","font/otf":"otf","font/woff":"woff","font/woff2":"woff2"}'::jsonb $$;

update storage.buckets set allowed_mime_types = (
  select array(select distinct unnest(coalesce(allowed_mime_types, '{}') || array['font/ttf', 'font/otf', 'font/woff', 'font/woff2'])))
where id = 'crm-files';

revoke all on function public.crm_expense_details(uuid, jsonb), public.crm_charge_category(public.crm_charges), public.crm_expense_json(public.crm_expenses) from public, anon, authenticated;
revoke all on function public.crm_income_save(uuid, jsonb), public.crm_charge_tag(uuid, text, uuid), public.crm_finance_goal(bigint), public.crm_ledger(),
  public.crm_fonts_list(), public.crm_font_save(uuid, jsonb), public.crm_expense_save(uuid, jsonb), public.crm_expense_add(jsonb) from public, anon, authenticated;
grant execute on function public.crm_income_save(uuid, jsonb), public.crm_charge_tag(uuid, text, uuid), public.crm_finance_goal(bigint), public.crm_ledger(),
  public.crm_fonts_list(), public.crm_font_save(uuid, jsonb), public.crm_expense_save(uuid, jsonb), public.crm_expense_add(jsonb) to authenticated;
