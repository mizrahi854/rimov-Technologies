-- RIMOV Workspace · Site admin ("ניהול האתר")
-- Content of the public site (pages, projects, services, testimonials, posts,
-- media), the matching questionnaire and its demos, and the leads they produce.
--
-- Unlike the references app (private per user), this data is shared by a team.
-- Access: tables are closed to anon/authenticated; every read and write goes
-- through a SECURITY DEFINER function that checks the caller's team role first.
-- Roles: admin (everything), editor (content, questionnaire, demo templates),
-- sales (leads, demo links). Public (anon) functions only insert leads, record
-- questionnaire progress and read published content.

-- ───────────────────────── Team ─────────────────────────

create table public.site_members (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  name       text check (char_length(name) <= 80),
  role       text not null check (role in ('admin', 'editor', 'sales')),
  created_at timestamptz not null default now()
);

create table public.site_audit (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  actor       uuid,
  actor_email text,
  action      text not null,
  target      text,
  detail      jsonb not null default '{}'::jsonb
);
create index site_audit_at on public.site_audit (at desc);

-- ───────────────────────── Content ─────────────────────────

-- Singletons: pages, settings, navigation, footer, SEO, questionnaire, demo templates.
create table public.site_docs (
  key               text primary key check (key ~ '^[a-z0-9:_-]{2,60}$'),
  draft             jsonb not null default '{}'::jsonb,
  published         jsonb,
  published_at      timestamptz,
  published_version integer not null default 0,
  updated_at        timestamptz not null default now(),
  updated_by        uuid,
  updated_by_email  text
);

-- Every publish keeps a full copy, for history and restore. Keys: doc key or "item:{id}".
create table public.site_versions (
  id         bigint generated always as identity primary key,
  key        text not null,
  version    integer not null,
  data       jsonb not null,
  at         timestamptz not null default now(),
  by_user    uuid,
  by_email   text,
  unique (key, version)
);

create table public.site_items (
  id               uuid primary key default gen_random_uuid(),
  type             text not null check (type in ('project', 'service', 'testimonial', 'post')),
  draft            jsonb not null default '{}'::jsonb,
  published        jsonb,
  published_at     timestamptz,
  version          integer not null default 0,
  sort             integer not null default 0,
  featured         boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  updated_by_email text
);
create index site_items_type on public.site_items (type, sort);

create table public.site_media (
  id         uuid primary key default gen_random_uuid(),
  path       text not null unique check (path ~ '^[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif|svg|mp4|webm|mov)$'),
  name       text not null check (char_length(name) between 1 and 200),
  type       text not null check (type ~ '^(image|video)/[a-z0-9.+-]+$'),
  size       bigint not null check (size between 1 and 209715200),
  alt        text not null default '' check (char_length(alt) <= 300),
  created_at timestamptz not null default now(),
  created_by_email text
);

-- ───────────────────────── Questionnaire, demos, leads ─────────────────────────

create table public.site_quiz_sessions (
  id           uuid primary key default gen_random_uuid(),
  started_at   timestamptz not null default now(),
  completed_at timestamptz,
  quiz_version integer,
  answers      jsonb,
  result       jsonb,
  demo_token   text,
  demo_seen_at timestamptz,
  call_requested_at timestamptz,
  lead_id      uuid
);
create index site_quiz_sessions_started on public.site_quiz_sessions (started_at desc);

create table public.site_leads (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  source         text not null check (source in ('contact', 'service', 'quiz', 'manual')),
  source_detail  text check (char_length(source_detail) <= 120),
  business_name  text check (char_length(business_name) <= 120),
  contact_name   text check (char_length(contact_name) <= 120),
  phone          text check (char_length(phone) <= 40),
  email          text check (char_length(email) <= 200),
  message        text check (char_length(message) <= 4000),
  industry       text check (char_length(industry) <= 80),
  needs          text[] not null default '{}',
  quiz_session   uuid references public.site_quiz_sessions (id) on delete set null,
  quiz_version   integer,
  demo_token     text,
  status         text not null default 'new'
                 check (status in ('new', 'contacted', 'discovery', 'proposal', 'won', 'irrelevant')),
  owner_id       uuid references auth.users (id) on delete set null,
  next_action    text check (char_length(next_action) <= 200),
  next_action_at timestamptz,
  first_reply_at timestamptz,
  constraint site_leads_reachable check (phone is not null or email is not null)
);
create index site_leads_status on public.site_leads (status, created_at desc);
create index site_leads_next on public.site_leads (next_action_at) where status not in ('won', 'irrelevant');

create table public.site_lead_events (
  id       bigint generated always as identity primary key,
  lead_id  uuid not null references public.site_leads (id) on delete cascade,
  at       timestamptz not null default now(),
  actor_email text,
  kind     text not null check (kind in ('created', 'note', 'status', 'owner', 'next', 'contact', 'edit')),
  body     jsonb not null default '{}'::jsonb
);
create index site_lead_events_lead on public.site_lead_events (lead_id, at);

create table public.site_demo_links (
  token          text primary key check (token ~ '^[0-9a-f]{32}$'),
  template       text not null check (template ~ '^[a-z0-9_-]{2,40}$'),
  business_name  text not null check (char_length(business_name) between 1 and 120),
  capabilities   text[] not null default '{}',
  quiz_session   uuid references public.site_quiz_sessions (id) on delete set null,
  lead_id        uuid references public.site_leads (id) on delete set null,
  created_at     timestamptz not null default now(),
  created_by_email text,
  revoked_at     timestamptz,
  views          integer not null default 0,
  last_viewed_at timestamptz
);

-- Public rate limiting (per hashed client address, per minute).
create table public.site_rate (
  bucket       text primary key,
  window_start timestamptz not null,
  hits         integer not null
);

