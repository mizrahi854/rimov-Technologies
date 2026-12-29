-- Uploads never finished in production: the server reads the stored object to measure it before the
-- file is marked ready, but Storage let nobody read a file that is still pending.
-- The owner may now read a pending object (same rule as writing it). Clients still see ready files only.
create or replace function public.crm_storage_can_read(p_name text)
 returns boolean language sql stable security definer set search_path to 'public'
as $$
  select public.crm_storage_can_write(p_name)
      or coalesce((select public.crm_file_can_read(f) from public.crm_files f where f.bucket = 'crm-files' and f.object_key = p_name), false)
$$;
