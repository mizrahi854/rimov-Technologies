-- RIMOV Workspace · References
-- Items, categories, item↔category links and ingest tokens. Every row has an owner.
-- "Pending" is derived: an item with no category link.

-- ───────────────────────── Tables ─────────────────────────

create table public.ref_items (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  content_key   text not null check (content_key ~ '^[A-Za-z0-9_-]{5,64}$'),
  kind          text not null check (kind in ('post', 'reel', 'video')),
  canonical_url text not null check (canonical_url ~ '^https://www\.instagram\.com/(p|reel|tv)/[A-Za-z0-9_-]{5,64}/$'),
  source        text not null check (source in ('shortcut', 'paste', 'import', 'share_target')),
  title         text check (char_length(title) <= 300),
  note          text check (char_length(note) <= 2000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- One row per owner and Instagram content id: imports, double shares and
  -- concurrent requests can never create duplicates.
  constraint ref_items_owner_content_key unique (owner_id, content_key),
  constraint ref_items_id_owner unique (id, owner_id)
);

create table public.ref_categories (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 1 and 60),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  constraint ref_categories_id_owner unique (id, owner_id)
);
create unique index ref_categories_owner_name on public.ref_categories (owner_id, lower(btrim(name)));

-- The composite foreign keys make it impossible to link an item to a category
-- that belongs to a different owner, independently of RLS.
create table public.ref_item_categories (
  item_id     uuid not null,
  category_id uuid not null,
  owner_id    uuid not null default auth.uid(),
  created_at  timestamptz not null default now(),
  primary key (item_id, category_id),
  foreign key (item_id, owner_id) references public.ref_items (id, owner_id) on delete cascade,
  foreign key (category_id, owner_id) references public.ref_categories (id, owner_id) on delete cascade
);
create index ref_item_categories_category on public.ref_item_categories (category_id);

create table public.ref_ingest_tokens (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  label        text not null default 'Apple Shortcuts' check (char_length(label) between 1 and 60),
  token_hash   text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  token_hint   text not null check (char_length(token_hint) between 2 and 12),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz,
  window_start timestamptz,
  window_count integer not null default 0
);
create index ref_ingest_tokens_owner on public.ref_ingest_tokens (owner_id);

-- ───────────────────────── RLS ─────────────────────────

alter table public.ref_items enable row level security;
alter table public.ref_categories enable row level security;
alter table public.ref_item_categories enable row level security;
alter table public.ref_ingest_tokens enable row level security;

create policy ref_items_owner on public.ref_items
  for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy ref_categories_owner on public.ref_categories
  for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy ref_item_categories_owner on public.ref_item_categories
  for all to authenticated
  using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and exists (select 1 from public.ref_items i where i.id = item_id and i.owner_id = auth.uid())
    and exists (select 1 from public.ref_categories c where c.id = category_id and c.owner_id = auth.uid())
  );

-- Tokens: owners can see metadata and revoke; the hash column is never
-- returned by the app's functions.
create policy ref_ingest_tokens_owner on public.ref_ingest_tokens
  for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

revoke all on public.ref_items, public.ref_categories, public.ref_item_categories, public.ref_ingest_tokens from anon, public;
grant select, insert, update, delete on public.ref_items, public.ref_categories, public.ref_item_categories to authenticated;
grant select, insert, update on public.ref_ingest_tokens to authenticated;

-- ───────────────────────── Helpers ─────────────────────────

create or replace function public.ref_item_json(i public.ref_items)
returns jsonb
language sql stable
set search_path = public
as $$
  select jsonb_build_object(
    'id', i.id,
    'contentKey', i.content_key,
    'kind', i.kind,
    'url', i.canonical_url,
    'source', i.source,
    'title', i.title,
    'note', i.note,
    'createdAt', i.created_at,
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name)
      from public.ref_item_categories ic
      join public.ref_categories c on c.id = ic.category_id
      where ic.item_id = i.id
    ), '[]'::jsonb)
  );
$$;

-- ───────────────────────── Read API (security invoker → RLS applies) ─────────────────────────

-- p_view: 'pending' | 'all' | 'category'
create or replace function public.ref_list_items(
  p_view text default 'pending',
  p_category uuid default null,
  p_query text default null,
  p_limit integer default 60,
  p_offset integer default 0
)
returns jsonb
language plpgsql stable security invoker
set search_path = public
as $$
declare
  v_q text := nullif(btrim(coalesce(p_query, '')), '');
  v_rows jsonb;
  v_total integer;