alter table public.site_members enable row level security;
alter table public.site_audit enable row level security;
alter table public.site_docs enable row level security;
alter table public.site_versions enable row level security;
alter table public.site_items enable row level security;
alter table public.site_media enable row level security;
alter table public.site_quiz_sessions enable row level security;
alter table public.site_leads enable row level security;
alter table public.site_lead_events enable row level security;
alter table public.site_demo_links enable row level security;
alter table public.site_rate enable row level security;
-- No policies on purpose: only the functions below (owner rights) touch these tables.
revoke all on public.site_members, public.site_audit, public.site_docs, public.site_versions, public.site_items,
  public.site_media, public.site_quiz_sessions, public.site_leads, public.site_lead_events, public.site_demo_links,
  public.site_rate from anon, authenticated, public;

-- ───────────────────────── Access helpers ─────────────────────────

create or replace function public.site_role()
returns text
language sql stable security definer
set search_path = public
as $$ select role from public.site_members where user_id = auth.uid() $$;

-- Raises unless the caller has one of the roles.
create or replace function public.site_require(p_roles text[])
returns text
language plpgsql stable security definer
set search_path = public
as $$
declare v_role text := public.site_role();
begin
  if auth.uid() is null or v_role is null or not (v_role = any (p_roles)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_role;
end;
$$;

create or replace function public.site_email()
returns text
language sql stable security definer
set search_path = public
as $$ select email from auth.users where id = auth.uid() $$;

create or replace function public.site_log(p_action text, p_target text, p_detail jsonb default '{}'::jsonb)
returns void
language sql volatile security definer
set search_path = public
as $$
  insert into public.site_audit (actor, actor_email, action, target, detail)
  values (auth.uid(), public.site_email(), p_action, p_target, coalesce(p_detail, '{}'::jsonb))
$$;

-- Who am I in the site team? The very first signed-in user becomes the admin.
create or replace function public.site_me()
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v_email text := public.site_email();
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if not exists (select 1 from public.site_members) then
    insert into public.site_members (user_id, email, role) values (auth.uid(), coalesce(v_email, ''), 'admin');
    perform public.site_log('team.bootstrap', v_email, jsonb_build_object('role', 'admin'));
  end if;
  return (
    select jsonb_build_object('role', m.role, 'email', m.email, 'name', m.name, 'id', m.user_id)
    from public.site_members m where m.user_id = auth.uid()
  );
end;
$$;

-- ───────────────────────── Docs (pages, settings, quiz, demos) ─────────────────────────

create or replace function public.site_doc_roles(p_key text)
returns text[]
language sql immutable
as $$ select case when p_key like 'quiz%' or p_key like 'demos%' then array['admin', 'editor']
                  else array['admin', 'editor'] end $$;

create or replace function public.site_docs_list()
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
begin
  perform public.site_require(array['admin', 'editor', 'sales']);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'key', d.key,
      'title', d.draft ->> 'title',
      'publishedAt', d.published_at,
      'version', d.published_version,
      'dirty', d.published is distinct from d.draft,
      'updatedAt', d.updated_at,
      'updatedBy', d.updated_by_email
    ) order by d.key)
    from public.site_docs d
  ), '[]'::jsonb);
end;
$$;

create or replace function public.site_doc_get(p_key text)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare v public.site_docs;
begin
  perform public.site_require(array['admin', 'editor', 'sales']);
  select * into v from public.site_docs where key = p_key;
  if v.key is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  return jsonb_build_object(
    'key', v.key, 'draft', v.draft, 'published', v.published, 'publishedAt', v.published_at,
    'version', v.published_version, 'dirty', v.published is distinct from v.draft,
    'updatedAt', v.updated_at, 'updatedBy', v.updated_by_email,
    'versions', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'version', s.version, 'at', s.at, 'by', s.by_email) order by s.version desc)
      from (select * from public.site_versions where key = p_key order by version desc limit 30) s
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.site_doc_save(p_key text, p_draft jsonb)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
begin
  perform public.site_require(public.site_doc_roles(p_key));
  if jsonb_typeof(p_draft) <> 'object' or octet_length(p_draft::text) > 400000 then
    raise exception 'invalid' using errcode = '22023';
  end if;
  update public.site_docs
     set draft = p_draft, updated_at = now(), updated_by = auth.uid(), updated_by_email = public.site_email()
   where key = p_key;
  if not found then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  return public.site_doc_get(p_key);
end;
$$;

create or replace function public.site_doc_publish(p_key text)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v public.site_docs; v_next integer;
begin
  perform public.site_require(public.site_doc_roles(p_key));
  select * into v from public.site_docs where key = p_key for update;
  if v.key is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  v_next := v.published_version + 1;
  update public.site_docs
     set published = draft, published_at = now(), published_version = v_next
   where key = p_key;
  insert into public.site_versions (key, version, data, by_user, by_email)
  values (p_key, v_next, v.draft, auth.uid(), public.site_email());
  perform public.site_log('doc.publish', p_key, jsonb_build_object('version', v_next));
  return public.site_doc_get(p_key);
end;
$$;

-- Restores an old version into the draft (publish it to make it live).
create or replace function public.site_doc_restore(p_key text, p_version integer)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v_data jsonb;
begin
  perform public.site_require(public.site_doc_roles(p_key));
  select data into v_data from public.site_versions where key = p_key and version = p_version;
  if v_data is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  update public.site_docs
     set draft = v_data, updated_at = now(), updated_by = auth.uid(), updated_by_email = public.site_email()
   where key = p_key;
  perform public.site_log('doc.restore', p_key, jsonb_build_object('version', p_version));
  return public.site_doc_get(p_key);
end;
$$;

create or replace function public.site_version_get(p_key text, p_version integer)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
begin
  perform public.site_require(array['admin', 'editor', 'sales']);
  return (select jsonb_build_object('version', version, 'data', data, 'at', at, 'by', by_email)
          from public.site_versions where key = p_key and version = p_version);
