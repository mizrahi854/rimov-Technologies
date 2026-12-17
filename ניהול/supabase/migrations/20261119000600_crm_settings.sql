-- RIMOV CRM · settings helpers (contacts picker for portal linking, audit log, monitor token info).

create or replace function public.crm_contacts_all()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'email', t.email, 'clientId', c.id, 'clientName', c.name) order by c.name, t.name)
                   from public.crm_contacts t join public.crm_clients c on c.id = t.client_id
                   where t.archived_at is null and c.archived_at is null), '[]'::jsonb);
end;
$$;

create or replace function public.crm_audit_list(p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(jsonb_build_object('at', a.happened_at, 'kind', a.actor_kind, 'action', a.action, 'target', a.target_type,
                                                       'clientName', (select name from public.crm_clients where id = a.client_id)) order by a.happened_at desc)
                   from (select * from public.crm_audit order by happened_at desc limit least(greatest(p_limit, 1), 300)) a), '[]'::jsonb);
end;
$$;

create or replace function public.crm_monitor_token_info()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return (select jsonb_build_object('setAt', value ->> 'at') from public.crm_settings where key = 'monitor_token');
end;
$$;

revoke execute on function public.crm_contacts_all(), public.crm_audit_list(integer), public.crm_monitor_token_info() from public, anon;
grant execute on function public.crm_contacts_all(), public.crm_audit_list(integer), public.crm_monitor_token_info() to authenticated;
