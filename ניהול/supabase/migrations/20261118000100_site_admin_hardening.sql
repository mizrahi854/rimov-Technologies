-- Internal helpers are only called from inside the site_* functions (owner rights).
-- Nobody should call them directly: e.g. site_log would let a user write to the audit log.
revoke execute on function public.site_log(text, text, jsonb) from authenticated, anon, public;
revoke execute on function public.site_media_usage(text) from authenticated, anon, public;
revoke execute on function public.site_lead_json(public.site_leads) from authenticated, anon, public;
revoke execute on function public.site_item_json(public.site_items) from authenticated, anon, public;
revoke execute on function public.site_doc_roles(text) from authenticated, anon, public;
revoke execute on function public.site_email() from authenticated, anon, public;
alter function public.site_doc_roles(text) set search_path = public;
alter function public.site_item_json(public.site_items) set search_path = public;