end;
$$;

-- ───────────────────────── Items (projects, services, testimonials, posts) ─────────────────────────

create or replace function public.site_item_json(i public.site_items)
returns jsonb
language sql stable
as $$
  select jsonb_build_object(
    'id', i.id, 'type', i.type, 'draft', i.draft, 'published', i.published, 'publishedAt', i.published_at,
    'version', i.version, 'sort', i.sort, 'featured', i.featured, 'dirty', i.published is distinct from i.draft,
    'createdAt', i.created_at, 'updatedAt', i.updated_at, 'updatedBy', i.updated_by_email
  )
$$;

create or replace function public.site_items_list(p_type text)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
begin
  perform public.site_require(array['admin', 'editor', 'sales']);
  return coalesce((
    select jsonb_agg(public.site_item_json(i) order by i.sort, i.created_at)
    from public.site_items i where i.type = p_type
  ), '[]'::jsonb);
end;
$$;

create or replace function public.site_item_get(p_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare v public.site_items;
begin
  perform public.site_require(array['admin', 'editor', 'sales']);
  select * into v from public.site_items where id = p_id;
  if v.id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  return public.site_item_json(v) || jsonb_build_object('versions', coalesce((
    select jsonb_agg(jsonb_build_object('id', s.id, 'version', s.version, 'at', s.at, 'by', s.by_email) order by s.version desc)
    from (select * from public.site_versions where key = 'item:' || p_id order by version desc limit 30) s
  ), '[]'::jsonb));
end;
$$;

create or replace function public.site_item_save(p_id uuid, p_type text, p_draft jsonb)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v public.site_items;
begin
  perform public.site_require(array['admin', 'editor']);
  if jsonb_typeof(p_draft) <> 'object' or octet_length(p_draft::text) > 200000 then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.site_items (type, draft, sort, updated_by_email)
    values (p_type, p_draft, coalesce((select max(sort) + 1 from public.site_items where type = p_type), 0), public.site_email())
    returning * into v;
    perform public.site_log('item.create', p_type || ':' || v.id, jsonb_build_object('title', p_draft ->> 'title'));
  else
    update public.site_items set draft = p_draft, updated_at = now(), updated_by_email = public.site_email()
     where id = p_id returning * into v;
    if v.id is null then
      raise exception 'not found' using errcode = 'P0002';
    end if;
  end if;
  return public.site_item_get(v.id);
end;
$$;

create or replace function public.site_item_publish(p_id uuid, p_live boolean default true)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v public.site_items;
begin
  perform public.site_require(array['admin', 'editor']);
  select * into v from public.site_items where id = p_id for update;
  if v.id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if p_live then
    update public.site_items set published = draft, published_at = now(), version = version + 1 where id = p_id;
    insert into public.site_versions (key, version, data, by_user, by_email)
    values ('item:' || p_id, v.version + 1, v.draft, auth.uid(), public.site_email());
    perform public.site_log('item.publish', v.type || ':' || p_id, jsonb_build_object('title', v.draft ->> 'title', 'version', v.version + 1));
  else
    update public.site_items set published = null, published_at = null where id = p_id;
    perform public.site_log('item.unpublish', v.type || ':' || p_id, jsonb_build_object('title', v.draft ->> 'title'));
  end if;
  return public.site_item_get(p_id);
end;
$$;

create or replace function public.site_item_restore(p_id uuid, p_version integer)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v_data jsonb;
begin
  perform public.site_require(array['admin', 'editor']);
  select data into v_data from public.site_versions where key = 'item:' || p_id and version = p_version;
  if v_data is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  update public.site_items set draft = v_data, updated_at = now(), updated_by_email = public.site_email() where id = p_id;
  return public.site_item_get(p_id);
end;
$$;

create or replace function public.site_item_delete(p_id uuid)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v public.site_items;
begin
  perform public.site_require(array['admin', 'editor']);
  delete from public.site_items where id = p_id returning * into v;
  if v.id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  delete from public.site_versions where key = 'item:' || p_id;
  perform public.site_log('item.delete', v.type || ':' || p_id, jsonb_build_object('title', v.draft ->> 'title'));
  return jsonb_build_object('deleted', true);
end;
$$;

-- p_order: ids in display order. p_featured: ids shown on the home page.
create or replace function public.site_items_arrange(p_type text, p_order uuid[], p_featured uuid[])
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
begin
  perform public.site_require(array['admin', 'editor']);
  update public.site_items i
     set sort = coalesce(array_position(p_order, i.id), 1000 + i.sort),
         featured = i.id = any (coalesce(p_featured, '{}'))
   where i.type = p_type;
  perform public.site_log('items.arrange', p_type, jsonb_build_object('count', coalesce(array_length(p_order, 1), 0)));
  return public.site_items_list(p_type);
end;
$$;

-- ───────────────────────── Media ─────────────────────────

-- Where a file is used: any draft or published doc/item that mentions its path.
create or replace function public.site_media_usage(p_path text)
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(u), '[]'::jsonb) from (
    select jsonb_build_object('kind', 'doc', 'key', d.key, 'title', coalesce(d.draft ->> 'title', d.key)) as u
      from public.site_docs d
     where strpos(d.draft::text, p_path) > 0 or strpos(coalesce(d.published::text, ''), p_path) > 0
    union all
    select jsonb_build_object('kind', 'item', 'key', i.type || ':' || i.id, 'title', coalesce(i.draft ->> 'title', i.draft ->> 'name', i.type))
      from public.site_items i
     where strpos(i.draft::text, p_path) > 0 or strpos(coalesce(i.published::text, ''), p_path) > 0
  ) s
$$;

