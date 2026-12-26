-- An expense the owner types in: a charge with no attachment in the mail (a card, an app store, another address).
create or replace function public.crm_expense_add(p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v public.crm_expenses;
begin
  perform public.crm_require_owner();
  insert into public.crm_expenses (source_key, vendor, issued_on, amount_agorot, currency, status)
  values ('manual:' || gen_random_uuid(), btrim(coalesce(p_data ->> 'vendor', '')), (p_data ->> 'issuedOn')::date,
          (p_data ->> 'amountAgorot')::bigint, coalesce(p_data ->> 'currency', 'ILS'), 'approved')
  returning * into v;
  return public.crm_expense_json(v);
end $$;
revoke all on function public.crm_expense_add(jsonb) from public, anon, authenticated;
grant execute on function public.crm_expense_add(jsonb) to authenticated;
