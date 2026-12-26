-- A quote can be made of the site's plans, some of them monthly: what goes out needs an amount anywhere, not only a one-time price.
create or replace function public.crm_quote_send(p_lead uuid, p_sent boolean)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare q public.crm_quotes; v text; once bigint; monthly bigint; line text;
begin
  perform public.crm_require_owner();
  select * into q from public.crm_quotes where lead_id = p_lead for update;
  if q.lead_id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  once := coalesce((q.data ->> 'price')::bigint, 0);
  monthly := coalesce((q.data ->> 'monthly')::bigint, 0) + coalesce((
    select sum((x ->> 'price')::bigint) from jsonb_array_elements(coalesce(q.data -> 'packs', '[]'::jsonb)) x where (x ->> 'monthly')::boolean), 0);
  if once <= 0 and monthly <= 0 then raise exception 'price' using errcode = '22023', hint = 'price'; end if;
  update public.crm_quotes set published_at = coalesce(published_at, now()), sent_at = case when p_sent then now() else sent_at end
   where lead_id = p_lead returning * into q;
  if p_sent then
    line := concat_ws(' + ', case when once > 0 then '₪' || trim(to_char(once / 100, 'FM999,999,999')) end,
      case when monthly > 0 then '₪' || trim(to_char(monthly / 100, 'FM999,999,999')) || ' בחודש' end);
    insert into public.site_lead_events (lead_id, actor_email, kind, body)
    values (p_lead, public.site_email(), 'contact', jsonb_build_object('text', 'נשלחה הצעת מחיר: ' || line, 'auto', true));
    select status into v from public.site_leads where id = p_lead;
    if v not in ('proposal', 'won') then perform public.site_lead_update(p_lead, '{"status":"proposal"}'::jsonb); end if;
  end if;
  return public.crm_quote_json(q);
end $$;
