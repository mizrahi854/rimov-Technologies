-- ביקורות מכל המקורות, בקשות לביקורת, שעות עבודה ורווחיות, פרטי עסקה על ליד ורשימת מעקב יומית.

-- ───────────────────────── Reviews ─────────────────────────
create table public.crm_review_requests (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  token       text not null unique default replace(gen_random_uuid()::text, '-', ''),
  client_id   uuid not null references public.crm_clients (id) on delete cascade,
  project_id  uuid references public.crm_projects (id) on delete set null,
  channel     text not null default 'whatsapp' check (channel in ('whatsapp', 'email', 'link')),
  sent_at     timestamptz,
  opened_at   timestamptz,
  -- the client pressed the button to write there; whether they did, only the other site knows
  went_to     text[] not null default '{}',
  received_at timestamptz
);
create index crm_review_requests_client on public.crm_review_requests (client_id, created_at desc);

create table public.crm_site_reviews (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  source        text not null check (source in ('google', 'b144', 'direct', 'other')),
  source_label  text check (char_length(source_label) <= 60),
  source_url    text check (source_url ~ '^https://' and char_length(source_url) <= 600),
  key           text not null unique,
  name          text not null check (char_length(btrim(name)) between 1 and 80),
  business      text check (char_length(business) <= 100),
  stars         smallint check (stars between 1 and 5),
  body          text not null default '' check (char_length(body) <= 4000),
  day           date not null default public.crm_today(),
  photo         text check (photo ~ '^data:image/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$' and char_length(photo) <= 160000),
  client_id     uuid references public.crm_clients (id) on delete set null,
  project_id    uuid references public.crm_projects (id) on delete set null,
  request_id    uuid references public.crm_review_requests (id) on delete set null,
  state         text not null default 'new' check (state in ('new', 'published', 'hidden')),
  hidden_reason text check (char_length(hidden_reason) <= 200),
  pinned        boolean not null default false,
  published_at  timestamptz,
  constraint crm_site_reviews_hidden check (state <> 'hidden' or char_length(btrim(coalesce(hidden_reason, ''))) >= 2)
);
create index crm_site_reviews_state on public.crm_site_reviews (state, day desc);
alter table public.crm_review_requests enable row level security;
alter table public.crm_site_reviews enable row level security;
revoke all on public.crm_review_requests, public.crm_site_reviews from public, anon, authenticated;

-- auto: 'verified' = a review that came through a link sent to a client; 'all' = every review sent on the site; 'none' = the owner publishes.
-- The number of stars never decides.
insert into public.crm_settings (key, value) values ('reviews', '{"auto": "verified", "show": 6, "b144Url": ""}'::jsonb) on conflict (key) do nothing;

create or replace function public.crm_review_key(p_source text, p_name text, p_body text, p_external text default null)
returns text language sql immutable set search_path = public as $$
  select p_source || ':' || coalesce(nullif(btrim(p_external), ''), md5(lower(regexp_replace(coalesce(p_name, '') || '|' || coalesce(p_body, ''), '\s+', ' ', 'g')))) $$;

-- The same words by the same person on two sites are shown once.
create or replace function public.crm_reviews_live()
returns setof public.crm_site_reviews language sql stable security definer set search_path = public as $$
  select distinct on (case when r.body = '' then r.id::text else lower(regexp_replace(r.name || '|' || r.body, '\s+', ' ', 'g')) end) r.*
    from public.crm_site_reviews r where r.state = 'published'
   order by case when r.body = '' then r.id::text else lower(regexp_replace(r.name || '|' || r.body, '\s+', ' ', 'g')) end, array_position(array['google', 'b144', 'direct', 'other'], r.source)
$$;

create or replace function public.crm_reviews_public()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'show', coalesce((select (value ->> 'show')::integer from public.crm_settings where key = 'reviews'), 6),
    'b144Url', coalesce((select value ->> 'b144Url' from public.crm_settings where key = 'reviews'), ''),
    -- the whole Google profile, as the last loaded file said (stars without words included)
    'google', (select value from public.crm_settings where key = 'google_stats'),
    'rating', (select round(avg(stars), 2) from public.crm_reviews_live() where stars is not null),
    'total', (select count(*) from public.crm_reviews_live()),
    'rated', (select count(*) from public.crm_reviews_live() where stars is not null),
    'reviews', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'source', r.source, 'sourceLabel', r.source_label, 'name', r.name, 'business', r.business, 'stars', r.stars,
                 'text', r.body, 'day', r.day, 'photo', r.photo) order by r.pinned desc, r.day desc, r.created_at desc) from (select * from public.crm_reviews_live() where body <> '' limit 200) r), '[]'::jsonb))
$$;