begin
  if p_view not in ('pending', 'all', 'category') then
    raise exception 'invalid view' using errcode = '22023';
  end if;
  if p_view = 'category' and p_category is null then
    raise exception 'category required' using errcode = '22023';
  end if;

  with filtered as (
    select i.*
    from public.ref_items i
    where i.owner_id = auth.uid()
      and (p_view <> 'pending' or not exists (select 1 from public.ref_item_categories ic where ic.item_id = i.id))
      and (p_view <> 'category' or exists (select 1 from public.ref_item_categories ic where ic.item_id = i.id and ic.category_id = p_category))
      and (v_q is null
           or i.canonical_url ilike '%' || v_q || '%'
           or i.content_key ilike '%' || v_q || '%'
           or coalesce(i.title, '') ilike '%' || v_q || '%'
           or coalesce(i.note, '') ilike '%' || v_q || '%')
  )
  select
    (select count(*) from filtered),
    coalesce((
      select jsonb_agg(public.ref_item_json(f) order by f.created_at desc, f.id)
      from (select * from filtered order by created_at desc, id limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0)) f
    ), '[]'::jsonb)
  into v_total, v_rows;

  return jsonb_build_object('total', v_total, 'items', v_rows);
end;
$$;

create or replace function public.ref_get_item(p_item uuid)
returns jsonb
language sql stable security invoker
set search_path = public
as $$
  select public.ref_item_json(i) from public.ref_items i where i.id = p_item and i.owner_id = auth.uid();
$$;

-- Categories ordered by most recent use, then newest first.
create or replace function public.ref_list_categories()
returns jsonb
language sql stable security invoker
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id,
      'name', c.name,
      'count', (select count(*) from public.ref_item_categories ic where ic.category_id = c.id),
      'lastUsedAt', c.last_used_at,
      'createdAt', c.created_at
    ) order by coalesce(c.last_used_at, c.created_at) desc, c.created_at desc, c.id), '[]'::jsonb)
  from public.ref_categories c
  where c.owner_id = auth.uid();
$$;

create or replace function public.ref_summary()
returns jsonb
language sql stable security invoker
set search_path = public
as $$
  select jsonb_build_object(
    'pending', (select count(*) from public.ref_items i
                where i.owner_id = auth.uid()
                  and not exists (select 1 from public.ref_item_categories ic where ic.item_id = i.id)),
    'total', (select count(*) from public.ref_items i where i.owner_id = auth.uid()),
    'categories', (select count(*) from public.ref_categories c where c.owner_id = auth.uid())
  );
$$;

-- ───────────────────────── Write API (security invoker → RLS applies) ─────────────────────────

-- Insert one already-normalised item. Returns {status: 'created'|'exists', item}.
-- An existing item keeps its categories and note untouched.
create or replace function public.ref_add_item(
  p_content_key text,
  p_kind text,
  p_url text,
  p_source text,
  p_title text default null
)
returns jsonb
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_item public.ref_items;
  v_status text := 'created';
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  insert into public.ref_items (owner_id, content_key, kind, canonical_url, source, title)
  values (auth.uid(), p_content_key, p_kind, p_url, p_source, nullif(btrim(coalesce(p_title, '')), ''))
  on conflict (owner_id, content_key) do nothing
  returning * into v_item;

  if v_item.id is null then
    v_status := 'exists';
    select * into v_item from public.ref_items where owner_id = auth.uid() and content_key = p_content_key;
  end if;

  return jsonb_build_object('status', v_status, 'item', public.ref_item_json(v_item));
end;
$$;

-- Bulk import. p_items: [{contentKey, kind, url}]. Never touches existing items,
-- so already-sorted items stay sorted.
create or replace function public.ref_import_items(p_items jsonb)
returns jsonb
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_added integer;
  v_input integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 5000 then
    raise exception 'invalid import payload' using errcode = '22023';
  end if;

  with src as (
    select distinct on (x->>'contentKey') x->>'contentKey' as content_key, x->>'kind' as kind, x->>'url' as url
    from jsonb_array_elements(p_items) x
  ), ins as (
    insert into public.ref_items (owner_id, content_key, kind, canonical_url, source)
    select auth.uid(), content_key, kind, url, 'import' from src
    on conflict (owner_id, content_key) do nothing
    returning 1
  )
  select (select count(*) from ins), (select count(*) from src) into v_added, v_input;

  return jsonb_build_object('added', v_added, 'existing', v_input - v_added);
