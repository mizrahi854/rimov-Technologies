-- Same video, different link: Instagram reposts get a new shortcode, so the
-- content_key alone cannot catch them. Each Instagram item now carries a 64-bit
-- perceptual hash (dHash) of its cover image, computed by the server.
-- Two covers whose hashes differ by at most 6 bits are treated as the same video.

alter table public.ref_items
  add column visual_hash bigint,
  add column visual_checked_at timestamptz;

create index ref_items_owner_visual on public.ref_items (owner_id) where visual_hash is not null;

-- Hamming distance between two hashes.
create or replace function public.ref_hash_distance(a bigint, b bigint)
returns integer
language sql immutable strict parallel safe
set search_path = public
as $$ select bit_count((a # b)::bit(64))::integer $$;

-- The owner's item that looks like this cover (closest first), if any.
create or replace function public.ref_find_visual_match(p_owner uuid, p_hash bigint, p_content_key text)
returns public.ref_items
language sql stable security invoker
set search_path = public
as $$
  select i.* from public.ref_items i
  where p_hash is not null
    and i.owner_id = p_owner
    and i.visual_hash is not null
    and coalesce(i.content_key, '') <> coalesce(p_content_key, '')
    and public.ref_hash_distance(i.visual_hash, p_hash) <= 6
  order by public.ref_hash_distance(i.visual_hash, p_hash), i.created_at
  limit 1
$$;

-- ───────── Add (signed in) ─────────
drop function public.ref_add_item(text, text, text, text, text);
create function public.ref_add_item(
  p_content_key text,
  p_kind text,
  p_url text,
  p_source text,
  p_title text default null,
  p_visual_hash text default null
)
returns jsonb
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_item public.ref_items;
  v_hash bigint := nullif(p_visual_hash, '')::bigint;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  select * into v_item from public.ref_items where owner_id = auth.uid() and content_key = p_content_key;
  if v_item.id is not null then
    return jsonb_build_object('status', 'exists', 'match', 'link', 'item', public.ref_item_json(v_item));
  end if;

  v_item := public.ref_find_visual_match(auth.uid(), v_hash, p_content_key);
  if v_item.id is not null then
    return jsonb_build_object('status', 'exists', 'match', 'visual', 'item', public.ref_item_json(v_item));
  end if;

  insert into public.ref_items (owner_id, content_key, kind, canonical_url, source, title, visual_hash, visual_checked_at)
  values (auth.uid(), p_content_key, p_kind, p_url, p_source, nullif(btrim(coalesce(p_title, '')), ''), v_hash,
          case when v_hash is not null then now() end)
  on conflict (owner_id, content_key) do nothing
  returning * into v_item;

  if v_item.id is null then
    select * into v_item from public.ref_items where owner_id = auth.uid() and content_key = p_content_key;
    return jsonb_build_object('status', 'exists', 'match', 'link', 'item', public.ref_item_json(v_item));
  end if;
  return jsonb_build_object('status', 'created', 'item', public.ref_item_json(v_item));
end;
$$;

-- ───────── Add (iPhone share / Shortcuts token) ─────────
drop function public.ref_ingest_with_token(text, text, text, text, text);
create function public.ref_ingest_with_token(
  p_token text,
  p_content_key text,
  p_kind text,
  p_url text,
  p_title text default null,
  p_visual_hash text default null
)
returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  v_token public.ref_ingest_tokens;
  v_id uuid;
  v_hash bigint := nullif(p_visual_hash, '')::bigint;
  v_match public.ref_items;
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

  if exists (select 1 from public.ref_items where owner_id = v_token.owner_id and content_key = p_content_key) then
    return jsonb_build_object('status', 'exists', 'match', 'link');
  end if;

  v_match := public.ref_find_visual_match(v_token.owner_id, v_hash, p_content_key);
  if v_match.id is not null then
    return jsonb_build_object('status', 'exists', 'match', 'visual');
  end if;

  insert into public.ref_items (owner_id, content_key, kind, canonical_url, source, title, visual_hash, visual_checked_at)
  values (v_token.owner_id, p_content_key, p_kind, p_url, 'shortcut', nullif(btrim(coalesce(p_title, '')), ''), v_hash,
          case when v_hash is not null then now() end)
  on conflict (owner_id, content_key) do nothing
  returning id into v_id;

  return jsonb_build_object('status', case when v_id is null then 'exists' else 'created' end, 'match', 'link');
end;
$$;

-- ───────── Duplicate finder ─────────

-- Instagram items whose cover has not been fingerprinted yet (oldest first).
create or replace function public.ref_items_to_fingerprint(p_limit integer default 40)
returns jsonb
language sql stable security invoker
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'contentKey', content_key) order by created_at), '[]'::jsonb)
  from (
    select id, kind, content_key, created_at from public.ref_items
    where owner_id = auth.uid() and visual_checked_at is null and kind in ('post', 'reel', 'video')
    order by created_at
    limit least(greatest(coalesce(p_limit, 40), 1), 100)
  ) s