create or replace function public.site_media_list(p_query text default null)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
begin
  perform public.site_require(array['admin', 'editor', 'sales']);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id, 'path', m.path, 'name', m.name, 'type', m.type, 'size', m.size, 'alt', m.alt,
      'createdAt', m.created_at, 'createdBy', m.created_by_email,
      'usage', public.site_media_usage(m.path)
    ) order by m.created_at desc)
    from public.site_media m
    where p_query is null or btrim(p_query) = '' or m.name ilike '%' || p_query || '%' or m.alt ilike '%' || p_query || '%'
  ), '[]'::jsonb);
end;
$$;

create or replace function public.site_media_add(p_path text, p_name text, p_type text, p_size bigint, p_alt text default '')
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v public.site_media;
begin
  perform public.site_require(array['admin', 'editor']);
  insert into public.site_media (path, name, type, size, alt, created_by_email)
  values (p_path, left(btrim(p_name), 200), p_type, p_size, left(coalesce(p_alt, ''), 300), public.site_email())
  returning * into v;
  perform public.site_log('media.upload', v.name, jsonb_build_object('path', v.path, 'size', v.size));
  return jsonb_build_object('id', v.id, 'path', v.path, 'name', v.name, 'type', v.type, 'size', v.size, 'alt', v.alt,
                            'createdAt', v.created_at, 'createdBy', v.created_by_email, 'usage', '[]'::jsonb);
end;
$$;

create or replace function public.site_media_update(p_id uuid, p_name text, p_alt text)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
begin
  perform public.site_require(array['admin', 'editor']);
  update public.site_media set name = left(btrim(p_name), 200), alt = left(coalesce(p_alt, ''), 300) where id = p_id;
  if not found then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('updated', true);
end;
$$;

-- Refuses while the file is in use (unless p_force). Returns the storage path to remove.
create or replace function public.site_media_delete(p_id uuid, p_force boolean default false)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v public.site_media; v_usage jsonb;
begin
  perform public.site_require(array['admin', 'editor']);
  select * into v from public.site_media where id = p_id;
  if v.id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  v_usage := public.site_media_usage(v.path);
  if jsonb_array_length(v_usage) > 0 and not p_force then
    return jsonb_build_object('deleted', false, 'usage', v_usage);
  end if;
  delete from public.site_media where id = p_id;
  perform public.site_log('media.delete', v.name, jsonb_build_object('path', v.path, 'wasUsed', jsonb_array_length(v_usage)));
  return jsonb_build_object('deleted', true, 'path', v.path);
end;
$$;

-- ───────────────────────── Leads ─────────────────────────

create or replace function public.site_lead_json(l public.site_leads)
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', l.id, 'createdAt', l.created_at, 'updatedAt', l.updated_at, 'source', l.source, 'sourceDetail', l.source_detail,
    'businessName', l.business_name, 'contactName', l.contact_name, 'phone', l.phone, 'email', l.email,
    'message', l.message, 'industry', l.industry, 'needs', to_jsonb(l.needs), 'quizVersion', l.quiz_version,
    'demoToken', l.demo_token, 'status', l.status, 'ownerId', l.owner_id,
    'ownerEmail', (select email from public.site_members where user_id = l.owner_id),
    'nextAction', l.next_action, 'nextActionAt', l.next_action_at, 'firstReplyAt', l.first_reply_at
  )
$$;

create or replace function public.site_leads_list(p_filter text default 'open', p_query text default null)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare v_today_end timestamptz := date_trunc('day', now() at time zone 'Asia/Jerusalem') at time zone 'Asia/Jerusalem' + interval '1 day';
begin
  perform public.site_require(array['admin', 'sales']);
  return coalesce((
    select jsonb_agg(public.site_lead_json(l) order by
      case when l.status = 'new' then 0 else 1 end,
      l.next_action_at nulls last, l.created_at desc)
    from public.site_leads l
    where (case p_filter
             when 'open' then l.status not in ('won', 'irrelevant')
             when 'new' then l.status = 'new'
             when 'today' then l.status not in ('won', 'irrelevant') and l.next_action_at < v_today_end
             when 'mine' then l.owner_id = auth.uid() and l.status not in ('won', 'irrelevant')
             when 'closed' then l.status in ('won', 'irrelevant')
             else true end)
      and (p_query is null or btrim(p_query) = ''
           or concat_ws(' ', l.business_name, l.contact_name, l.phone, l.email, l.message) ilike '%' || btrim(p_query) || '%')
    limit 300
  ), '[]'::jsonb);
end;
$$;

create or replace function public.site_lead_get(p_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare v public.site_leads; v_session public.site_quiz_sessions;
begin
  perform public.site_require(array['admin', 'sales']);
  select * into v from public.site_leads where id = p_id;
  if v.id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  select * into v_session from public.site_quiz_sessions where id = v.quiz_session;
  return public.site_lead_json(v) || jsonb_build_object(
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'at', e.at, 'by', e.actor_email, 'kind', e.kind, 'body', e.body) order by e.at desc)
                        from public.site_lead_events e where e.lead_id = p_id), '[]'::jsonb),
    'quiz', case when v_session.id is null then null else jsonb_build_object(
      'answers', v_session.answers, 'result', v_session.result, 'version', v_session.quiz_version,
      'startedAt', v_session.started_at, 'completedAt', v_session.completed_at, 'demoSeenAt', v_session.demo_seen_at,
      'questions', (select data -> 'steps' from public.site_versions where key = 'quiz' and version = v_session.quiz_version)
    ) end,
    'demo', (select jsonb_build_object('token', d.token, 'template', d.template, 'businessName', d.business_name,
                                       'capabilities', to_jsonb(d.capabilities), 'views', d.views, 'lastViewedAt', d.last_viewed_at,
                                       'revokedAt', d.revoked_at)
             from public.site_demo_links d where d.token = v.demo_token),
    'team', (select coalesce(jsonb_agg(jsonb_build_object('id', m.user_id, 'email', m.email, 'name', m.name) order by m.email), '[]'::jsonb)
             from public.site_members m where m.role in ('admin', 'sales'))
  );
