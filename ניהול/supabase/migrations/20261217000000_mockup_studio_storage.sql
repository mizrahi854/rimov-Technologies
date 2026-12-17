-- Mockup Studio: private storage for scanned screenshots and finished mockups.
-- Fully additive: one new bucket and its policies. No existing table, function or bucket is touched.
-- Only site editors/admins (same roles as the site admin) can read or write; the bucket is private
-- and the app hands out short-lived signed URLs.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mockup-studio', 'mockup-studio', false, 26214400,
        array['image/webp', 'image/png', 'image/jpeg', 'application/json'])
on conflict (id) do nothing;

create policy mockup_studio_select on storage.objects for select to authenticated
  using (bucket_id = 'mockup-studio' and public.site_role() in ('admin', 'editor'));
create policy mockup_studio_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'mockup-studio' and public.site_role() in ('admin', 'editor'));
create policy mockup_studio_update on storage.objects for update to authenticated
  using (bucket_id = 'mockup-studio' and public.site_role() in ('admin', 'editor'));
create policy mockup_studio_delete on storage.objects for delete to authenticated
  using (bucket_id = 'mockup-studio' and public.site_role() in ('admin', 'editor'));