end;
$$;

create or replace function public.ref_update_item(p_item uuid, p_title text, p_note text)
returns jsonb
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_item public.ref_items;
begin
  update public.ref_items
     set title = nullif(btrim(coalesce(p_title, '')), ''),
         note = nullif(btrim(coalesce(p_note, '')), ''),
         updated_at = now()
   where id = p_item and owner_id = auth.uid()
  returning * into v_item;
  if v_item.id is null then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  return public.ref_item_json(v_item);
end;
$$;

create or replace function public.ref_delete_item(p_item uuid)
returns jsonb
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_count integer;
begin
  delete from public.ref_items where id = p_item and owner_id = auth.uid();
  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('deleted', true);
end;
$$;

-- Atomically replace the full set of categories for one item.
-- Returns the previous set (for "בטל") and the updated item.
create or replace function public.ref_set_item_categories(p_item uuid, p_categories uuid[])
returns jsonb
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_prev uuid[];
  v_new uuid[] := coalesce((select array_agg(distinct x) from unnest(coalesce(p_categories, '{}')) x), '{}');
  v_owned integer;
  v_item public.ref_items;
begin
  -- Lock the item row so concurrent replacements serialise.
  select * into v_item from public.ref_items where id = p_item and owner_id = auth.uid() for update;
  if v_item.id is null then
    raise exception 'item not found' using errcode = 'P0002';
  end if;

  select count(*) into v_owned from public.ref_categories where id = any (v_new) and owner_id = auth.uid();
  if v_owned <> coalesce(array_length(v_new, 1), 0) then
    raise exception 'category not found' using errcode = 'P0002';
  end if;

  select coalesce(array_agg(category_id order by created_at), '{}') into v_prev
  from public.ref_item_categories where item_id = p_item;

  delete from public.ref_item_categories where item_id = p_item and not (category_id = any (v_new));
  insert into public.ref_item_categories (item_id, category_id, owner_id)
  select p_item, c, auth.uid() from unnest(v_new) c
  on conflict do nothing;

  update public.ref_categories set last_used_at = now()
  where owner_id = auth.uid() and id = any (v_new) and not (id = any (v_prev));

  return jsonb_build_object('previous', to_jsonb(v_prev), 'item', public.ref_item_json(v_item));
end;
$$;

create or replace function public.ref_create_category(p_name text)
returns jsonb
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_cat public.ref_categories;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  insert into public.ref_categories (owner_id, name) values (auth.uid(), btrim(p_name))
  returning * into v_cat;
  return jsonb_build_object('id', v_cat.id, 'name', v_cat.name, 'count', 0, 'lastUsedAt', v_cat.last_used_at, 'createdAt', v_cat.created_at);
exception when unique_violation then
  raise exception 'category exists' using errcode = '23505';
end;
$$;

create or replace function public.ref_rename_category(p_category uuid, p_name text)
returns jsonb
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_cat public.ref_categories;
begin
  update public.ref_categories set name = btrim(p_name)
  where id = p_category and owner_id = auth.uid()
  returning * into v_cat;
  if v_cat.id is null then
    raise exception 'category not found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('id', v_cat.id, 'name', v_cat.name);
exception when unique_violation then
  raise exception 'category exists' using errcode = '23505';
end;
$$;

-- How many items a deletion touches, and how many of those return to pending
-- (items whose only category is this one).
create or replace function public.ref_category_impact(p_category uuid)
returns jsonb
language sql stable security invoker
set search_path = public
as $$
  select jsonb_build_object(
    'items', (select count(*) from public.ref_item_categories ic
              join public.ref_categories c on c.id = ic.category_id and c.owner_id = auth.uid()
              where ic.category_id = p_category),
    'returnToPending', (select count(*) from public.ref_item_categories ic
              join public.ref_categories c on c.id = ic.category_id and c.owner_id = auth.uid()
              where ic.category_id = p_category
                and not exists (select 1 from public.ref_item_categories o
                                where o.item_id = ic.item_id and o.category_id <> p_category))
  );
$$;

create or replace function public.ref_delete_category(p_category uuid)
returns jsonb
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_impact jsonb;
  v_count integer;