create or replace function public.crm_reviews_all()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return jsonb_build_object('rules', (select value from public.crm_settings where key = 'reviews'), 'google', (select value from public.crm_settings where key = 'google_stats'),
    'rating', public.crm_reviews_public() -> 'rating',
    'reviews', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'source', r.source, 'sourceLabel', r.source_label, 'sourceUrl', r.source_url, 'name', r.name, 'business', r.business,
        'stars', r.stars, 'text', r.body, 'day', r.day, 'photo', r.photo, 'state', r.state, 'hiddenReason', r.hidden_reason, 'pinned', r.pinned, 'clientId', r.client_id,
        'projectId', r.project_id, 'projectTitle', (select title from public.crm_projects where id = r.project_id), 'verified', r.request_id is not null) order by r.state = 'new' desc, r.pinned desc, r.day desc, r.created_at desc)
      from public.crm_site_reviews r), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'token', q.token, 'clientId', q.client_id, 'clientName', c.name, 'projectTitle', (select title from public.crm_projects where id = q.project_id),
        'channel', q.channel, 'createdAt', q.created_at, 'sentAt', q.sent_at, 'openedAt', q.opened_at, 'wentTo', to_jsonb(q.went_to), 'receivedAt', q.received_at) order by q.created_at desc)
      from (select * from public.crm_review_requests order by created_at desc limit 200) q join public.crm_clients c on c.id = q.client_id), '[]'::jsonb),
    'clients', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name,
        'phone', (select coalesce(t.phone_e164, t.phone_display) from public.crm_contacts t where t.client_id = x.id and t.archived_at is null order by t.primary_contact desc limit 1)) order by x.name)
      from public.crm_clients x where x.archived_at is null), '[]'::jsonb),
    'projects', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', title, 'clientId', client_id) order by title) from public.crm_projects where archived_at is null), '[]'::jsonb));
end $$;

