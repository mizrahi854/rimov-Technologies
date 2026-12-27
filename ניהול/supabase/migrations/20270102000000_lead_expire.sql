-- Someone we wrote to and never heard back from leaves the leads after a month and a half (days and on/off in "דברים שקורים לבד").
-- The lead waits 30 days in crm_leads_removed, where the owner can bring it back, and then it is gone.
create table public.crm_leads_removed (
  id          uuid primary key,
  removed_at  timestamptz not null default now(),
  lead        jsonb not null,
  events      jsonb not null default '[]'::jsonb,
  prospect_id uuid references public.crm_prospects (id) on delete set null
);
alter table public.crm_leads_removed enable row level security;
revoke all on public.crm_leads_removed from public, anon, authenticated;

insert into public.crm_automations (key, days) values ('lead_expire', 45) on conflict do nothing;

create or replace function public.crm_leads_expire()
returns integer language plpgsql volatile security definer set search_path = public as $$
declare a public.crm_automations; l public.site_leads; n integer := 0;
begin
  delete from public.crm_leads_removed where removed_at < now() - interval '30 days';
  select * into a from public.crm_automations where key = 'lead_expire' and enabled;
  if a.key is null then return 0; end if;
  for l in
    select x.* from public.site_leads x
     where x.status = 'contacted'                                                   -- "פנינו אליהם": nobody who is talking, got a price or is a client
       and (x.next_action_at is null or x.next_action_at < now() - interval '7 days') -- not someone with a date to come back to
       and not exists (select 1 from public.crm_lead_links k where k.lead_source_id = x.id)
       and not exists (select 1 from public.crm_quotes q where q.lead_id = x.id)
       and not exists (select 1 from public.crm_prospects p where p.lead_id = x.id and p.replied_at is not null)
       -- counted from the last thing that happened with them, never less than a week
       and greatest(x.created_at, x.updated_at,
                    (select max(p.sent_at) from public.crm_prospects p where p.lead_id = x.id),
                    (select max(e.at) from public.site_lead_events e where e.lead_id = x.id)) < now() - make_interval(days => greatest(a.days, 7))
     for update of x skip locked
  loop
    insert into public.crm_leads_removed (id, lead, events, prospect_id)
    values (l.id, to_jsonb(l),
            coalesce((select jsonb_agg(jsonb_build_object('at', e.at, 'actor_email', e.actor_email, 'kind', e.kind, 'body', e.body) order by e.at, e.id) from public.site_lead_events e where e.lead_id = l.id), '[]'::jsonb),
            (select p.id from public.crm_prospects p where p.lead_id = l.id limit 1))
    on conflict (id) do update set removed_at = now(), lead = excluded.lead, events = excluded.events, prospect_id = excluded.prospect_id;
    delete from public.site_leads where id = l.id;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.crm_leads_removed_list()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'removedAt', r.removed_at, 'phone', r.lead ->> 'phone',
      'name', coalesce(nullif(r.lead ->> 'contact_name', ''), nullif(r.lead ->> 'business_name', ''), r.lead ->> 'phone', r.lead ->> 'email')) order by r.removed_at desc)
    from public.crm_leads_removed r where r.removed_at >= now() - interval '30 days'), '[]'::jsonb);
end $$;

create or replace function public.crm_lead_restore(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r public.crm_leads_removed; p public.crm_prospects;
begin
  perform public.crm_require_owner();
  select * into r from public.crm_leads_removed where id = p_id for update;
  if r.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into p from public.crm_prospects where id = r.prospect_id;
  -- updated now, so the count starts again
  insert into public.site_leads select * from jsonb_populate_record(null::public.site_leads,
    r.lead || jsonb_build_object('updated_at', now(), 'next_action', null, 'next_action_at', null));
  insert into public.site_lead_events (lead_id, at, actor_email, kind, body)
  select r.id, e.at, e.actor_email, e.kind, e.body from jsonb_to_recordset(r.events) e(at timestamptz, actor_email text, kind text, body jsonb);
  -- the trigger on a new lead marks the business as one that answered; it did not
  if p.id is not null then
    update public.crm_prospects set lead_id = coalesce(p.lead_id, r.id), status = p.status, replied_at = p.replied_at where id = p.id;
  end if;
  delete from public.push_outbox where lead_id = r.id and claimed_at is null;
  delete from public.crm_leads_removed where id = r.id;
  return jsonb_build_object('id', r.id);
end $$;

revoke all on function public.crm_leads_expire() from public, anon, authenticated;
revoke all on function public.crm_leads_removed_list(), public.crm_lead_restore(uuid) from public, anon;
grant execute on function public.crm_leads_removed_list(), public.crm_lead_restore(uuid) to authenticated;

do $$
begin
  if to_regnamespace('cron') is not null then perform cron.schedule('leads-expire', '40 3 * * *', 'select public.crm_leads_expire()'); end if;
end $$;