end;
$$;

-- p_patch keys (all optional): status, ownerId, nextAction, nextActionAt, businessName, contactName, phone, email, industry.
create or replace function public.site_lead_update(p_id uuid, p_patch jsonb)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v public.site_leads; v_new public.site_leads; v_owner uuid;
begin
  perform public.site_require(array['admin', 'sales']);
  select * into v from public.site_leads where id = p_id for update;
  if v.id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if p_patch ? 'ownerId' and nullif(p_patch ->> 'ownerId', '') is not null then
    select user_id into v_owner from public.site_members where user_id = (p_patch ->> 'ownerId')::uuid and role in ('admin', 'sales');
    if v_owner is null then
      raise exception 'invalid owner' using errcode = '22023';
    end if;
  end if;

  update public.site_leads set
    status         = coalesce(p_patch ->> 'status', status),
    owner_id       = case when p_patch ? 'ownerId' then nullif(p_patch ->> 'ownerId', '')::uuid else owner_id end,
    next_action    = case when p_patch ? 'nextAction' then nullif(btrim(p_patch ->> 'nextAction'), '') else next_action end,
    next_action_at = case when p_patch ? 'nextActionAt' then nullif(p_patch ->> 'nextActionAt', '')::timestamptz else next_action_at end,
    business_name  = case when p_patch ? 'businessName' then nullif(btrim(p_patch ->> 'businessName'), '') else business_name end,
    contact_name   = case when p_patch ? 'contactName' then nullif(btrim(p_patch ->> 'contactName'), '') else contact_name end,
    phone          = case when p_patch ? 'phone' then nullif(btrim(p_patch ->> 'phone'), '') else phone end,
    email          = case when p_patch ? 'email' then nullif(btrim(p_patch ->> 'email'), '') else email end,
    industry       = case when p_patch ? 'industry' then nullif(btrim(p_patch ->> 'industry'), '') else industry end,
    first_reply_at = case when first_reply_at is null and coalesce(p_patch ->> 'status', status) <> 'new' then now() else first_reply_at end,
    updated_at     = now()
  where id = p_id
  returning * into v_new;

  if v_new.status is distinct from v.status then
    insert into public.site_lead_events (lead_id, actor_email, kind, body)
    values (p_id, public.site_email(), 'status', jsonb_build_object('from', v.status, 'to', v_new.status));
  end if;
  if v_new.owner_id is distinct from v.owner_id then
    insert into public.site_lead_events (lead_id, actor_email, kind, body)
    values (p_id, public.site_email(), 'owner', jsonb_build_object('to', (select email from public.site_members where user_id = v_new.owner_id)));
  end if;
  if v_new.next_action is distinct from v.next_action or v_new.next_action_at is distinct from v.next_action_at then
    insert into public.site_lead_events (lead_id, actor_email, kind, body)
    values (p_id, public.site_email(), 'next', jsonb_build_object('action', v_new.next_action, 'at', v_new.next_action_at));
  end if;
  if (v_new.business_name, v_new.contact_name, v_new.phone, v_new.email, v_new.industry)
     is distinct from (v.business_name, v.contact_name, v.phone, v.email, v.industry) then
    insert into public.site_lead_events (lead_id, actor_email, kind, body) values (p_id, public.site_email(), 'edit', '{}'::jsonb);
  end if;
  return public.site_lead_get(p_id);
end;
$$;

create or replace function public.site_lead_note(p_id uuid, p_kind text, p_text text)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
begin
  perform public.site_require(array['admin', 'sales']);
  if p_kind not in ('note', 'contact') or char_length(btrim(coalesce(p_text, ''))) not between 1 and 4000 then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if not exists (select 1 from public.site_leads where id = p_id) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  insert into public.site_lead_events (lead_id, actor_email, kind, body)
  values (p_id, public.site_email(), p_kind, jsonb_build_object('text', btrim(p_text)));
  update public.site_leads set updated_at = now(),
         first_reply_at = case when p_kind = 'contact' and first_reply_at is null then now() else first_reply_at end
   where id = p_id;
  return public.site_lead_get(p_id);
end;
$$;

-- A lead opened by hand (phone call, referral).
create or replace function public.site_lead_create(p_data jsonb)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v_id uuid;
begin
  perform public.site_require(array['admin', 'sales']);
  insert into public.site_leads (source, source_detail, business_name, contact_name, phone, email, message, industry, owner_id)
  values ('manual', nullif(btrim(p_data ->> 'sourceDetail'), ''), nullif(btrim(p_data ->> 'businessName'), ''),
          nullif(btrim(p_data ->> 'contactName'), ''), nullif(btrim(p_data ->> 'phone'), ''), nullif(btrim(p_data ->> 'email'), ''),
          nullif(btrim(p_data ->> 'message'), ''), nullif(btrim(p_data ->> 'industry'), ''), auth.uid())
  returning id into v_id;
  insert into public.site_lead_events (lead_id, actor_email, kind, body)
  values (v_id, public.site_email(), 'created', jsonb_build_object('source', 'manual'));
  return public.site_lead_get(v_id);
end;
$$;

create or replace function public.site_lead_delete(p_id uuid)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v public.site_leads;
begin
  perform public.site_require(array['admin']);
  delete from public.site_leads where id = p_id returning * into v;
  if v.id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  perform public.site_log('lead.delete', coalesce(v.business_name, v.contact_name, v.phone, v.email), '{}'::jsonb);
  return jsonb_build_object('deleted', true);
end;
$$;

-- ───────────────────────── Demo links ─────────────────────────

