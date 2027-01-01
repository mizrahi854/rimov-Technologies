-- The reviews page only sends people to the places that take reviews. Nothing is written on our own site any more.
-- Other places (Facebook and so on) are kept next to the B144 address: links = [{label, url}].
create or replace function public.crm_review_rules(p_rules jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v jsonb; v_links jsonb := coalesce(p_rules -> 'links', '[]'::jsonb);
begin
  perform public.crm_require_owner();
  if p_rules ->> 'auto' not in ('verified', 'all', 'none') or (p_rules ->> 'show')::integer not between 1 and 30
     or (coalesce(p_rules ->> 'b144Url', '') <> '' and p_rules ->> 'b144Url' !~ '^https://([a-z0-9-]+\.)*b144\.co\.il(/.*)?$')
     or jsonb_typeof(v_links) <> 'array' or jsonb_array_length(v_links) > 6
     or exists (select 1 from jsonb_array_elements(v_links) x where char_length(btrim(coalesce(x ->> 'label', ''))) not between 1 and 40 or coalesce(x ->> 'url', '') !~ '^https://[^\s"<>]+$' or char_length(x ->> 'url') > 400) then raise exception 'rules' using errcode = '22023'; end if;
  update public.crm_settings set updated_at = now(), value = jsonb_build_object('auto', p_rules ->> 'auto', 'show', (p_rules ->> 'show')::integer, 'b144Url', coalesce(p_rules ->> 'b144Url', ''),
    'links', (select coalesce(jsonb_agg(jsonb_build_object('label', btrim(x ->> 'label'), 'url', x ->> 'url') order by o), '[]'::jsonb) from jsonb_array_elements(v_links) with ordinality l(x, o)))
   where key = 'reviews' returning value into v;
  return v;
end $$;

create or replace function public.crm_reviews_public()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'show', coalesce((select (value ->> 'show')::integer from public.crm_settings where key = 'reviews'), 6),
    'b144Url', coalesce((select value ->> 'b144Url' from public.crm_settings where key = 'reviews'), ''),
    'links', coalesce((select value -> 'links' from public.crm_settings where key = 'reviews'), '[]'::jsonb),
    -- the whole Google profile, as the last loaded file said (stars without words included)
    'google', (select value from public.crm_settings where key = 'google_stats'),
    'rating', (select round(avg(stars), 2) from public.crm_reviews_live() where stars is not null),
    'total', (select count(*) from public.crm_reviews_live()),
    'rated', (select count(*) from public.crm_reviews_live() where stars is not null),
    'reviews', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'source', r.source, 'sourceLabel', r.source_label, 'name', r.name, 'business', r.business, 'stars', r.stars,
                 'text', r.body, 'day', r.day, 'photo', r.photo) order by r.pinned desc, r.day desc, r.created_at desc) from (select * from public.crm_reviews_live() where body <> '' limit 200) r), '[]'::jsonb))
$$;

-- p_event: open | google | b144 | other
create or replace function public.crm_review_visit(p_token text, p_event text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare q public.crm_review_requests; v_name text;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' or p_event not in ('open', 'google', 'b144', 'other') then return null; end if;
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

revoke all on function public.crm_review_submit(jsonb, text, text) from public, anon, authenticated;
