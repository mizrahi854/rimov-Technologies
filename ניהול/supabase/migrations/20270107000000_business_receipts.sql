-- A mail receipt waits for approval only when it has a price and comes from a business supplier.
-- Everything else is still kept, as ignored, so nothing is lost.
create or replace function public.crm_expense_business(p_vendor text, p_subject text)
returns boolean language sql immutable set search_path = public as $$
  select concat_ws(' ', p_vendor, p_subject) ~* '(anthropic|claude|openai|chatgpt|google (ai|play|one|workspace|ads|cloud)|vercel|supabase|github|animtd|adobe|figma|canva|cursor|midjourney|elevenlabs|capcut|envato|cloudflare|resend|twilio|notion|zoom|microsoft|facebook|meta platforms|apple developer|hostinger|box\.co\.il|namecheap|godaddy|livedns|domain|דומיין)'
     and concat_ws(' ', p_vendor, p_subject) !~* '(refund|החזר)'
$$;

create or replace function public.crm_expense_ingest(p_token text, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid; v_main uuid; v_key text := p_data ->> 'key';
  v_amount bigint := (p_data ->> 'amountAgorot')::bigint;
  v_business boolean := public.crm_expense_business(p_data ->> 'vendor', p_data ->> 'subject');
begin
  update public.crm_expense_token set last_used_at = now()
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
  if not found then return jsonb_build_object('status', 'unauthorized'); end if;
  if (select count(*) from public.crm_expenses where created_at > now() - interval '1 hour') >= 300 then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  select id into v_main from public.crm_expenses
   where split_part(source_key, ':', 1) = split_part(v_key, ':', 1) and source_key <> v_key and source_key not like 'manual:%' and main_id is null limit 1;
  insert into public.crm_expenses (source_key, vendor, subject, issued_on, amount_agorot, currency, file_name, mime, content, category, main_id, status)
  values (v_key, left(btrim(p_data ->> 'vendor'), 160), left(p_data ->> 'subject', 300), (p_data ->> 'date')::date,
          v_amount, coalesce(p_data ->> 'currency', 'ILS'), left(p_data ->> 'fileName', 200),
          p_data ->> 'mime', decode(p_data ->> 'base64', 'base64'), public.crm_expense_kind(p_data ->> 'vendor', p_data ->> 'subject'), v_main,
          case when v_business and v_amount is not null and v_main is null then 'pending' else 'ignored' end)
  on conflict (source_key) do nothing returning id into v_id;
  if v_id is null then
    update public.crm_expenses e set content = decode(p_data ->> 'base64', 'base64'), mime = p_data ->> 'mime', file_name = left(p_data ->> 'fileName', 200),
      currency = case when e.amount_agorot is null then coalesce(p_data ->> 'currency', e.currency) else e.currency end,
      amount_agorot = coalesce(e.amount_agorot, v_amount)
    where e.source_key = v_key and e.content is null;
  elsif v_main is not null and v_business and v_amount is not null then
    -- The price arrived with the second file of the same mail.
    update public.crm_expenses set amount_agorot = v_amount, currency = coalesce(p_data ->> 'currency', 'ILS'), status = 'pending'
     where id = v_main and amount_agorot is null;
  end if;
  return jsonb_build_object('status', case when v_id is null then 'exists' else 'created' end);
end $$;

revoke all on function public.crm_expense_business(text, text) from public, anon, authenticated;