-- Real reviews copied from a source: [{source, externalId, name, business, stars, text, day, url, sourceLabel}]. Known ones are left as they are.
create or replace function public.crm_reviews_import(p_list jsonb, p_publish boolean default false, p_stats jsonb default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r jsonb; n integer := 0; k integer := 0; v_body text;
begin
  perform public.crm_require_owner();
  if jsonb_typeof(p_list) <> 'array' or jsonb_array_length(p_list) not between 1 and 2000 then raise exception 'list' using errcode = '22023'; end if;
  for r in select * from jsonb_array_elements(p_list) loop
    if r ->> 'source' not in ('google', 'b144', 'other') then raise exception 'source' using errcode = '22023'; end if;
    v_body := btrim(coalesce(r ->> 'text', ''));
    insert into public.crm_site_reviews (source, source_label, source_url, key, name, business, stars, body, day, state, published_at)
    values (r ->> 'source', nullif(btrim(r ->> 'sourceLabel'), ''), nullif(btrim(r ->> 'url'), ''), public.crm_review_key(r ->> 'source', btrim(r ->> 'name'), v_body, r ->> 'externalId'),
            btrim(r ->> 'name'), nullif(btrim(r ->> 'business'), ''), nullif(r ->> 'stars', '')::smallint, v_body, coalesce(nullif(r ->> 'day', '')::date, public.crm_today()),
            case when p_publish then 'published' else 'new' end, case when p_publish then now() end)
    on conflict (key) do nothing;
    if found then n := n + 1; else k := k + 1; end if;
  end loop;
  if p_stats is not null then
    insert into public.crm_settings (key, value) values ('google_stats', jsonb_build_object('rating', (p_stats ->> 'rating')::numeric, 'total', (p_stats ->> 'total')::integer, 'at', public.crm_today()))
    on conflict (key) do update set value = excluded.value, updated_at = now();
  end if;
  perform public.crm_log('reviews.import', 'review', 'list', null, jsonb_build_object('added', n, 'known', k));
  return jsonb_build_object('added', n, 'known', k);
end $$;

-- Publish, hide with a reason, pin, link to a project. The words, the name and the stars are never edited.
create or replace function public.crm_review_set(p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_project uuid := nullif(p_data ->> 'projectId', '')::uuid;
begin
  perform public.crm_require_owner();
  if p_data ->> 'state' = 'hidden' and char_length(btrim(coalesce(p_data ->> 'reason', ''))) < 2 then raise exception 'reason' using errcode = '22023', hint = 'reason'; end if;
  update public.crm_site_reviews set
    state = coalesce(nullif(p_data ->> 'state', ''), state),
    hidden_reason = case when p_data ->> 'state' = 'hidden' then btrim(p_data ->> 'reason') when p_data ? 'state' then null else hidden_reason end,
    published_at = case when p_data ->> 'state' = 'published' then coalesce(published_at, now()) else published_at end,
    pinned = coalesce((p_data ->> 'pinned')::boolean, pinned),
    project_id = case when p_data ? 'projectId' then v_project else project_id end,
    client_id = case when p_data ? 'projectId' and v_project is not null then (select client_id from public.crm_projects where id = v_project) else client_id end
   where id = p_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform public.crm_log('review.set', 'review', p_id::text, null, p_data - 'reason');
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.crm_review_rules(p_rules jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v jsonb;
begin
  perform public.crm_require_owner();
  if p_rules ->> 'auto' not in ('verified', 'all', 'none') or (p_rules ->> 'show')::integer not between 1 and 30
     or (coalesce(p_rules ->> 'b144Url', '') <> '' and p_rules ->> 'b144Url' !~ '^https://([a-z0-9-]+\.)*b144\.co\.il(/.*)?$') then raise exception 'rules' using errcode = '22023'; end if;
  update public.crm_settings set updated_at = now(), value = jsonb_build_object('auto', p_rules ->> 'auto', 'show', (p_rules ->> 'show')::integer, 'b144Url', coalesce(p_rules ->> 'b144Url', ''))
   where key = 'reviews' returning value into v;
  return v;
end $$;

-- A personal link for a client. p_sent: the owner opened the message to send it.
create or replace function public.crm_review_request(p_client uuid, p_project uuid default null, p_channel text default 'whatsapp', p_id uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare q public.crm_review_requests; v_token text;
begin
  perform public.crm_require_owner();
  if p_id is not null then
    update public.crm_review_requests set sent_at = coalesce(sent_at, now()), channel = p_channel where id = p_id returning * into q;
    if q.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
    perform public.crm_activity(q.client_id, 'note', 'נשלחה בקשה לביקורת', q.project_id, null, 'system', 'review-request:' || q.id);
    update public.crm_reviews set asked_at = coalesce(asked_at, now()) where project_id = q.project_id;
    update public.crm_reminders set state = 'done', done_at = now() where project_id = q.project_id and state = 'open' and label like 'לבקש המלצה%';
  else
    if not exists (select 1 from public.crm_clients where id = p_client) or (p_project is not null and not exists (select 1 from public.crm_projects where id = p_project and client_id = p_client)) then
      raise exception 'not found' using errcode = 'P0002';
    end if;
    -- an unanswered link is used again instead of piling up
    select * into q from public.crm_review_requests where client_id = p_client and project_id is not distinct from p_project and received_at is null order by created_at desc limit 1;
    if q.id is null then
      -- a project keeps the one link it already has, so its page knows when the answer arrives
      if p_project is not null then
        perform public.crm_review_ask(p_project, false);
        select r.token into v_token from public.crm_reviews r where r.project_id = p_project and r.received_at is null and not exists (select 1 from public.crm_review_requests x where x.token = r.token);
      end if;
      insert into public.crm_review_requests (token, client_id, project_id, channel) values (coalesce(v_token, replace(gen_random_uuid()::text, '-', '')), p_client, p_project, p_channel) returning * into q;
    end if;
  end if;
  return jsonb_build_object('id', q.id, 'token', q.token, 'sentAt', q.sent_at);
end $$;

-- What the public page knows about a link: a first name to greet, nothing else. p_event: open | google | b144
create or replace function public.crm_review_visit(p_token text, p_event text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare q public.crm_review_requests; v_name text;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' or p_event not in ('open', 'google', 'b144') then return null; end if;
  if not public.site_rate_hit('review-visit:' || left(p_token, 12), 60) then return null; end if;
  select * into q from public.crm_review_requests where token = p_token for update;
  if q.id is null then
    -- links sent from a project before this module
    if not exists (select 1 from public.crm_reviews where token = p_token) then return null; end if;
    insert into public.crm_review_requests (token, client_id, project_id, channel, sent_at, received_at) select token, client_id, project_id, 'link', asked_at, received_at from public.crm_reviews where token = p_token returning * into q;
  end if;
  update public.crm_review_requests set opened_at = coalesce(opened_at, now()),
         went_to = case when p_event = 'open' or p_event = any (went_to) then went_to else array_append(went_to, p_event) end where id = q.id;
  select t.name into v_name from public.crm_contacts t where t.client_id = q.client_id and t.archived_at is null order by t.primary_contact desc limit 1;
  return jsonb_build_object('name', split_part(coalesce(v_name, ''), ' ', 1), 'done', q.received_at is not null);
end $$;

-- p_data: name, business, stars, text, photo, consent. p_bucket: a hash of the sender, for the limit only.
create or replace function public.crm_review_submit(p_data jsonb, p_token text default null, p_bucket text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare q public.crm_review_requests; v_id uuid; v_auto text; v_live boolean; v_name text := btrim(coalesce(p_data ->> 'name', '')); v_body text := btrim(coalesce(p_data ->> 'text', ''));
  v_stars integer; v_photo text := nullif(p_data ->> 'photo', '');
begin
  if jsonb_typeof(p_data) is distinct from 'object' or char_length(v_name) not between 2 and 80 or char_length(v_body) not between 5 and 2000 or char_length(coalesce(p_data ->> 'business', '')) > 100
     or coalesce(p_data ->> 'stars', '') !~ '^[1-5]$' or not coalesce((p_data ->> 'consent')::boolean, false)
     or (v_photo is not null and (v_photo !~ '^data:image/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$' or char_length(v_photo) > 160000)) then
    raise exception 'invalid' using errcode = '22023';
  end if;
  v_stars := (p_data ->> 'stars')::integer;
  if not public.site_rate_hit('review-submit:' || left(coalesce(p_bucket, 'x'), 40), 5) or not public.site_rate_hit('review-submit:all', 60) then raise exception 'rate' using errcode = 'RL429'; end if;
  if p_token ~ '^[0-9a-f]{32}$' then
    select * into q from public.crm_review_requests where token = p_token for update;
    if q.received_at is not null then return jsonb_build_object('ok', true, 'already', true); end if;
  end if;
  select value ->> 'auto' into v_auto from public.crm_settings where key = 'reviews';
  -- a link inside the text is the one thing that always waits for the owner; stars are never a reason
  v_live := (v_auto = 'all' or (v_auto = 'verified' and q.id is not null)) and (v_body || v_name) !~* '(https?://|www\.|<[a-z])';
  insert into public.crm_site_reviews (source, key, name, business, stars, body, photo, client_id, project_id, request_id, state, published_at)
  values ('direct', public.crm_review_key('direct', v_name, v_body), v_name, nullif(btrim(p_data ->> 'business'), ''), v_stars, v_body, v_photo, q.client_id, q.project_id, q.id,
          case when v_live then 'published' else 'new' end, case when v_live then now() end)
  on conflict (key) do nothing returning id into v_id;
  if v_id is null then return jsonb_build_object('ok', true, 'already', true); end if;
  if q.id is not null then
    update public.crm_review_requests set received_at = now(), opened_at = coalesce(opened_at, now()) where id = q.id;
    update public.crm_reviews set received_at = now(), name = left(v_name, 60), quote = left(v_body, 600), consent = true where token = p_token and received_at is null;
    update public.crm_reminders set state = 'done', done_at = now() where project_id = q.project_id and state = 'open' and label like 'לבקש המלצה%';
    perform public.crm_activity(q.client_id, 'note', 'הלקוח כתב ביקורת (' || v_stars || ' כוכבים)', q.project_id, null, 'system', 'review:' || v_id, 'הלקוח');
  end if;
  perform public.crm_notify('review:' || v_id, 'review', 'ביקורת חדשה מ' || v_name, v_stars || ' כוכבים · ' || case when v_live then 'עלתה לאתר' else 'מחכה לאישור שלך' end, '/crm/reviews', 'review', v_id);
  return jsonb_build_object('ok', true, 'live', v_live);
end $$;

-- What was already loaded and picked in ניהול האתר moves here with the same choice.
insert into public.crm_site_reviews (source, key, name, stars, body, day, state, published_at, pinned)
select 'google', 'google:' || (g ->> 'id'), coalesce(nullif(btrim(g ->> 'name'), ''), 'משתמש Google'), (g ->> 'stars')::smallint, coalesce(g ->> 'text', ''),
       coalesce(nullif(g ->> 'at', '')::date, public.crm_today()), case when x.picked then 'published' else 'new' end, case when x.picked then now() end, false
  from public.site_docs d, lateral jsonb_array_elements(coalesce(d.published -> 'google', d.draft -> 'google', '[]'::jsonb)) g,
       lateral (select coalesce(d.published -> 'picked', '[]'::jsonb) ? (g ->> 'id') picked) x
 where d.key = 'live:reviews' on conflict (key) do nothing;
insert into public.crm_settings (key, value)
select 'google_stats', coalesce(d.published -> 'stats', d.draft -> 'stats') from public.site_docs d where d.key = 'live:reviews' and jsonb_typeof(coalesce(d.published -> 'stats', d.draft -> 'stats')) = 'object'
on conflict (key) do nothing;
insert into public.crm_site_reviews (source, key, name, business, body, state, published_at)
select 'direct', 'direct:item-' || i.id, left(btrim(i.published ->> 'name'), 80), left(nullif(btrim(i.published ->> 'role'), ''), 100), btrim(i.published ->> 'quote'), 'published', now()
  from public.site_items i join public.site_docs d on d.key = 'live:reviews' and d.published -> 'picked' ? ('t:' || i.id)
 where i.type = 'testimonial' and btrim(coalesce(i.published ->> 'name', '')) <> '' and btrim(coalesce(i.published ->> 'quote', '')) <> '' on conflict (key) do nothing;

-- ───────────────────────── Time ─────────────────────────
create table public.crm_time_entries (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  project_id uuid not null references public.crm_projects (id) on delete cascade,
  started_at timestamptz not null,
  ended_at   timestamptz check (ended_at >= started_at),
  by_hand    boolean not null default false,
  note       text check (char_length(note) <= 500)
);
create unique index crm_time_running on public.crm_time_entries ((true)) where ended_at is null;
create index crm_time_project on public.crm_time_entries (project_id, started_at desc);
alter table public.crm_time_entries enable row level security;
revoke all on public.crm_time_entries from public, anon, authenticated;
alter table public.crm_projects add column done_on date;
update public.crm_projects set done_on = public.crm_il(updated_at) where status = 'done';
alter table public.crm_projects add column planned_minutes integer check (planned_minutes between 1 and 600000);

create or replace function public.crm_minutes(t public.crm_time_entries) returns integer language sql stable set search_path = public as
$$ select round(extract(epoch from coalesce(t.ended_at, now()) - t.started_at) / 60)::integer $$;

create or replace function public.crm_time_get()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return jsonb_build_object('today', public.crm_today(),
    'running', (select jsonb_build_object('id', t.id, 'projectId', t.project_id, 'projectTitle', p.title, 'startedAt', t.started_at, 'note', t.note) from public.crm_time_entries t join public.crm_projects p on p.id = t.project_id where t.ended_at is null),
    'entries', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'projectId', t.project_id, 'day', public.crm_il(t.started_at), 'startedAt', t.started_at, 'endedAt', t.ended_at, 'minutes', public.crm_minutes(t), 'byHand', t.by_hand, 'note', t.note) order by t.started_at desc)
                         from (select * from public.crm_time_entries where ended_at is not null order by started_at desc limit 1000) t), '[]'::jsonb),
    -- money of the project only: each shekel belongs to one row, like in the ledger
    'projects', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'kind', p.kind, 'status', p.status, 'clientId', p.client_id, 'clientName', c.name, 'priceAgorot', p.fixed_price_agorot, 'plannedMinutes', p.planned_minutes,
        'minutes', coalesce((select sum(public.crm_minutes(t)) from public.crm_time_entries t where t.project_id = p.id and t.ended_at is not null), 0),
        'receivedAgorot', coalesce((select sum(public.crm_charge_paid(h.id)) from public.crm_charges h where h.project_id = p.id), 0) + coalesce((select sum(i.amount_agorot) from public.crm_incomes i where i.project_id = p.id and i.status = 'received' and i.archived_at is null), 0),
        'waitingAgorot', coalesce((select sum(h.amount_agorot - public.crm_charge_paid(h.id)) from public.crm_charges h where h.project_id = p.id and h.cancelled_at is null), 0) + coalesce((select sum(i.amount_agorot) from public.crm_incomes i where i.project_id = p.id and i.status <> 'received' and i.archived_at is null), 0),
        'expensesAgorot', coalesce((select sum(e.amount_agorot) from public.crm_expenses e where e.project_id = p.id and e.status = 'approved' and e.currency = 'ILS'), 0)) order by p.status = 'done', p.created_at desc)
      from public.crm_projects p join public.crm_clients c on c.id = p.client_id where p.status <> 'cancelled'), '[]'::jsonb));