create or replace function public.site_demo_links_list()
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
begin
  perform public.site_require(array['admin', 'editor', 'sales']);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'token', d.token, 'template', d.template, 'businessName', d.business_name, 'capabilities', to_jsonb(d.capabilities),
      'createdAt', d.created_at, 'createdBy', d.created_by_email, 'revokedAt', d.revoked_at, 'views', d.views,
      'lastViewedAt', d.last_viewed_at, 'leadId', d.lead_id,
      'leadName', (select coalesce(l.business_name, l.contact_name) from public.site_leads l where l.id = d.lead_id)
    ) order by d.created_at desc)
    from (select * from public.site_demo_links order by created_at desc limit 200) d
  ), '[]'::jsonb);
end;
$$;

create or replace function public.site_demo_link_create(p_template text, p_business text, p_capabilities text[], p_lead uuid default null)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v_token text := replace(gen_random_uuid()::text, '-', '');
begin
  perform public.site_require(array['admin', 'sales']);
  insert into public.site_demo_links (token, template, business_name, capabilities, lead_id, created_by_email)
  values (v_token, p_template, left(btrim(p_business), 120), coalesce(p_capabilities, '{}'), p_lead, public.site_email());
  if p_lead is not null then
    update public.site_leads set demo_token = v_token, updated_at = now() where id = p_lead and demo_token is null;
  end if;
  perform public.site_log('demo.link_create', p_business, jsonb_build_object('template', p_template));
  return jsonb_build_object('token', v_token);
end;
$$;

create or replace function public.site_demo_link_revoke(p_token text, p_revoked boolean default true)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
begin
  perform public.site_require(array['admin', 'sales']);
  update public.site_demo_links set revoked_at = case when p_revoked then now() else null end where token = p_token;
  if not found then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  perform public.site_log(case when p_revoked then 'demo.link_revoke' else 'demo.link_restore' end, p_token, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end;
$$;

-- ───────────────────────── Dashboard ─────────────────────────

create or replace function public.site_dashboard()
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_role text := public.site_require(array['admin', 'editor', 'sales']);
  v_tz constant text := 'Asia/Jerusalem';
  v_today_start timestamptz := date_trunc('day', now() at time zone v_tz) at time zone v_tz;
  v_today_end timestamptz := v_today_start + interval '1 day';
begin
  return jsonb_build_object(
    'role', v_role,
    'leads', case when v_role in ('admin', 'sales') then jsonb_build_object(
      'new', (select count(*) from public.site_leads where status = 'new'),
      'newToday', (select count(*) from public.site_leads where created_at >= v_today_start),
      'awaiting', (select count(*) from public.site_leads where status = 'new' and first_reply_at is null),
      'today', (select count(*) from public.site_leads where status not in ('won', 'irrelevant') and next_action_at < v_today_end),
      'overdue', (select count(*) from public.site_leads where status not in ('won', 'irrelevant') and next_action_at < now()),
      'open', (select count(*) from public.site_leads where status not in ('won', 'irrelevant')),
      'won30', (select count(*) from public.site_leads where status = 'won' and updated_at > now() - interval '30 days'),
      'byStatus', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from public.site_leads group by status) s),
      'bySource', (select coalesce(jsonb_object_agg(source, n), '{}'::jsonb) from (select source, count(*) n from public.site_leads where created_at > now() - interval '30 days' group by source) s),
      'series', (select jsonb_agg(jsonb_build_object('day', d::date, 'n', (select count(*) from public.site_leads l
                   where l.created_at >= d at time zone v_tz and l.created_at < (d + interval '1 day') at time zone v_tz)) order by d)
                 from generate_series((now() at time zone v_tz)::date - 13, (now() at time zone v_tz)::date, interval '1 day') d),
      'attention', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
                     select public.site_lead_json(l) x from public.site_leads l
                      where l.status = 'new' or (l.status not in ('won', 'irrelevant') and l.next_action_at < v_today_end)
                      order by case when l.next_action_at < now() then 0 when l.status = 'new' then 1 else 2 end, l.next_action_at nulls last, l.created_at desc
                      limit 6) s)
    ) else null end,
    'quiz', jsonb_build_object(
      'started', (select count(*) from public.site_quiz_sessions where started_at > now() - interval '30 days'),
      'completed', (select count(*) from public.site_quiz_sessions where completed_at is not null and started_at > now() - interval '30 days'),
      'sawDemo', (select count(*) from public.site_quiz_sessions where demo_seen_at is not null and started_at > now() - interval '30 days'),
      'requestedCall', (select count(*) from public.site_quiz_sessions where call_requested_at is not null and started_at > now() - interval '30 days')
    ),
    'content', jsonb_build_object(
      'drafts', (select count(*) from public.site_docs where published is distinct from draft)
              + (select count(*) from public.site_items where published is distinct from draft),
      'projects', (select count(*) from public.site_items where type = 'project' and published is not null),
      'services', (select count(*) from public.site_items where type = 'service' and published is not null),
      'media', (select count(*) from public.site_media)
    )
  );
end;
$$;

-- ───────────────────────── Team admin ─────────────────────────

create or replace function public.site_members_list()
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
begin
  perform public.site_require(array['admin']);
  return jsonb_build_object(
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', user_id, 'email', email, 'name', name, 'role', role, 'createdAt', created_at) order by created_at)
                         from public.site_members), '[]'::jsonb),
    'audit', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'at', a.at, 'by', a.actor_email, 'action', a.action, 'target', a.target, 'detail', a.detail) order by a.at desc)
                       from (select * from public.site_audit order by at desc limit 200) a), '[]'::jsonb)
  );
end;
$$;

