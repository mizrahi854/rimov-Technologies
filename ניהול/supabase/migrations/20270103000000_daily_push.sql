-- Two notifications a day, on the clock in Israel:
-- 09:00 what is open (all open reminders and tasks, leads in play, clients' requests), 10:00 the day's story and post.
-- Both ride push_portal (title + text + where a tap goes), so the app itself needs no change.
create or replace function public.push_daily(p_hour integer default null)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  v_hour integer := coalesce(p_hour, extract(hour from now() at time zone 'Asia/Jerusalem')::integer);
  v_start timestamptz := public.crm_today()::timestamp at time zone 'Asia/Jerusalem';
  v_end timestamptz := (public.crm_today() + 1)::timestamp at time zone 'Asia/Jerusalem';
  r integer; due integer; t integer; late integer; l integer; c integer; v_body text;
begin
  if v_hour = 10 then
    perform public.push_portal('סטורי ופוסט להיום', 'הגיע הזמן להעלות את הסטורי והפוסט של היום', '/marketing/story');
    return;
  end if;
  if v_hour <> 9 then return; end if;

  select count(*), count(*) filter (where due_at < v_end) into r, due from public.crm_reminders where state = 'open';
  select count(*), count(*) filter (where due_at < v_start) into t, late from public.crm_tasks where status not in ('done', 'cancelled');
  select count(*) into l from public.site_leads
   where status not in ('won', 'irrelevant')
     and (next_action_at < v_end or (status = 'new' and next_action_at is null) or status in ('discovery', 'proposal'));
  select count(*) into c from public.crm_change_requests where done_at is null;

  v_body := concat_ws(' · ',
    case when r = 1 then 'תזכורת אחת' when r > 1 then r || ' תזכורות' end
      || case when due > 0 then ' (' || due || ' להיום)' else '' end,
    case when t = 1 then 'משימה פתוחה אחת' when t > 1 then t || ' משימות פתוחות' end
      || case when late > 0 then ' (' || late || ' באיחור)' else '' end,
    case when l = 1 then 'ליד פתוח אחד' when l > 1 then l || ' לידים פתוחים' end,
    case when c = 1 then 'בקשה אחת מלקוח' when c > 1 then c || ' בקשות מלקוחות' end);
  perform public.push_portal('בוקר טוב, זה מה שפתוח היום', coalesce(nullif(v_body, ''), 'אין כלום פתוח להיום'), '/crm');
end $$;

revoke all on function public.push_daily(integer) from public, anon, authenticated;

do $$
begin
  -- every full hour (UTC); the function itself picks 09:00 and 10:00 in Israel, summer and winter
  if to_regnamespace('cron') is not null then perform cron.schedule('push-daily', '0 * * * *', 'select public.push_daily()'); end if;
end $$;
