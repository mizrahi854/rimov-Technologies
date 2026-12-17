-- Pin search_path on the small non-definer helpers (Supabase advisor: function_search_path_mutable).
alter function public.crm_asset_json(public.crm_site_assets) set search_path = public;
alter function public.crm_business_json(public.crm_business_profile) set search_path = public;
alter function public.crm_conflict() set search_path = public;
alter function public.crm_file_types() set search_path = public;
alter function public.crm_fmt_ils(bigint) set search_path = public;
alter function public.crm_maint_json(public.crm_maintenance_entries) set search_path = public;
alter function public.crm_method_label(text) set search_path = public;
alter function public.crm_phone_e164(text) set search_path = public;
alter function public.crm_stage_keys() set search_path = public;
alter function public.crm_today() set search_path = public;
alter function public.crm_vault_bin(text) set search_path = public;
alter function public.crm_vault_hex(bytea) set search_path = public;