end $$;

create or replace function public.crm_time_start(p_project uuid, p_note text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  if not exists (select 1 from public.crm_projects where id = p_project) then raise exception 'not found' using errcode = 'P0002'; end if;
  update public.crm_time_entries set ended_at = now() where ended_at is null;
  insert into public.crm_time_entries (project_id, started_at, note) values (p_project, now(), nullif(btrim(p_note), ''));
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.crm_time_stop(p_note text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  update public.crm_time_entries set ended_at = now(), note = coalesce(nullif(btrim(p_note), ''), note) where ended_at is null;
  return jsonb_build_object('ok', found);
end $$;
-- p_data: projectId, day, minutes, note
create or replace function public.crm_time_save(p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_start timestamptz := ((p_data ->> 'day')::date + time '09:00') at time zone 'Asia/Jerusalem'; v_min integer := (p_data ->> 'minutes')::integer; v_id uuid := p_id;
begin
  perform public.crm_require_owner();
  if v_min is null or v_min not between 1 and 1440 or (p_data ->> 'day')::date > public.crm_today() then raise exception 'time' using errcode = '22023', hint = 'time'; end if;
  if v_id is null then
    insert into public.crm_time_entries (project_id, started_at, ended_at, by_hand, note)
    values ((p_data ->> 'projectId')::uuid, v_start, v_start + make_interval(mins => v_min), true, nullif(btrim(p_data ->> 'note'), '')) returning id into v_id;
  else
    update public.crm_time_entries set project_id = (p_data ->> 'projectId')::uuid, note = nullif(btrim(p_data ->> 'note'), ''),
      started_at = case when public.crm_il(started_at) = (p_data ->> 'day')::date then started_at else v_start end,
      ended_at = case when public.crm_il(started_at) = (p_data ->> 'day')::date then started_at else v_start end + make_interval(mins => v_min), by_hand = true where id = v_id and ended_at is not null;
    if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  end if;
  return jsonb_build_object('id', v_id);
end $$;
create or replace function public.crm_time_delete(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  delete from public.crm_time_entries where id = p_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- ───────────────────────── Leads: the deal and the follow-up ─────────────────────────
alter table public.site_leads
  add column deal_agorot bigint check (deal_agorot >= 0),
  add column chance smallint check (chance between 0 and 100),
  add column lost_reason text check (char_length(lost_reason) <= 300);

create or replace function public.crm_lead_deal(p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  update public.site_leads set updated_at = now(),
    deal_agorot = case when p_data ? 'dealAgorot' then nullif(p_data ->> 'dealAgorot', '')::bigint else deal_agorot end,
    chance = case when p_data ? 'chance' then nullif(p_data ->> 'chance', '')::smallint else chance end,
    lost_reason = case when p_data ? 'lostReason' then nullif(btrim(p_data ->> 'lostReason'), '') else lost_reason end where id = p_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.crm_lead_last_contact(p_id uuid)
returns timestamptz language sql stable security definer set search_path = public as $$
  select greatest((select max(e.at) from public.site_lead_events e where e.lead_id = p_id and e.kind = 'contact'),
                  (select max(e.at) from public.site_lead_events e where e.lead_id = p_id and e.kind = 'note' and not e.body ? 'auto'),
                  (select max(p.sent_at) from public.crm_prospects p where p.lead_id = p_id), (select q.sent_at from public.crm_quotes q where q.lead_id = p_id)) $$;

create or replace function public.crm_lead_history(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(x order by x ->> 'at' desc) from (
    select jsonb_build_object('at', e.at, 'kind', e.kind, 'text', e.body ->> 'text', 'body', e.body - 'text') x from public.site_lead_events e where e.lead_id = p_id
    union all select jsonb_build_object('at', p.sent_at, 'kind', 'sent', 'text', p.message, 'body', '{}'::jsonb) from public.crm_prospects p where p.lead_id = p_id and p.sent_at is not null
    union all select jsonb_build_object('at', q.sent_at, 'kind', 'quote', 'text', null, 'body', '{}'::jsonb) from public.crm_quotes q where q.lead_id = p_id and q.sent_at is not null) h), '[]'::jsonb);
end $$;

create or replace function public.crm_leads()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(public.site_lead_json(l) || jsonb_build_object(
      'dealAgorot', l.deal_agorot, 'chance', l.chance, 'lostReason', l.lost_reason, 'lastContactAt', public.crm_lead_last_contact(l.id),
      'clientId', (select k.client_id from public.crm_lead_links k where k.lead_source_id = l.id),
      'quote', (select public.crm_quote_json(q) from public.crm_quotes q where q.lead_id = l.id),
      'prospectId', (select p.id from public.crm_prospects p where p.lead_id = l.id limit 1),
      'prospect', (select public.crm_prospect_json(p) from public.crm_prospects p where p.lead_id = l.id limit 1),
      'lastNote', (select jsonb_build_object('text', e.body ->> 'text', 'at', e.at, 'kind', e.kind) from public.site_lead_events e
                    where e.lead_id = l.id and e.kind in ('note', 'contact') and not e.body ? 'auto' order by e.at desc limit 1))
    order by l.next_action_at nulls last, l.created_at desc)
    from (select * from public.site_leads order by created_at desc limit 500) l), '[]'::jsonb);
end $$;

-- Who to get back to today, one row per person, the most urgent reason first.
create or replace function public.crm_followups()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_end timestamptz := (public.crm_today() + 1)::timestamp at time zone 'Asia/Jerusalem';
begin
  perform public.crm_require_owner();
  return jsonb_build_object('today', public.crm_today(), 'rows', coalesce((select jsonb_agg(x.j order by x.rank, x.j ->> 'since') from (
    select distinct on (l.id) z.rank, jsonb_build_object('kind', z.kind, 'type', 'lead', 'id', l.id, 'name', coalesce(l.contact_name, l.business_name, l.phone, l.email), 'business', l.business_name, 'phone', l.phone, 'email', l.email,
        'since', z.since, 'status', l.status, 'action', l.next_action, 'amountAgorot', l.deal_agorot, 'chance', l.chance, 'lastContactAt', public.crm_lead_last_contact(l.id),
        'quoteToken', q.token, 'quoteSentAt', q.sent_at, 'quoteSeenAt', q.last_seen_at, 'message', l.message, 'path', '/crm/leads?open=' || l.id,
        'last', (select e.body ->> 'text' from public.site_lead_events e where e.lead_id = l.id and e.kind in ('note', 'contact') and not e.body ? 'auto' order by e.at desc limit 1)) j
      from public.site_leads l left join public.crm_quotes q on q.lead_id = l.id,
           lateral (values (1, 'due', l.next_action_at, l.next_action_at < v_end),
                           (0, 'new', l.created_at, l.status = 'new'),
                           (2, 'quote', q.sent_at, q.sent_at < now() - interval '3 days' and l.status in ('proposal', 'quoting') and l.next_action_at is null),
                           (4, 'quiet', coalesce(public.crm_lead_last_contact(l.id), l.created_at), l.status in ('discovery', 'quoting', 'thinking', 'waiting', 'proposal') and l.next_action_at is null
                                        and coalesce(public.crm_lead_last_contact(l.id), l.created_at) < now() - interval '7 days')) z(rank, kind, since, yes)
     where z.yes and l.status not in ('won', 'irrelevant') order by l.id, z.rank) x), '[]'::jsonb)
    || coalesce((select jsonb_agg(y.j order by y.rank, y.j ->> 'since') from (
    select distinct on (c.id, z.kind) z.rank, jsonb_build_object('kind', z.kind, 'type', 'client', 'id', c.id, 'name', coalesce(t.name, c.name), 'business', c.name, 'phone', coalesce(t.phone_e164, t.phone_display), 'email', t.email,
        'since', z.since, 'action', z.label, 'amountAgorot', z.agorot, 'path', '/crm/clients/' || c.id, 'refId', z.ref,
        'lastContactAt', (select max(a.happened_at) from public.crm_activities a where a.client_id = c.id and a.kind in ('call', 'call_opened', 'whatsapp_opened', 'email_opened', 'meeting', 'note')), 'last',
        (select a.note from public.crm_activities a where a.client_id = c.id and a.kind in ('call', 'meeting', 'note') order by a.happened_at desc limit 1)) j
      from public.crm_clients c left join lateral (select * from public.crm_contacts t where t.client_id = c.id and t.archived_at is null order by t.primary_contact desc limit 1) t on true,
           lateral (select 1 rank, 'reminder' kind, r.due_at since, r.label, null::bigint agorot, r.id ref from public.crm_reminders r where r.client_id = c.id and r.state = 'open' and r.due_at < v_end
                    union all select 2, 'payment', h.due_on::timestamptz, h.title, h.amount_agorot - public.crm_charge_paid(h.id), h.id from public.crm_charges h where h.client_id = c.id and h.cancelled_at is null and h.due_on < public.crm_today() and h.amount_agorot > public.crm_charge_paid(h.id)
                    union all select 3, 'review', p.updated_at, p.title, null, p.id from public.crm_projects p where p.client_id = c.id and p.status = 'done'
                                and not exists (select 1 from public.crm_review_requests q where q.client_id = c.id) and not exists (select 1 from public.crm_reviews q where q.project_id = p.id and q.asked_at is not null)) z
     where c.archived_at is null order by c.id, z.kind, z.since) y), '[]'::jsonb));
end $$;

-- ───────────────────────── Goals ─────────────────────────
create or replace function public.crm_income_between(p_from date, p_to date)
returns table (client_id uuid, agorot bigint) language sql stable security definer set search_path = public as $$
  select p.client_id, p.amount_agorot from public.crm_payment_events p
   where p.kind = 'receipt' and public.crm_il(p.happened_at) between p_from and p_to and not exists (select 1 from public.crm_payment_events r where r.reverses_id = p.id)
  union all
  select i.client_id, i.amount_agorot from public.crm_incomes i where i.archived_at is null and i.status = 'received' and i.happened_on between p_from and p_to
$$;

create or replace function public.crm_metric(p_metric text, p_from date, p_to date)
returns bigint language sql stable security definer set search_path = public as $$
  select coalesce(case p_metric
    when 'income' then (select sum(agorot) from public.crm_income_between(p_from, p_to))
    when 'expenses' then (select sum(amount_agorot) from public.crm_expenses where status = 'approved' and currency = 'ILS' and issued_on between p_from and p_to)
    when 'profit' then greatest(0, coalesce((select sum(agorot) from public.crm_income_between(p_from, p_to)), 0) - coalesce((select sum(amount_agorot) from public.crm_expenses where status = 'approved' and currency = 'ILS' and issued_on between p_from and p_to), 0))
    when 'paying_clients' then (select count(distinct client_id) from public.crm_income_between(p_from, p_to))
    when 'care_clients' then (select count(distinct client_id) from public.crm_retainer_plans where state = 'active' and starts_on <= least(p_to, public.crm_today()) and (ends_on is null or ends_on >= least(p_to, public.crm_today())))
    when 'mrr' then (select sum(monthly_agorot) from public.crm_retainer_plans where state = 'active' and starts_on <= least(p_to, public.crm_today()) and (ends_on is null or ends_on >= least(p_to, public.crm_today())))
    when 'google_reviews' then greatest((select count(*) from public.crm_site_reviews where source = 'google' and state <> 'hidden' and day <= p_to), case when p_to >= public.crm_today() then (select (value ->> 'total')::bigint from public.crm_settings where key = 'google_stats') end)
    when 'reviews' then (select count(*) from public.crm_site_reviews where state <> 'hidden' and day between p_from and p_to)
    when 'instagram_followers' then (select value from public.crm_metrics where metric = 'instagram_followers' and day <= p_to order by day desc limit 1)
    when 'new_leads' then (select count(*) from public.site_leads where public.crm_il(created_at) between p_from and p_to)
    when 'deals' then (select count(distinct client_id) from public.crm_lead_links where public.crm_il(created_at) between p_from and p_to)
    when 'projects_done' then (select count(*) from public.crm_projects where status = 'done' and done_on between p_from and p_to)
    when 'tasks_done' then (select count(*) from public.crm_tasks where status = 'done' and public.crm_il(completed_at) between p_from and p_to)
    when 'hours' then (select round(sum(public.crm_minutes(t)) / 60.0)::bigint from public.crm_time_entries t where t.ended_at is not null and public.crm_il(t.started_at) between p_from and p_to)
    when 'content' then (select count(*) from public.crm_content where state = 'published' and archived_at is null and public.crm_il(published_at) between p_from and p_to)
  end, 0)
$$;

create or replace function public.crm_goal_value(g public.crm_goals, p_to date default null)
returns bigint language sql stable security definer set search_path = public as $$
  select case when g.metric = 'manual' then coalesce((select value from public.crm_goal_marks where goal_id = g.id and day <= coalesce(p_to, g.ends_on) order by day desc limit 1), 0)
              else public.crm_metric(g.metric, g.starts_on, least(coalesce(p_to, g.ends_on), g.ends_on)) end $$;

create or replace function public.crm_goals_get(p_year integer default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare y integer := coalesce(p_year, extract(year from public.crm_today())::integer); d0 date := make_date(y, 1, 1);
begin
  perform public.crm_require_owner();
  return jsonb_build_object('today', public.crm_today(), 'year', y,
    'years', (select coalesce(jsonb_agg(distinct extract(year from starts_on)::integer), '[]'::jsonb) from public.crm_goals),
    'goals', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'title', g.title, 'scope', g.scope, 'period', g.period, 'startsOn', g.starts_on, 'endsOn', g.ends_on, 'metric', g.metric, 'unit', g.unit,
        'target', g.target, 'note', g.note, 'achievedAt', g.achieved_at, 'archivedAt', g.archived_at, 'value', public.crm_goal_value(g),
        'start', case when g.metric = 'instagram_followers' then coalesce(nullif(public.crm_metric(g.metric, g.starts_on, g.starts_on - 1), 0), (select value from public.crm_metrics where metric = g.metric and day >= g.starts_on order by day limit 1), 0)
                      when g.metric in ('google_reviews', 'care_clients', 'mrr') then public.crm_metric(g.metric, g.starts_on, g.starts_on - 1) else 0 end,
        'series', case when g.period = 'year' then (select jsonb_agg(public.crm_goal_value(g, (m + interval '1 month - 1 day')::date) order by m) from generate_series(g.starts_on::timestamp, least(g.ends_on, public.crm_today())::timestamp, interval '1 month') m) end)
        order by g.period = 'year' desc, g.starts_on, g.created_at) from public.crm_goals g where extract(year from g.starts_on) = y or extract(year from g.ends_on) = y), '[]'::jsonb),
    'income', (select jsonb_agg(public.crm_metric('income', m::date, (m + interval '1 month - 1 day')::date) order by m) from generate_series(d0::timestamp, d0 + interval '11 months', interval '1 month') m),
    'instagram', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'value', value) order by day) from public.crm_metrics where metric = 'instagram_followers' and day between d0 - 31 and d0 + 365), '[]'::jsonb));