$$;

-- p_hashes: [{id, hash}] where hash is a decimal string or null (cover unavailable).
create or replace function public.ref_set_visual_hashes(p_hashes jsonb)
returns integer
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_n integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if jsonb_typeof(p_hashes) <> 'array' or jsonb_array_length(p_hashes) > 100 then
    raise exception 'invalid' using errcode = '22023';
  end if;
  update public.ref_items i
     set visual_hash = nullif(x->>'hash', '')::bigint, visual_checked_at = now()
    from jsonb_array_elements(p_hashes) x
   where i.id = (x->>'id')::uuid and i.owner_id = auth.uid();
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- Groups of items that look like the same video. Each group lists items oldest first.
create or replace function public.ref_duplicate_groups()
returns jsonb
language plpgsql stable security invoker
set search_path = public
as $$
declare
  v_pairs jsonb;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_array(a.id, b.id)), '[]'::jsonb) into v_pairs
  from public.ref_items a
  join public.ref_items b on b.owner_id = a.owner_id and a.id < b.id
  where a.owner_id = auth.uid()
    and a.visual_hash is not null and b.visual_hash is not null
    and public.ref_hash_distance(a.visual_hash, b.visual_hash) <= 6;

  return jsonb_build_object(
    'pairs', v_pairs,
    'items', (
      select coalesce(jsonb_agg(public.ref_item_json(i) order by i.created_at), '[]'::jsonb)
      from public.ref_items i
      where i.owner_id = auth.uid()
        and i.id in (select (p->>0)::uuid from jsonb_array_elements(v_pairs) p
                     union select (p->>1)::uuid from jsonb_array_elements(v_pairs) p)
    ),
    'unchecked', (select count(*) from public.ref_items where owner_id = auth.uid() and visual_checked_at is null and kind in ('post', 'reel', 'video'))
  );
end;
$$;

revoke execute on function public.ref_hash_distance(bigint, bigint) from public, anon;
revoke execute on function public.ref_find_visual_match(uuid, bigint, text) from public, anon;
revoke execute on function public.ref_add_item(text, text, text, text, text, text) from public, anon;
revoke execute on function public.ref_ingest_with_token(text, text, text, text, text, text) from public;
revoke execute on function public.ref_items_to_fingerprint(integer) from public, anon;
revoke execute on function public.ref_set_visual_hashes(jsonb) from public, anon;
revoke execute on function public.ref_duplicate_groups() from public, anon;

grant execute on function
  public.ref_hash_distance(bigint, bigint),
  public.ref_find_visual_match(uuid, bigint, text),
  public.ref_add_item(text, text, text, text, text, text),
  public.ref_items_to_fingerprint(integer),
  public.ref_set_visual_hashes(jsonb),
  public.ref_duplicate_groups()
to authenticated;
grant execute on function public.ref_ingest_with_token(text, text, text, text, text, text) to anon, authenticated;
