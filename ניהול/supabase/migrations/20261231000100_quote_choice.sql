-- Two plans offered as alternatives in one quote.
create or replace function public.crm_quote_send(p_lead uuid, p_sent boolean)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare q public.crm_quotes; v text; once bigint; monthly bigint; line text; two boolean;
begin
  perform public.crm_require_owner();
  select * into q from public.crm_quotes where lead_id = p_lead for update;
  if q.lead_id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  once := coalesce((q.data ->> 'price')::bigint, 0);
  monthly := coalesce((q.data ->> 'monthly')::bigint, 0) + coalesce((
    select sum((x ->> 'price')::bigint) from jsonb_array_elements(coalesce(q.data -> 'packs', '[]'::jsonb)) x where (x ->> 'monthly')::boolean), 0);
  -- Two tracks to choose from: each needs its own price, and they are never added up.
  two := coalesce((q.data ->> 'choice')::boolean, false) and jsonb_array_length(coalesce(q.data -> 'packs', '[]'::jsonb)) = 2;
  if two then
    if exists (select 1 from jsonb_array_elements(q.data -> 'packs') x where coalesce((x ->> 'price')::bigint, 0) <= 0) then raise exception 'price' using errcode = '22023', hint = 'price'; end if;
  elsif once <= 0 and monthly <= 0 then raise exception 'price' using errcode = '22023', hint = 'price'; end if;
  update public.crm_quotes set published_at = coalesce(published_at, now()), sent_at = case when p_sent then now() else sent_at end
   where lead_id = p_lead returning * into q;
  if p_sent then
    line := concat_ws(' + ', case when once > 0 then '₪' || trim(to_char(once / 100, 'FM999,999,999')) end,
      case when monthly > 0 then '₪' || trim(to_char(monthly / 100, 'FM999,999,999')) || ' בחודש' end);
    if two then
      select string_agg('₪' || trim(to_char((x ->> 'price')::bigint / 100, 'FM999,999,999')) || case when (x ->> 'monthly')::boolean then ' בחודש' else '' end, ' או ' order by n)
        into line from jsonb_array_elements(q.data -> 'packs') with ordinality as t(x, n);
    end if;
    insert into public.site_lead_events (lead_id, actor_email, kind, body)
    values (p_lead, public.site_email(), 'contact', jsonb_build_object('text', 'נשלחה הצעת מחיר: ' || line, 'auto', true));
    select status into v from public.site_leads where id = p_lead;
    if v not in ('proposal', 'won') then perform public.site_lead_update(p_lead, '{"status":"proposal"}'::jsonb); end if;
  end if;
  return public.crm_quote_json(q);
end $$;