begin
  -- Lock the category, compute the impact and delete in one transaction.
  perform 1 from public.ref_categories where id = p_category and owner_id = auth.uid() for update;
  if not found then
    raise exception 'category not found' using errcode = 'P0002';
  end if;
  v_impact := public.ref_category_impact(p_category);
  delete from public.ref_categories where id = p_category and owner_id = auth.uid();
  get diagnostics v_count = row_count;
  return v_impact || jsonb_build_object('deleted', v_count = 1);
end;
$$;

-- ───────────────────────── Ingest tokens ─────────────────────────

create or replace function public.ref_list_tokens()
returns jsonb
language sql stable security invoker
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', t.id, 'label', t.label, 'hint', t.token_hint, 'createdAt', t.created_at,
      'lastUsedAt', t.last_used_at, 'revokedAt', t.revoked_at
    ) order by t.created_at desc), '[]'::jsonb)
  from public.ref_ingest_tokens t
  where t.owner_id = auth.uid();
$$;

-- The raw token is generated in the app server and only its SHA-256 is stored.
create or replace function public.ref_create_token(p_token_hash text, p_hint text, p_label text default 'Apple Shortcuts')
returns jsonb
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  insert into public.ref_ingest_tokens (owner_id, token_hash, token_hint, label)
  values (auth.uid(), p_token_hash, p_hint, coalesce(nullif(btrim(p_label), ''), 'Apple Shortcuts'))
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end;
$$;

create or replace function public.ref_revoke_token(p_token uuid)
returns jsonb
language plpgsql volatile security invoker
set search_path = public
as $$
begin
  update public.ref_ingest_tokens set revoked_at = coalesce(revoked_at, now())
  where id = p_token and owner_id = auth.uid();
  if not found then
    raise exception 'token not found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('revoked', true);
end;
$$;

-- Ingest with a Shortcut token. SECURITY DEFINER because the caller has no
-- user session; the only capability it grants is "add one item to the token
-- owner's pending queue". It cannot read, link, rename or delete anything.
create or replace function public.ref_ingest_with_token(
  p_token text,
  p_content_key text,
  p_kind text,
  p_url text,
  p_title text default null
)
returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  v_token public.ref_ingest_tokens;
  v_id uuid;
  v_limit constant integer := 30; -- per token per minute
begin
  if p_token is null or char_length(p_token) < 20 or char_length(p_token) > 200 then
    return jsonb_build_object('status', 'unauthorized');
  end if;

  select * into v_token from public.ref_ingest_tokens
  where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
  for update;

  if v_token.id is null or v_token.revoked_at is not null then
    return jsonb_build_object('status', 'unauthorized');
  end if;

  if v_token.window_start is null or v_token.window_start < now() - interval '1 minute' then
    update public.ref_ingest_tokens set window_start = now(), window_count = 1, last_used_at = now() where id = v_token.id;
  elsif v_token.window_count >= v_limit then
    return jsonb_build_object('status', 'rate_limited');
  else
    update public.ref_ingest_tokens set window_count = window_count + 1, last_used_at = now() where id = v_token.id;
  end if;

  insert into public.ref_items (owner_id, content_key, kind, canonical_url, source, title)
  values (v_token.owner_id, p_content_key, p_kind, p_url, 'shortcut', nullif(btrim(coalesce(p_title, '')), ''))
  on conflict (owner_id, content_key) do nothing
  returning id into v_id;

  return jsonb_build_object('status', case when v_id is null then 'exists' else 'created' end);
end;
$$;

-- ───────────────────────── Function privileges ─────────────────────────

do $$
declare f record;
begin
  -- Only this migration's functions (prefix ref_); other schemas/functions are untouched.
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'ref\_%'
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
  end loop;
end $$;
grant execute on function
  public.ref_list_items(text, uuid, text, integer, integer),
  public.ref_get_item(uuid),
  public.ref_list_categories(),
  public.ref_summary(),
  public.ref_add_item(text, text, text, text, text),
  public.ref_import_items(jsonb),
  public.ref_update_item(uuid, text, text),
  public.ref_delete_item(uuid),
  public.ref_set_item_categories(uuid, uuid[]),
  public.ref_create_category(text),
  public.ref_rename_category(uuid, text),
  public.ref_category_impact(uuid),
  public.ref_delete_category(uuid),
  public.ref_list_tokens(),
  public.ref_create_token(text, text, text),
  public.ref_revoke_token(uuid),
  public.ref_item_json(public.ref_items)
to authenticated;
-- The ingest endpoint calls this with the anon key and the raw token.
grant execute on function public.ref_ingest_with_token(text, text, text, text, text) to anon, authenticated;
