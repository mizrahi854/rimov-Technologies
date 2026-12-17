-- RIMOV Workspace · References media
-- A reference can carry its own video/image file (e.g. a Reel downloaded from
-- Instagram's own "Download" option). Such items play inside RIMOV.
-- An item may also be file-only (no Instagram link).

alter table public.ref_items
  alter column content_key drop not null,
  alter column canonical_url drop not null,
  add column media_path text,
  add column media_type text,
  add column media_size bigint;

alter table public.ref_items drop constraint if exists ref_items_kind_check;
alter table public.ref_items add constraint ref_items_kind_check check (kind in ('post', 'reel', 'video', 'file'));
alter table public.ref_items drop constraint if exists ref_items_source_check;
alter table public.ref_items add constraint ref_items_source_check check (source in ('shortcut', 'paste', 'import', 'share_target', 'upload'));

alter table public.ref_items
  -- Link and its content id travel together.
  add constraint ref_items_link_pair check ((content_key is null) = (canonical_url is null)),
  -- Every item has a link, a file, or both.
  add constraint ref_items_has_content check (content_key is not null or media_path is not null),
  -- A file-only item is kind 'file'; a linked item is never kind 'file'.
  add constraint ref_items_file_kind check ((content_key is null) = (kind = 'file')),
  -- Files live under the owner's own folder: {owner_id}/{uuid}.{ext}
  add constraint ref_items_media_path check (
    media_path is null or (
      media_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|mov|m4v|webm|jpg|jpeg|png|webp|heic)$'
      and split_part(media_path, '/', 1) = owner_id::text
    )
  ),
  add constraint ref_items_media_type check (media_type is null or media_type ~ '^(video|image)/[a-z0-9.+-]+$'),
  add constraint ref_items_media_size check (media_size is null or media_size between 1 and 524288000),
  add constraint ref_items_media_fields check ((media_path is null) = (media_type is null));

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
    'media', case when i.media_path is null then null
                  else jsonb_build_object('path', i.media_path, 'type', i.media_type, 'size', i.media_size) end,
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name)
      from public.ref_item_categories ic
      join public.ref_categories c on c.id = ic.category_id
      where ic.item_id = i.id
    ), '[]'::jsonb)
  );
$$;

-- Search also matches file-only items by title/description.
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
           or coalesce(i.canonical_url, '') ilike '%' || v_q || '%'
           or coalesce(i.content_key, '') ilike '%' || v_q || '%'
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

-- New item from an uploaded file only (no Instagram link).
create or replace function public.ref_add_file_item(p_path text, p_type text, p_size bigint, p_title text default null, p_note text default null)
returns jsonb
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_item public.ref_items;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  insert into public.ref_items (owner_id, kind, source, media_path, media_type, media_size, title, note)
  values (auth.uid(), 'file', 'upload', p_path, p_type, p_size,
          nullif(btrim(coalesce(p_title, '')), ''), nullif(btrim(coalesce(p_note, '')), ''))
  returning * into v_item;
  return jsonb_build_object('status', 'created', 'item', public.ref_item_json(v_item));
end;
$$;

-- Attach or replace the file of an existing item. Returns the replaced path so
-- the app can delete the old object from storage.
create or replace function public.ref_attach_media(p_item uuid, p_path text, p_type text, p_size bigint)
returns jsonb
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_old text;
  v_item public.ref_items;
begin
  select media_path into v_old from public.ref_items where id = p_item and owner_id = auth.uid() for update;
  if not found then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  update public.ref_items
     set media_path = p_path, media_type = p_type, media_size = p_size, updated_at = now()
   where id = p_item and owner_id = auth.uid()
  returning * into v_item;
  return jsonb_build_object('replaced', v_old, 'item', public.ref_item_json(v_item));
end;
$$;

-- Remove the file from an item that still has a link (a file-only item is deleted instead).
create or replace function public.ref_detach_media(p_item uuid)
returns jsonb
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_old text;
  v_key text;
  v_item public.ref_items;
begin
  select media_path, content_key into v_old, v_key from public.ref_items where id = p_item and owner_id = auth.uid() for update;
  if not found then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  if v_key is null then
    raise exception 'file-only item: delete it instead' using errcode = '22023';
  end if;
  update public.ref_items set media_path = null, media_type = null, media_size = null, updated_at = now()
   where id = p_item and owner_id = auth.uid()
  returning * into v_item;
  return jsonb_build_object('removed', v_old, 'item', public.ref_item_json(v_item));
end;
$$;

-- Delete now returns the file path so the app can remove it from storage.
create or replace function public.ref_delete_item(p_item uuid)
returns jsonb
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_path text;
begin
  delete from public.ref_items where id = p_item and owner_id = auth.uid()
  returning media_path into v_path;
  if not found then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('deleted', true, 'mediaPath', v_path);
end;
$$;

revoke execute on function public.ref_add_file_item(text, text, bigint, text, text) from public, anon;
revoke execute on function public.ref_attach_media(uuid, text, text, bigint) from public, anon;
revoke execute on function public.ref_detach_media(uuid) from public, anon;
revoke execute on function public.ref_delete_item(uuid) from public, anon;
revoke execute on function public.ref_list_items(text, uuid, text, integer, integer) from public, anon;
revoke execute on function public.ref_item_json(public.ref_items) from public, anon;
grant execute on function
  public.ref_add_file_item(text, text, bigint, text, text),
  public.ref_attach_media(uuid, text, text, bigint),
  public.ref_detach_media(uuid),
  public.ref_delete_item(uuid),
  public.ref_list_items(text, uuid, text, integer, integer),
  public.ref_item_json(public.ref_items)
to authenticated;

-- ───────────────────────── Storage (private bucket) ─────────────────────────
-- Files: ref-media/{owner_id}/{uuid}.{ext}. Only the owner can read, write or delete
-- objects in their own folder. The app serves short-lived signed URLs.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ref-media', 'ref-media', false, 524288000,
        array['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v', 'image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy ref_media_owner_select on storage.objects for select to authenticated
  using (bucket_id = 'ref-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy ref_media_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'ref-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy ref_media_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'ref-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy ref_media_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'ref-media' and (storage.foldername(name))[1] = auth.uid()::text);