end $$;

-- p_data: title, scope, period, startsOn, endsOn, metric, unit, target, note, archived
create or replace function public.crm_goal_save(p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid := p_id;
begin
  perform public.crm_require_owner();
  if v_id is null then
    insert into public.crm_goals (title, scope, period, starts_on, ends_on, metric, unit, target, note)
    values (btrim(p_data ->> 'title'), coalesce(nullif(p_data ->> 'scope', ''), 'business'), p_data ->> 'period', (p_data ->> 'startsOn')::date, (p_data ->> 'endsOn')::date,
            coalesce(nullif(p_data ->> 'metric', ''), 'manual'), coalesce(nullif(p_data ->> 'unit', ''), 'count'), (p_data ->> 'target')::bigint, nullif(btrim(p_data ->> 'note'), '')) returning id into v_id;
  else
    update public.crm_goals set updated_at = now(), title = coalesce(nullif(btrim(p_data ->> 'title'), ''), title), scope = coalesce(nullif(p_data ->> 'scope', ''), scope),
      period = coalesce(nullif(p_data ->> 'period', ''), period), starts_on = coalesce(nullif(p_data ->> 'startsOn', '')::date, starts_on), ends_on = coalesce(nullif(p_data ->> 'endsOn', '')::date, ends_on),
      metric = coalesce(nullif(p_data ->> 'metric', ''), metric), unit = coalesce(nullif(p_data ->> 'unit', ''), unit), target = coalesce(nullif(p_data ->> 'target', '')::bigint, target),
      achieved_at = case when p_data ? 'target' then null else achieved_at end,
      note = case when p_data ? 'note' then nullif(btrim(p_data ->> 'note'), '') else note end,
      archived_at = case when p_data ? 'archived' then case when (p_data ->> 'archived')::boolean then now() end else archived_at end where id = v_id;
    if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  end if;
  return jsonb_build_object('id', v_id);
end $$;
create or replace function public.crm_goal_mark(p_id uuid, p_day date, p_value bigint)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  if not exists (select 1 from public.crm_goals where id = p_id and metric = 'manual') then raise exception 'not found' using errcode = 'P0002'; end if;
  insert into public.crm_goal_marks values (p_id, p_day, p_value) on conflict (goal_id, day) do update set value = excluded.value;
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.crm_metric_set(p_metric text, p_day date, p_value bigint)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  if p_day > public.crm_today() then raise exception 'day' using errcode = '22023', hint = 'future'; end if;
  insert into public.crm_metrics values (p_metric, p_day, p_value) on conflict (metric, day) do update set value = excluded.value;
  return jsonb_build_object('ok', true);
end $$;

-- Reached, or far behind: once an hour.
create or replace function public.crm_goals_check()
returns void language plpgsql volatile security definer set search_path = public as $$
declare g public.crm_goals; v bigint; t date := public.crm_today(); part numeric;
begin
  for g in select * from public.crm_goals where archived_at is null and achieved_at is null and t between starts_on and ends_on + 1 loop
    v := public.crm_goal_value(g);
    if v >= g.target then
      update public.crm_goals set achieved_at = now() where id = g.id;
      perform public.crm_notify('goal-done:' || g.id || ':' || g.target, 'goal', 'היעד הושג: ' || g.title, null, '/crm/goals', 'goal', g.id);
    else
      part := (t - g.starts_on + 1)::numeric / (g.ends_on - g.starts_on + 1);
      if g.ends_on - g.starts_on >= 27 and part >= 0.25 and v < g.target * part * 0.7 then
        perform public.crm_notify('goal-lag:' || g.id || ':' || to_char(t, 'YYYY-MM'), 'goal', 'בפיגור מול היעד: ' || g.title, 'הגעת ל־' || round(v * 100.0 / g.target) || '% כשעברו ' || round(part * 100) || '% מהזמן', '/crm/goals', 'goal', g.id);
      end if;
    end if;
  end loop;
end $$;

revoke all on function public.crm_review_key(text, text, text, text), public.crm_reviews_live(), public.crm_minutes(public.crm_time_entries), public.crm_lead_last_contact(uuid), public.crm_income_between(date, date),
  public.crm_metric(text, date, date), public.crm_goal_value(public.crm_goals, date), public.crm_goals_check() from public, anon, authenticated;
revoke all on function public.crm_reviews_public(), public.crm_reviews_all(), public.crm_reviews_import(jsonb, boolean, jsonb), public.crm_review_set(uuid, jsonb), public.crm_review_rules(jsonb), public.crm_review_request(uuid, uuid, text, uuid),
  public.crm_review_visit(text, text), public.crm_review_submit(jsonb, text, text), public.crm_time_get(), public.crm_time_start(uuid, text), public.crm_time_stop(text), public.crm_time_save(uuid, jsonb), public.crm_time_delete(uuid),
  public.crm_lead_deal(uuid, jsonb), public.crm_lead_history(uuid), public.crm_followups(), public.crm_goals_get(integer), public.crm_goal_save(uuid, jsonb), public.crm_goal_mark(uuid, date, bigint), public.crm_metric_set(text, date, bigint) from public, anon;
grant execute on function public.crm_reviews_all(), public.crm_reviews_import(jsonb, boolean, jsonb), public.crm_review_set(uuid, jsonb), public.crm_review_rules(jsonb), public.crm_review_request(uuid, uuid, text, uuid),
  public.crm_time_get(), public.crm_time_start(uuid, text), public.crm_time_stop(text), public.crm_time_save(uuid, jsonb), public.crm_time_delete(uuid),
  public.crm_lead_deal(uuid, jsonb), public.crm_lead_history(uuid), public.crm_followups(), public.crm_goals_get(integer), public.crm_goal_save(uuid, jsonb), public.crm_goal_mark(uuid, date, bigint), public.crm_metric_set(text, date, bigint) to authenticated;
grant execute on function public.crm_reviews_public(), public.crm_review_visit(text, text), public.crm_review_submit(jsonb, text, text) to anon, authenticated;

do $$ begin
  if to_regnamespace('cron') is not null then perform cron.schedule('crm-goals', '20 * * * *', 'select public.crm_goals_check()'); end if;
end $$;