-- Adds or changes a member. The person must already have a RIMOV login (auth user).
create or replace function public.site_member_set(p_email text, p_role text, p_name text default null)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v_user uuid; v_old text;
begin
  perform public.site_require(array['admin']);
  if p_role not in ('admin', 'editor', 'sales') then
    raise exception 'invalid' using errcode = '22023';
  end if;
  select id into v_user from auth.users where lower(email) = lower(btrim(p_email));
  if v_user is null then
    raise exception 'no such user' using errcode = 'P0002';
  end if;
  select role into v_old from public.site_members where user_id = v_user;
  if v_old = 'admin' and p_role <> 'admin' and (select count(*) from public.site_members where role = 'admin') = 1 then
    raise exception 'last admin' using errcode = '22023';
  end if;
  insert into public.site_members (user_id, email, name, role) values (v_user, lower(btrim(p_email)), nullif(btrim(p_name), ''), p_role)
  on conflict (user_id) do update set role = excluded.role, name = coalesce(excluded.name, public.site_members.name);
  perform public.site_log('team.role', lower(btrim(p_email)), jsonb_build_object('from', v_old, 'to', p_role));
  return public.site_members_list();
end;
$$;

create or replace function public.site_member_remove(p_user uuid)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v public.site_members;
begin
  perform public.site_require(array['admin']);
  select * into v from public.site_members where user_id = p_user;
  if v.user_id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if v.role = 'admin' and (select count(*) from public.site_members where role = 'admin') = 1 then
    raise exception 'last admin' using errcode = '22023';
  end if;
  delete from public.site_members where user_id = p_user;
  perform public.site_log('team.remove', v.email, jsonb_build_object('role', v.role));
  return public.site_members_list();
end;
$$;

-- ───────────────────────── Public (anon) ─────────────────────────

-- Fixed-window limiter. p_bucket is already hashed by the server.
create or replace function public.site_rate_hit(p_bucket text, p_limit integer)
returns boolean
language plpgsql volatile security definer
set search_path = public
as $$
declare v public.site_rate;
begin
  select * into v from public.site_rate where bucket = p_bucket for update;
  if v.bucket is null or v.window_start < now() - interval '1 minute' then
    insert into public.site_rate (bucket, window_start, hits) values (p_bucket, now(), 1)
    on conflict (bucket) do update set window_start = now(), hits = 1;
    return true;
  end if;
  if v.hits >= p_limit then
    return false;
  end if;
  update public.site_rate set hits = hits + 1 where bucket = p_bucket;
  return true;
end;
$$;

create or replace function public.site_public_content()
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object(
    'docs', coalesce((select jsonb_object_agg(key, published) from public.site_docs
                       where published is not null and key not like 'quiz%' and key not like 'demos%'), '{}'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'type', type, 'data', published, 'sort', sort, 'featured', featured) order by type, sort)
                       from public.site_items where published is not null), '[]'::jsonb),
    'media', coalesce((select jsonb_object_agg(path, jsonb_build_object('alt', alt, 'type', type)) from public.site_media), '{}'::jsonb)
  )
$$;

create or replace function public.site_public_quiz()
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object('version', published_version, 'quiz', published,
                            'demos', (select published from public.site_docs where key = 'demos'))
  from public.site_docs where key = 'quiz' and published is not null
$$;

create or replace function public.site_public_quiz_start(p_version integer)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v_id uuid;
begin
  insert into public.site_quiz_sessions (quiz_version) values (p_version) returning id into v_id;
  return jsonb_build_object('session', v_id);
end;
$$;

-- Stores the finished questionnaire and opens a demo link for it. The server
-- computed p_result from the published questionnaire (version p_version).
create or replace function public.site_public_quiz_submit(
  p_session uuid, p_version integer, p_answers jsonb, p_result jsonb,
  p_template text, p_business text, p_capabilities text[]
)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v public.site_quiz_sessions; v_token text := replace(gen_random_uuid()::text, '-', '');
begin
  if octet_length(coalesce(p_answers, '{}')::text) > 30000 or octet_length(coalesce(p_result, '{}')::text) > 30000 then
    raise exception 'invalid' using errcode = '22023';
  end if;
  select * into v from public.site_quiz_sessions where id = p_session for update;
  if v.id is null then
    insert into public.site_quiz_sessions (quiz_version) values (p_version) returning * into v;
  elsif v.completed_at is not null then
    -- Already submitted: return the same demo, never a second one.
    return jsonb_build_object('session', v.id, 'token', v.demo_token);
  end if;
  insert into public.site_demo_links (token, template, business_name, capabilities, quiz_session, created_by_email)
  values (v_token, p_template, left(coalesce(nullif(btrim(p_business), ''), 'העסק שלך'), 120), coalesce(p_capabilities, '{}'), v.id, 'questionnaire');
  update public.site_quiz_sessions
     set completed_at = now(), quiz_version = p_version, answers = p_answers, result = p_result, demo_token = v_token
   where id = v.id;
  return jsonb_build_object('session', v.id, 'token', v_token);
end;
$$;

-- The shared demo: template + business name + capabilities. No contact details, no notes.
create or replace function public.site_public_demo(p_token text)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare v public.site_demo_links;
begin
  if p_token !~ '^[0-9a-f]{32}$' then
    return null;
  end if;
  select * into v from public.site_demo_links where token = p_token;
  if v.token is null or v.revoked_at is not null then
    return null;
  end if;
  update public.site_demo_links set views = views + 1, last_viewed_at = now() where token = p_token;
  update public.site_quiz_sessions set demo_seen_at = coalesce(demo_seen_at, now()) where id = v.quiz_session;
  return jsonb_build_object(
    'template', v.template, 'businessName', v.business_name, 'capabilities', to_jsonb(v.capabilities),
    'demos', (select published from public.site_docs where key = 'demos'),
    'capabilityInfo', (select published -> 'capabilities' from public.site_docs where key = 'quiz'),
    'callRequested', exists (select 1 from public.site_quiz_sessions s where s.id = v.quiz_session and s.call_requested_at is not null)
                     or v.lead_id is not null
  );
end;
$$;

-- Contact form, service page form, or "I want a call" from a demo.
-- p_data: {source, sourceDetail, businessName, contactName, phone, email, message, demoToken}
create or replace function public.site_public_lead(p_data jsonb)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare
  v_source text := coalesce(p_data ->> 'source', 'contact');
  v_token text := nullif(p_data ->> 'demoToken', '');
  v_demo public.site_demo_links;
  v_session public.site_quiz_sessions;
  v_id uuid;
  v_needs text[] := '{}';
begin
  if v_source not in ('contact', 'service', 'quiz') then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if v_token is not null then
    select * into v_demo from public.site_demo_links where token = v_token and revoked_at is null;
    if v_demo.token is null then
      raise exception 'invalid' using errcode = '22023';
    end if;
    -- One lead per demo: asking twice adds a note to the same card.
    if v_demo.lead_id is not null then
      insert into public.site_lead_events (lead_id, actor_email, kind, body)
      values (v_demo.lead_id, 'אתר', 'note', jsonb_build_object('text', 'ביקש שוב שיחה מההדמיה' ||
              coalesce(': ' || nullif(btrim(p_data ->> 'message'), ''), '')));
      update public.site_leads set updated_at = now() where id = v_demo.lead_id;
      return jsonb_build_object('lead', v_demo.lead_id, 'again', true);
    end if;
    select * into v_session from public.site_quiz_sessions where id = v_demo.quiz_session;
    v_needs := coalesce(v_demo.capabilities, '{}');
  end if;

  insert into public.site_leads (source, source_detail, business_name, contact_name, phone, email, message, industry, needs,
                                 quiz_session, quiz_version, demo_token)
  values (
    case when v_token is not null then 'quiz' else v_source end,
    left(nullif(btrim(p_data ->> 'sourceDetail'), ''), 120),
    left(coalesce(nullif(btrim(p_data ->> 'businessName'), ''), case when v_demo.business_name <> 'העסק שלך' then v_demo.business_name end), 120),
    left(nullif(btrim(p_data ->> 'contactName'), ''), 120),
    left(nullif(btrim(p_data ->> 'phone'), ''), 40),
    left(nullif(btrim(lower(p_data ->> 'email')), ''), 200),
    left(nullif(btrim(p_data ->> 'message'), ''), 4000),
    left(v_session.result ->> 'industryLabel', 80),
    v_needs,
    v_session.id, v_session.quiz_version, v_token
  )
  returning id into v_id;

  insert into public.site_lead_events (lead_id, actor_email, kind, body)
  values (v_id, 'אתר', 'created', jsonb_build_object('source', case when v_token is not null then 'quiz' else v_source end));
  if v_token is not null then
    update public.site_demo_links set lead_id = v_id where token = v_token;
    update public.site_quiz_sessions set call_requested_at = now(), lead_id = v_id where id = v_session.id;
  end if;
  return jsonb_build_object('lead', v_id, 'again', false);
end;
$$;

-- ───────────────────────── Storage (public bucket for the site) ─────────────────────────
-- site-media/{uuid}.{ext}: public read (the site shows these files); only content
-- editors can upload or delete.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media', 'site-media', true, 209715200,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do nothing;

create policy site_media_editor_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'site-media' and public.site_role() in ('admin', 'editor'));
create policy site_media_editor_update on storage.objects for update to authenticated
  using (bucket_id = 'site-media' and public.site_role() in ('admin', 'editor'));
create policy site_media_editor_delete on storage.objects for delete to authenticated
  using (bucket_id = 'site-media' and public.site_role() in ('admin', 'editor'));
create policy site_media_editor_select on storage.objects for select to authenticated
  using (bucket_id = 'site-media' and public.site_role() in ('admin', 'editor'));

-- ───────────────────────── First-run content ─────────────────────────

-- Inserts the starting content (the site's current copy) the first time an admin
-- opens the area. Existing docs are never overwritten. p_live: keys published at once.
create or replace function public.site_seed(p_docs jsonb, p_items jsonb, p_live text[])
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare d record; v_added integer := 0; it jsonb;
begin
  perform public.site_require(array['admin']);
  for d in select key, value from jsonb_each(coalesce(p_docs, '{}'::jsonb)) loop
    if not exists (select 1 from public.site_docs where key = d.key) then
      insert into public.site_docs (key, draft, published, published_at, published_version, updated_by_email)
      values (d.key, d.value,
              case when d.key = any (p_live) then d.value end,
              case when d.key = any (p_live) then now() end,
              case when d.key = any (p_live) then 1 else 0 end,
              'התקנה ראשונית');
      if d.key = any (p_live) then
        insert into public.site_versions (key, version, data, by_email) values (d.key, 1, d.value, 'התקנה ראשונית');
      end if;
      v_added := v_added + 1;
    end if;
  end loop;
  if not exists (select 1 from public.site_items) then
    for it in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
      insert into public.site_items (type, draft, published, published_at, version, sort, featured, updated_by_email)
      values (it ->> 'type', it -> 'data',
              case when (it ->> 'live')::boolean then it -> 'data' end,
              case when (it ->> 'live')::boolean then now() end,
              case when (it ->> 'live')::boolean then 1 else 0 end,
              coalesce((it ->> 'sort')::integer, 0), coalesce((it ->> 'featured')::boolean, false), 'התקנה ראשונית');
      v_added := v_added + 1;
    end loop;
  end if;
  if v_added > 0 then
    perform public.site_log('content.seed', null, jsonb_build_object('added', v_added));
  end if;
  return jsonb_build_object('added', v_added);
end;
$$;

-- ───────────────────────── Privileges ─────────────────────────

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'site\_%'
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;

-- Only these are callable without a login (the public endpoints use the anon key).
grant execute on function
  public.site_rate_hit(text, integer),
  public.site_public_content(),
  public.site_public_quiz(),
  public.site_public_quiz_start(integer),
  public.site_public_quiz_submit(uuid, integer, jsonb, jsonb, text, text, text[]),
  public.site_public_demo(text),
  public.site_public_lead(jsonb)
to anon;
