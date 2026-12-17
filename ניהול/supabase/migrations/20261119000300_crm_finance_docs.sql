-- RIMOV CRM · money (charges, receipts, reversals, retainers) and documents
-- (quote, work agreement, maintenance annex, payment acknowledgement draft) with numbering,
-- frozen versions and one portal signature per version.
--
-- Professional restrictions (see PRD §10): the business has no open tax file, so
--  • nothing here issues a tax document; there is no receipt kind at all,
--  • a payment acknowledgement can be drafted but not shared until the owner enables it
--    after professional review (business profile flag),
--  • contracts / agreements / annexes are shared for signing only once the legal party and
--    signer are filled in and signing is enabled.

create table public.crm_business_profile (
  singleton               boolean primary key default true check (singleton),
  updated_at              timestamptz not null default now(),
  display_name            text not null default 'RIMOV Technologies' check (char_length(display_name) <= 120),
  legal_name              text check (char_length(legal_name) <= 120),
  legal_id                text check (char_length(legal_id) <= 20),
  signer_name             text check (char_length(signer_name) <= 120),
  signer_title            text check (char_length(signer_title) <= 80),
  address                 text check (char_length(address) <= 200),
  email                   text check (char_length(email) <= 200),
  phone                   text check (char_length(phone) <= 40),
  website                 text check (char_length(website) <= 200),
  registration_status     text not null default 'none' check (registration_status in ('none', 'osek_patur', 'osek_murshe', 'company')),
  payment_notice_enabled  boolean not null default false,
  signing_enabled         boolean not null default false,
  reviewed_at             timestamptz,
  reviewed_note           text check (char_length(reviewed_note) <= 500)
);
insert into public.crm_business_profile (singleton) values (true);

create table public.crm_retainer_plans (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  client_id       uuid not null references public.crm_clients (id) on delete restrict,
  site_id         uuid references public.crm_sites (id) on delete restrict,
  name            text not null check (char_length(btrim(name)) between 1 and 120),
  monthly_agorot  bigint not null check (monthly_agorot > 0),
  billing_day     integer not null check (billing_day between 1 and 31),
  starts_on       date not null,
  ends_on         date,
  state           text not null default 'active' check (state in ('active', 'paused', 'ended')),
  scope_text      text check (char_length(scope_text) <= 4000),
  published_at    timestamptz
);
create index crm_retainers_state on public.crm_retainer_plans (state, starts_on);

create table public.crm_charges (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  client_id      uuid not null references public.crm_clients (id) on delete restrict,
  project_id     uuid references public.crm_projects (id) on delete restrict,
  stage_id       uuid references public.crm_project_stages (id) on delete restrict,
  retainer_id    uuid references public.crm_retainer_plans (id) on delete restrict,
  period_month   date check (period_month is null or extract(day from period_month) = 1),
  title          text not null check (char_length(btrim(title)) between 1 and 160),
  amount_agorot  bigint not null check (amount_agorot > 0),
  due_on         date not null,
  cancelled_at   timestamptz,
  cancel_reason  text check (char_length(cancel_reason) <= 300),
  published_at   timestamptz
);
create unique index crm_charges_retainer_month on public.crm_charges (retainer_id, period_month) where retainer_id is not null;
create index crm_charges_client on public.crm_charges (client_id, due_on);

create table public.crm_payment_events (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  client_id      uuid not null references public.crm_clients (id) on delete restrict,
  charge_id      uuid not null references public.crm_charges (id) on delete restrict,
  kind           text not null check (kind in ('receipt', 'reversal')),
  amount_agorot  bigint not null check (amount_agorot > 0),
  happened_at    timestamptz not null,
  method         text not null check (method in ('transfer', 'bit', 'paybox', 'cash', 'check', 'card', 'other')),
  reference      text check (char_length(reference) <= 80),
  note           text check (char_length(note) <= 300),
  reverses_id    uuid unique references public.crm_payment_events (id) on delete restrict,
  operation_key  uuid not null unique,
  constraint crm_reversal_link check ((kind = 'reversal') = (reverses_id is not null))
);
create index crm_payments_time on public.crm_payment_events (happened_at, client_id);

create table public.crm_document_templates (
  id                  uuid primary key default gen_random_uuid(),
  created_at          timestamptz not null default now(),
  kind                text not null check (kind in ('quote', 'agreement', 'maintenance_annex', 'payment_notice')),
  version             integer not null,
  title               text not null,
  blocks              jsonb not null,
  required_variables  text[] not null default '{}',
  active              boolean not null default true,
  unique (kind, version)
);
create unique index crm_doc_templates_active on public.crm_document_templates (kind) where active;

create table public.crm_documents (
  id                 uuid primary key default gen_random_uuid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  revision           integer not null default 1,
  client_id          uuid not null references public.crm_clients (id) on delete restrict,
  project_id         uuid references public.crm_projects (id) on delete restrict,
  site_id            uuid references public.crm_sites (id) on delete restrict,
  payment_event_id   uuid references public.crm_payment_events (id) on delete restrict,
  kind               text not null check (kind in ('quote', 'agreement', 'maintenance_annex', 'payment_notice')),
  title              text not null check (char_length(btrim(title)) between 1 and 160),
  status             text not null default 'draft' check (status in ('draft', 'sent', 'viewed', 'signed', 'cancelled')),
  number             text unique,
  needs_signature    boolean not null default false,
  active_version_id  uuid,
  cancelled_reason   text check (char_length(cancelled_reason) <= 300),
  supersedes_id      uuid references public.crm_documents (id) on delete restrict,
  constraint crm_doc_payment check (kind <> 'payment_notice' or payment_event_id is not null),
  constraint crm_doc_scope check (kind not in ('agreement', 'quote') or project_id is not null),
  constraint crm_doc_annex check (kind <> 'maintenance_annex' or site_id is not null or project_id is not null),
  constraint crm_doc_sign check (not needs_signature or kind in ('agreement', 'maintenance_annex', 'quote'))
);
create unique index crm_doc_one_notice on public.crm_documents (payment_event_id) where kind = 'payment_notice' and status <> 'cancelled';
create index crm_documents_client on public.crm_documents (client_id, status);

create table public.crm_document_versions (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  document_id    uuid not null references public.crm_documents (id) on delete restrict,
  client_id      uuid not null references public.crm_clients (id) on delete restrict,
  template_id    uuid not null references public.crm_document_templates (id) on delete restrict,
  version        integer not null,
  blocks         jsonb not null,
  data_snapshot  jsonb not null,
  html_sha256    bytea,
  frozen_at      timestamptz,
  unique (document_id, version)
);
alter table public.crm_documents add constraint crm_documents_active_version
  foreign key (active_version_id) references public.crm_document_versions (id) on delete restrict;

create table public.crm_document_recipients (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  document_id      uuid not null references public.crm_documents (id) on delete restrict,
  version_id       uuid not null references public.crm_document_versions (id) on delete restrict,
  membership_id    uuid not null references public.crm_portal_memberships (id) on delete restrict,
  purpose          text not null check (purpose in ('signer', 'reader')),
  published_at     timestamptz not null default now(),
  first_viewed_at  timestamptz,
  revoked_at       timestamptz,
  unique (version_id, membership_id, purpose)
);
create unique index crm_doc_one_signer on public.crm_document_recipients (version_id) where purpose = 'signer' and revoked_at is null;

create table public.crm_sign_challenges (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  recipient_id  uuid not null references public.crm_document_recipients (id) on delete cascade,
  token_sha256  bytea not null unique,
  expires_at    timestamptz not null,
  used_at       timestamptz
);

create table public.crm_signatures (
  id                    uuid primary key default gen_random_uuid(),
  created_at            timestamptz not null default now(),
  document_id           uuid not null references public.crm_documents (id) on delete restrict,
  version_id            uuid not null unique references public.crm_document_versions (id) on delete restrict,
  recipient_id          uuid not null unique references public.crm_document_recipients (id) on delete restrict,
  signer_snapshot       jsonb not null,
  signed_at             timestamptz not null default now(),
  pre_sign_sha256       bytea not null,
  consent_version       text not null,
  authentication_method text not null,
  ip_cipher             text,
  device_summary        text check (char_length(device_summary) <= 160),
  evidence_sha256       bytea not null
);

create table public.crm_number_counters (
  kind           text not null,
  calendar_year  integer not null,
  next_value     bigint not null default 1,
  primary key (kind, calendar_year)
);

alter table public.crm_business_profile enable row level security;
alter table public.crm_retainer_plans enable row level security;
alter table public.crm_charges enable row level security;
alter table public.crm_payment_events enable row level security;
alter table public.crm_document_templates enable row level security;
alter table public.crm_documents enable row level security;
alter table public.crm_document_versions enable row level security;
alter table public.crm_document_recipients enable row level security;
alter table public.crm_sign_challenges enable row level security;
alter table public.crm_signatures enable row level security;
alter table public.crm_number_counters enable row level security;
revoke all on public.crm_business_profile, public.crm_retainer_plans, public.crm_charges, public.crm_payment_events,
  public.crm_document_templates, public.crm_documents, public.crm_document_versions, public.crm_document_recipients,
  public.crm_sign_challenges, public.crm_signatures, public.crm_number_counters from anon, authenticated, public;

-- ───────────────────────── Starting document templates ─────────────────────────
-- Blocks: {id, type: heading|paragraph|list|amounts|signature|notice, title?, text?, items?}. Text is plain; {{variables}} only.

insert into public.crm_document_templates (kind, version, title, blocks, required_variables) values
('quote', 1, 'הצעת מחיר', '[
  {"id":"intro","type":"paragraph","text":"הצעה זו כוללת את השירותים המפורטים להלן עבור {{client.name}} בפרויקט {{project.name}}."},
  {"id":"goal","type":"paragraph","title":"מטרת הפרויקט","text":"{{project.scope}}"},
  {"id":"includes","type":"list","title":"מה כלול","items":["אפיון ומבנה עמודים","עיצוב ממשק","פיתוח והתאמה למובייל","העלאה לאוויר"]},
  {"id":"timeline","type":"paragraph","title":"לוחות זמנים","text":"מועד יעד משוער: {{project.due}}. לוח הזמנים תלוי בקבלת תוכן ואישורים מהלקוח."},
  {"id":"price","type":"amounts","title":"מחיר ואבני דרך"},
  {"id":"validity","type":"paragraph","title":"תוקף","text":"ההצעה בתוקף ל־30 יום מתאריך הפקתה."}
]'::jsonb, array['business.display_name', 'client.name', 'project.name', 'project.price']),
('agreement', 1, 'הסכם עבודה', '[
  {"id":"parties","type":"paragraph","title":"הצדדים","text":"הסכם זה נערך בין {{business.legal_name}} (להלן: ״הספק״) לבין {{client.name}} (להלן: ״הלקוח״)."},
  {"id":"scope","type":"paragraph","title":"היקף ותוצרים","text":"השירותים והתוצרים בפרויקט {{project.name}} מפורטים בנספח ההיקף. שינויים בהיקף יתועדו ויאושרו מראש בכתב.\n{{project.scope}}"},
  {"id":"client","type":"paragraph","title":"אחריות הלקוח לתוכן","text":"הלקוח אחראי לספק תוכן, תמונות וגישות במועד, ולזכויות השימוש בהם."},
  {"id":"dates","type":"paragraph","title":"מועדים ותלויות","text":"מועד יעד: {{project.due}}. עיכוב בהעברת חומרים או אישורים מזיז את המועדים בהתאם."},
  {"id":"price","type":"amounts","title":"מחיר ותשלום"},
  {"id":"approvals","type":"paragraph","title":"אישורים ועלייה לאוויר","text":"כל שלב עיצוב מאושר בפורטל הלקוח. אישור מתועד עם תאריך וגרסה."},
  {"id":"rights","type":"paragraph","title":"זכויות","text":"[נדרש לאישור מקצועי: נוסח זכויות קניין רוחני והעברתן]"},
  {"id":"liability","type":"paragraph","title":"אחריות וביטול","text":"[נדרש לאישור מקצועי: הגבלת אחריות, ביטול ופיצוי]"},
  {"id":"sign","type":"signature","title":"חתימות"}
]'::jsonb, array['business.legal_name', 'business.signer_name', 'client.name', 'project.name', 'project.price']),
('maintenance_annex', 1, 'נספח תחזוקה', '[
  {"id":"site","type":"paragraph","title":"אתר ותקופת שירות","text":"התחזוקה חלה על {{site.url}} וכוללת את הפעולות המפורטות בנספח זה."},
  {"id":"included","type":"list","title":"פעולות כלולות","items":["עדכוני תוכן קלים","בדיקת זמינות","תיקון תקלות באתר הקיים"]},
  {"id":"extra","type":"list","title":"פעולות הדורשות הצעה","items":["עמודים או פיצ׳רים חדשים","שינויי עיצוב מהותיים"]},
  {"id":"price","type":"amounts","title":"תשלום חודשי וסיום"},
  {"id":"terms","type":"paragraph","title":"התחייבויות וחריגים","text":"[נדרש לאישור מקצועי: זמני תגובה, חריגים וסיום ההתקשרות]"},
  {"id":"sign","type":"signature","title":"חתימות"}
]'::jsonb, array['business.legal_name', 'business.signer_name', 'client.name', 'site.url', 'retainer.monthly']),
('payment_notice', 1, 'אישור קבלת תשלום', '[
  {"id":"body","type":"paragraph","text":"אנו מאשרים התקבלות של {{payment.amount}} בתאריך {{payment.date}} עבור {{charge.title}}."},
  {"id":"method","type":"paragraph","text":"אמצעי תשלום: {{payment.method}}"},
  {"id":"notice","type":"notice","text":"אישור קבלת תשלום בלבד. אינו קבלה או חשבונית מס ואינו מחליף מסמך הנדרש לפי דין."}
]'::jsonb, array['business.display_name', 'client.name', 'payment.amount', 'payment.date', 'charge.title']);

-- ───────────────────────── Business profile ─────────────────────────

create or replace function public.crm_business_json(b public.crm_business_profile)
returns jsonb language sql stable
as $$
  select jsonb_build_object('displayName', b.display_name, 'legalName', b.legal_name, 'legalId', b.legal_id,
    'signerName', b.signer_name, 'signerTitle', b.signer_title, 'address', b.address, 'email', b.email, 'phone', b.phone,
    'website', b.website, 'registrationStatus', b.registration_status, 'paymentNoticeEnabled', b.payment_notice_enabled,
    'signingEnabled', b.signing_enabled, 'reviewedAt', b.reviewed_at, 'reviewedNote', b.reviewed_note, 'updatedAt', b.updated_at)
$$;

create or replace function public.crm_business_get()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return (select public.crm_business_json(b) from public.crm_business_profile b);
end;
$$;

-- Enabling signing or payment notices is an explicit owner statement that the wording and process
-- were reviewed professionally; it is logged with the note.
create or replace function public.crm_business_save(p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare b public.crm_business_profile; v_sign boolean; v_notice boolean;
begin
  perform public.crm_require_owner();
  select * into b from public.crm_business_profile for update;
  v_sign := coalesce((p_data ->> 'signingEnabled')::boolean, b.signing_enabled);
  v_notice := coalesce((p_data ->> 'paymentNoticeEnabled')::boolean, b.payment_notice_enabled);
  if (v_sign and not b.signing_enabled) or (v_notice and not b.payment_notice_enabled) then
    if char_length(btrim(coalesce(p_data ->> 'reviewedNote', ''))) < 5 then
      raise exception 'review note required' using errcode = '22023', hint = 'review_note';
    end if;
  end if;
  if v_sign and (nullif(btrim(coalesce(p_data ->> 'legalName', b.legal_name)), '') is null
                 or nullif(btrim(coalesce(p_data ->> 'signerName', b.signer_name)), '') is null) then
    raise exception 'legal party required' using errcode = '22023', hint = 'legal_party';
  end if;
  if v_notice and coalesce(nullif(p_data ->> 'registrationStatus', ''), b.registration_status) = 'none' then
    raise exception 'registration required' using errcode = '22023', hint = 'registration';
  end if;
  update public.crm_business_profile set
    display_name = coalesce(nullif(btrim(p_data ->> 'displayName'), ''), display_name),
    legal_name = case when p_data ? 'legalName' then nullif(btrim(p_data ->> 'legalName'), '') else legal_name end,
    legal_id = case when p_data ? 'legalId' then nullif(btrim(p_data ->> 'legalId'), '') else legal_id end,
    signer_name = case when p_data ? 'signerName' then nullif(btrim(p_data ->> 'signerName'), '') else signer_name end,
    signer_title = case when p_data ? 'signerTitle' then nullif(btrim(p_data ->> 'signerTitle'), '') else signer_title end,
    address = case when p_data ? 'address' then nullif(btrim(p_data ->> 'address'), '') else address end,
    email = case when p_data ? 'email' then nullif(btrim(p_data ->> 'email'), '') else email end,
    phone = case when p_data ? 'phone' then nullif(btrim(p_data ->> 'phone'), '') else phone end,
    website = case when p_data ? 'website' then nullif(btrim(p_data ->> 'website'), '') else website end,
    registration_status = coalesce(nullif(p_data ->> 'registrationStatus', ''), registration_status),
    signing_enabled = v_sign, payment_notice_enabled = v_notice,
    reviewed_at = case when (v_sign and not b.signing_enabled) or (v_notice and not b.payment_notice_enabled) then now() else reviewed_at end,
    reviewed_note = case when p_data ? 'reviewedNote' and nullif(btrim(p_data ->> 'reviewedNote'), '') is not null then btrim(p_data ->> 'reviewedNote') else reviewed_note end,
    updated_at = now()
  returning * into b;
  perform public.crm_log('business.save', 'business_profile', 'singleton', null,
                         jsonb_build_object('signing', v_sign, 'paymentNotice', v_notice));
  return public.crm_business_json(b);
end;
$$;

-- ───────────────────────── Charges & payments ─────────────────────────

create or replace function public.crm_charge_paid(p_charge uuid)
returns bigint language sql stable security definer set search_path = public
as $$
  select coalesce(sum(case when kind = 'receipt' then amount_agorot else -amount_agorot end), 0)::bigint
  from public.crm_payment_events where charge_id = p_charge
$$;

create or replace function public.crm_charge_json(c public.crm_charges)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('id', c.id, 'clientId', c.client_id, 'clientName', (select name from public.crm_clients where id = c.client_id),
    'projectId', c.project_id, 'projectTitle', (select title from public.crm_projects where id = c.project_id),
    'stageId', c.stage_id, 'retainerId', c.retainer_id, 'periodMonth', c.period_month, 'title', c.title, 'amountAgorot', c.amount_agorot,
    'dueOn', c.due_on, 'cancelledAt', c.cancelled_at, 'cancelReason', c.cancel_reason, 'publishedAt', c.published_at,
    'paidAgorot', public.crm_charge_paid(c.id),
    'balanceAgorot', case when c.cancelled_at is null then c.amount_agorot - public.crm_charge_paid(c.id) else 0 end,
    'status', case when c.cancelled_at is not null then 'cancelled'
                   when public.crm_charge_paid(c.id) >= c.amount_agorot then 'paid'
                   when public.crm_charge_paid(c.id) > 0 then 'partial' else 'open' end,
    'late', c.cancelled_at is null and public.crm_charge_paid(c.id) < c.amount_agorot and c.due_on < public.crm_today(),
    'payments', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'kind', p.kind, 'amountAgorot', p.amount_agorot, 'at', p.happened_at,
                                                              'method', p.method, 'reference', p.reference, 'note', p.note, 'reversesId', p.reverses_id,
                                                              'reversed', exists (select 1 from public.crm_payment_events r where r.reverses_id = p.id),
                                                              'noticeId', (select d.id from public.crm_documents d where d.payment_event_id = p.id and d.status <> 'cancelled'))
                                           order by p.happened_at, p.created_at)
                          from public.crm_payment_events p where p.charge_id = c.id), '[]'::jsonb))
$$;

-- Creates the monthly retainer charges up to this month. Safe to run again (unique retainer + month).
create or replace function public.crm_retainers_run()
returns integer language plpgsql volatile security definer set search_path = public
as $$
declare r public.crm_retainer_plans; m date; v_due date; v_n integer := 0; v_last date;
begin
  for r in select * from public.crm_retainer_plans where state = 'active' loop
    m := date_trunc('month', r.starts_on)::date;
    while m <= date_trunc('month', public.crm_today())::date and (r.ends_on is null or m <= r.ends_on) loop
      v_last := (m + interval '1 month - 1 day')::date;
      v_due := least(m + (r.billing_day - 1), v_last);
      if v_due >= r.starts_on then
        insert into public.crm_charges (client_id, retainer_id, period_month, title, amount_agorot, due_on)
        values (r.client_id, r.id, m, r.name || ' · ' || to_char(m, 'MM/YYYY'), r.monthly_agorot, v_due)
        on conflict (retainer_id, period_month) where retainer_id is not null do nothing;
        if found then v_n := v_n + 1; end if;
      end if;
      m := (m + interval '1 month')::date;
    end loop;
  end loop;
  return v_n;
end;
$$;

create or replace function public.crm_finance(p_year integer default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_year integer := coalesce(p_year, extract(year from public.crm_today())::integer);
begin
  perform public.crm_require_owner();
  perform public.crm_retainers_run();
  return jsonb_build_object(
    'year', v_year,
    'charges', coalesce((select jsonb_agg(public.crm_charge_json(c) order by c.due_on desc, c.created_at desc)
                         from public.crm_charges c where c.created_at > now() - interval '18 months' or c.cancelled_at is null), '[]'::jsonb),
    'retainers', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'clientId', r.client_id, 'clientName', c.name, 'siteId', r.site_id,
                                                               'name', r.name, 'monthlyAgorot', r.monthly_agorot, 'billingDay', r.billing_day,
                                                               'startsOn', r.starts_on, 'endsOn', r.ends_on, 'state', r.state,
                                                               'scope', r.scope_text, 'publishedAt', r.published_at) order by c.name)
                           from public.crm_retainer_plans r join public.crm_clients c on c.id = r.client_id where r.state <> 'ended'), '[]'::jsonb),
    -- Money actually received, by Israeli calendar month (receipts minus reversals).
    'months', coalesce((select jsonb_agg(jsonb_build_object('month', mm, 'receivedAgorot', total) order by mm)
                        from (select to_char(happened_at at time zone 'Asia/Jerusalem', 'YYYY-MM') mm,
                                     sum(case when kind = 'receipt' then amount_agorot else -amount_agorot end) total
                                from public.crm_payment_events
                               where extract(year from happened_at at time zone 'Asia/Jerusalem') = v_year
                               group by 1) x), '[]'::jsonb),
    'openAgorot', coalesce((select sum(c.amount_agorot - public.crm_charge_paid(c.id)) from public.crm_charges c
                            where c.cancelled_at is null and c.amount_agorot > public.crm_charge_paid(c.id)), 0),
    'lateAgorot', coalesce((select sum(c.amount_agorot - public.crm_charge_paid(c.id)) from public.crm_charges c
                            where c.cancelled_at is null and c.due_on < public.crm_today() and c.amount_agorot > public.crm_charge_paid(c.id)), 0));
end;
$$;

-- p_data: clientId, projectId, stageId, title, amountAgorot, dueOn, published
create or replace function public.crm_charge_save(p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare c public.crm_charges; v_client uuid := (p_data ->> 'clientId')::uuid; v_project uuid := nullif(p_data ->> 'projectId', '')::uuid;
  v_stage uuid := nullif(p_data ->> 'stageId', '')::uuid;
begin
  perform public.crm_require_owner();
  if v_project is not null and not exists (select 1 from public.crm_projects where id = v_project and client_id = v_client) then
    raise exception 'invalid project' using errcode = '22023';
  end if;
  if v_stage is not null and not exists (select 1 from public.crm_project_stages where id = v_stage and project_id = v_project) then
    raise exception 'invalid stage' using errcode = '22023';
  end if;
  insert into public.crm_charges (client_id, project_id, stage_id, title, amount_agorot, due_on, published_at)
  values (v_client, v_project, v_stage, btrim(p_data ->> 'title'), (p_data ->> 'amountAgorot')::bigint, (p_data ->> 'dueOn')::date,
          case when coalesce((p_data ->> 'published')::boolean, false) then now() end)
  returning * into c;
  perform public.crm_activity(v_client, 'payment', 'חיוב: ' || c.title, v_project);
  perform public.crm_log('charge.create', 'charge', c.id::text, v_client);
  return public.crm_charge_json(c);
end;
$$;

create or replace function public.crm_charge_cancel(p_id uuid, p_reason text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare c public.crm_charges;
begin
  perform public.crm_require_owner();
  select * into c from public.crm_charges where id = p_id for update;
  if c.id is null or c.cancelled_at is not null then raise exception 'not found' using errcode = 'P0002'; end if;
  if public.crm_charge_paid(p_id) <> 0 then raise exception 'has payments' using errcode = '22023', hint = 'has_payments'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then raise exception 'reason required' using errcode = '22023', hint = 'reason'; end if;
  update public.crm_charges set cancelled_at = now(), cancel_reason = btrim(p_reason) where id = p_id returning * into c;
  perform public.crm_log('charge.cancel', 'charge', p_id::text, c.client_id);
  return public.crm_charge_json(c);
end;
$$;

-- Records money that actually arrived. Idempotent by operation key; never above the open balance.
create or replace function public.crm_payment_record(p_charge uuid, p_amount_agorot bigint, p_happened_at timestamptz, p_method text,
                                                     p_reference text, p_note text, p_operation_key uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare c public.crm_charges; v_balance bigint;
begin
  perform public.crm_require_owner();
  if exists (select 1 from public.crm_payment_events where operation_key = p_operation_key) then
    select * into c from public.crm_charges where id = p_charge;
    return public.crm_charge_json(c);
  end if;
  select * into c from public.crm_charges where id = p_charge for update;
  if c.id is null or c.cancelled_at is not null then raise exception 'not found' using errcode = 'P0002'; end if;
  v_balance := c.amount_agorot - public.crm_charge_paid(p_charge);
  if p_amount_agorot is null or p_amount_agorot <= 0 or p_amount_agorot > v_balance then
    raise exception 'amount' using errcode = '22023', hint = 'amount';
  end if;
  if p_happened_at > now() + interval '1 hour' then raise exception 'future' using errcode = '22023', hint = 'future'; end if;
  insert into public.crm_payment_events (client_id, charge_id, kind, amount_agorot, happened_at, method, reference, note, operation_key)
  values (c.client_id, p_charge, 'receipt', p_amount_agorot, p_happened_at, p_method, nullif(btrim(p_reference), ''), nullif(btrim(p_note), ''), p_operation_key);
  perform public.crm_activity(c.client_id, 'payment', 'התקבל תשלום עבור ' || c.title, c.project_id);
  perform public.crm_log('payment.receipt', 'charge', p_charge::text, c.client_id, jsonb_build_object('agorot', p_amount_agorot));
  return public.crm_charge_json(c);
end;
$$;

-- A recorded payment is locked; corrections are a linked reversal.
create or replace function public.crm_payment_reverse(p_payment uuid, p_reason text, p_operation_key uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare p public.crm_payment_events; c public.crm_charges;
begin
  perform public.crm_require_owner();
  select * into p from public.crm_payment_events where id = p_payment and kind = 'receipt' for update;
  if p.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into c from public.crm_charges where id = p.charge_id;
  if exists (select 1 from public.crm_payment_events where operation_key = p_operation_key or reverses_id = p_payment) then
    return public.crm_charge_json(c);
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then raise exception 'reason required' using errcode = '22023', hint = 'reason'; end if;
  insert into public.crm_payment_events (client_id, charge_id, kind, amount_agorot, happened_at, method, note, reverses_id, operation_key)
  values (p.client_id, p.charge_id, 'reversal', p.amount_agorot, now(), p.method, btrim(p_reason), p.id, p_operation_key);
  update public.crm_documents set status = 'cancelled', cancelled_reason = 'התשלום בוטל: ' || btrim(p_reason)
   where payment_event_id = p_payment and status <> 'cancelled';
  perform public.crm_log('payment.reversal', 'charge', p.charge_id::text, p.client_id, jsonb_build_object('agorot', p.amount_agorot));
  return public.crm_charge_json(c);
end;
$$;

-- p_data: clientId, siteId, name, monthlyAgorot, billingDay, startsOn, endsOn, scope, state, published
create or replace function public.crm_retainer_save(p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_client uuid := (p_data ->> 'clientId')::uuid; v_site uuid := nullif(p_data ->> 'siteId', '')::uuid; v_id uuid;
begin
  perform public.crm_require_owner();
  if v_site is not null and not exists (select 1 from public.crm_sites where id = v_site and client_id = v_client) then
    raise exception 'invalid site' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.crm_retainer_plans (client_id, site_id, name, monthly_agorot, billing_day, starts_on, ends_on, scope_text, published_at)
    values (v_client, v_site, btrim(p_data ->> 'name'), (p_data ->> 'monthlyAgorot')::bigint, (p_data ->> 'billingDay')::integer,
            (p_data ->> 'startsOn')::date, nullif(p_data ->> 'endsOn', '')::date, nullif(btrim(p_data ->> 'scope'), ''),
            case when coalesce((p_data ->> 'published')::boolean, false) then now() end)
    returning id into v_id;
    perform public.crm_activity(v_client, 'payment', 'ריטיינר: ' || btrim(p_data ->> 'name'));
  else
    update public.crm_retainer_plans set
      name = coalesce(nullif(btrim(p_data ->> 'name'), ''), name),
      monthly_agorot = coalesce(nullif(p_data ->> 'monthlyAgorot', '')::bigint, monthly_agorot),
      billing_day = coalesce(nullif(p_data ->> 'billingDay', '')::integer, billing_day),
      ends_on = case when p_data ? 'endsOn' then nullif(p_data ->> 'endsOn', '')::date else ends_on end,
      scope_text = case when p_data ? 'scope' then nullif(btrim(p_data ->> 'scope'), '') else scope_text end,
      state = coalesce(nullif(p_data ->> 'state', ''), state),
      published_at = case when p_data ? 'published' then case when (p_data ->> 'published')::boolean then coalesce(published_at, now()) end else published_at end
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  end if;
  perform public.crm_log('retainer.save', 'retainer', v_id::text, v_client);
  return public.crm_finance(null);
end;
$$;

-- ───────────────────────── Documents ─────────────────────────

create or replace function public.crm_fmt_ils(p bigint)
returns text language sql immutable
as $$ select case when p is null then null else '₪' || to_char(p / 100.0, 'FM999,999,990.00') end $$;

create or replace function public.crm_method_label(p text)
returns text language sql immutable
as $$ select case p when 'transfer' then 'העברה בנקאית' when 'bit' then 'ביט' when 'paybox' then 'פייבוקס' when 'cash' then 'מזומן'
                    when 'check' then 'צ׳ק' when 'card' then 'כרטיס אשראי' else 'אחר' end $$;

-- Every value a template may use, read now from the business profile, client, project, site, retainer and payment.
create or replace function public.crm_doc_data(p_client uuid, p_project uuid, p_site uuid, p_payment uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare b public.crm_business_profile; c public.crm_clients; p public.crm_projects; s public.crm_sites; t public.crm_contacts;
  pe public.crm_payment_events; ch public.crm_charges; r public.crm_retainer_plans;
begin
  select * into b from public.crm_business_profile;
  select * into c from public.crm_clients where id = p_client;
  select * into p from public.crm_projects where id = p_project;
  select * into s from public.crm_sites where id = p_site;
  select * into t from public.crm_contacts where client_id = p_client and primary_contact and archived_at is null;
  select * into pe from public.crm_payment_events where id = p_payment;
  select * into ch from public.crm_charges where id = pe.charge_id;
  select * into r from public.crm_retainer_plans where state = 'active' and client_id = p_client
     and (p_site is null or site_id = p_site or site_id is null) order by site_id = p_site desc nulls last limit 1;
  return jsonb_strip_nulls(jsonb_build_object(
    'business.display_name', b.display_name, 'business.legal_name', b.legal_name, 'business.legal_id', b.legal_id,
    'business.signer_name', b.signer_name, 'business.signer_title', b.signer_title, 'business.address', b.address,
    'business.email', b.email, 'business.phone', b.phone, 'business.website', b.website,
    'client.name', c.name, 'client.legal_id', c.legal_id, 'client.address', c.address,
    'contact.name', t.name, 'contact.email', t.email, 'contact.phone', coalesce(t.phone_display, t.phone_e164),
    'project.name', p.title, 'project.scope', p.scope_text, 'project.price', public.crm_fmt_ils(p.fixed_price_agorot),
    'project.price_agorot', p.fixed_price_agorot,
    'project.due', to_char(p.due_on, 'DD/MM/YYYY'),
    'site.url', s.public_url, 'site.name', s.name,
    'retainer.monthly', public.crm_fmt_ils(r.monthly_agorot), 'retainer.name', r.name,
    'payment.amount', public.crm_fmt_ils(pe.amount_agorot), 'payment.date', to_char(pe.happened_at at time zone 'Asia/Jerusalem', 'DD/MM/YYYY'),
    'payment.method', public.crm_method_label(pe.method), 'payment.reference', pe.reference, 'charge.title', ch.title,
    'milestones', (select jsonb_agg(jsonb_build_object('title', x.title, 'amount', public.crm_fmt_ils(x.amount_agorot), 'due', to_char(x.due_on, 'DD/MM/YYYY'))
                                    order by x.due_on)
                     from public.crm_charges x where x.project_id = p_project and x.cancelled_at is null and p_project is not null)));
end;
$$;

create or replace function public.crm_doc_missing(p_kind text, p_data jsonb)
returns text[] language sql stable security definer set search_path = public
as $$
  select coalesce(array_agg(v), '{}') from unnest((select required_variables from public.crm_document_templates where kind = p_kind and active)) v
  where nullif(p_data ->> v, '') is null
$$;

create or replace function public.crm_document_json(d public.crm_documents)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('id', d.id, 'clientId', d.client_id, 'clientName', (select name from public.crm_clients where id = d.client_id),
    'projectId', d.project_id, 'projectTitle', (select title from public.crm_projects where id = d.project_id), 'siteId', d.site_id,
    'paymentEventId', d.payment_event_id, 'kind', d.kind, 'title', d.title, 'status', d.status, 'number', d.number,
    'needsSignature', d.needs_signature, 'revision', d.revision, 'createdAt', d.created_at, 'updatedAt', d.updated_at,
    'cancelledReason', d.cancelled_reason, 'supersedesId', d.supersedes_id,
    'signedAt', (select s.signed_at from public.crm_signatures s where s.document_id = d.id order by s.signed_at desc limit 1))
$$;

create or replace function public.crm_documents_list(p_client uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(public.crm_document_json(d) order by d.updated_at desc)
                   from public.crm_documents d where p_client is null or d.client_id = p_client), '[]'::jsonb);
end;
$$;

create or replace function public.crm_document_get(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare d public.crm_documents; v public.crm_document_versions; v_data jsonb; b public.crm_business_profile;
begin
  perform public.crm_require_owner();
  select * into d from public.crm_documents where id = p_id;
  if d.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into v from public.crm_document_versions where document_id = p_id order by version desc limit 1;
  select * into b from public.crm_business_profile;
  v_data := case when v.frozen_at is not null then v.data_snapshot else public.crm_doc_data(d.client_id, d.project_id, d.site_id, d.payment_event_id) end;
  return public.crm_document_json(d) || jsonb_build_object(
    'version', jsonb_build_object('id', v.id, 'version', v.version, 'blocks', v.blocks, 'frozenAt', v.frozen_at,
                                  'htmlSha256', encode(v.html_sha256, 'hex')),
    'data', v_data,
    'missing', to_jsonb(public.crm_doc_missing(d.kind, v_data)),
    'business', public.crm_business_json(b),
    'contacts', coalesce((select jsonb_agg(jsonb_build_object('membershipId', m.id, 'contactName', t.name, 'email', a.email,
                                                              'canSign', m.can_sign, 'canFinance', m.can_finance))
                          from public.crm_portal_memberships m join public.crm_contacts t on t.id = m.contact_id
                          join public.crm_portal_accounts a on a.id = m.account_id
                          where m.client_id = d.client_id and m.state = 'active' and a.state = 'active'), '[]'::jsonb),
    'recipients', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'purpose', r.purpose, 'contactName', t.name,
                                                                'publishedAt', r.published_at, 'firstViewedAt', r.first_viewed_at, 'revokedAt', r.revoked_at))
                            from public.crm_document_recipients r join public.crm_portal_memberships m on m.id = r.membership_id
                            join public.crm_contacts t on t.id = m.contact_id where r.version_id = v.id), '[]'::jsonb),
    'signature', (select jsonb_build_object('signedAt', s.signed_at, 'signer', s.signer_snapshot, 'preSignSha256', encode(s.pre_sign_sha256, 'hex'),
                                            'evidenceSha256', encode(s.evidence_sha256, 'hex'), 'consentVersion', s.consent_version,
                                            'method', s.authentication_method, 'device', s.device_summary)
                    from public.crm_signatures s where s.version_id = v.id),
    'versions', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'version', x.version, 'frozenAt', x.frozen_at) order by x.version desc)
                          from public.crm_document_versions x where x.document_id = p_id), '[]'::jsonb),
    'restrictions', jsonb_build_object(
       'signingEnabled', b.signing_enabled, 'paymentNoticeEnabled', b.payment_notice_enabled,
       'canPublish', case d.kind when 'payment_notice' then b.payment_notice_enabled
                                 when 'quote' then true
                                 else b.signing_enabled end));
end;
$$;

-- p_data: kind, clientId, projectId, siteId, paymentEventId, title, needsSignature
create or replace function public.crm_document_create(p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare d public.crm_documents; t public.crm_document_templates; v_kind text := p_data ->> 'kind';
  v_client uuid := (p_data ->> 'clientId')::uuid; v_project uuid := nullif(p_data ->> 'projectId', '')::uuid;
  v_site uuid := nullif(p_data ->> 'siteId', '')::uuid; v_payment uuid := nullif(p_data ->> 'paymentEventId', '')::uuid;
begin
  perform public.crm_require_owner();
  select * into t from public.crm_document_templates where kind = v_kind and active;
  if t.id is null then raise exception 'invalid kind' using errcode = '22023'; end if;
  if v_project is not null and not exists (select 1 from public.crm_projects where id = v_project and client_id = v_client) then
    raise exception 'invalid project' using errcode = '22023', hint = 'project';
  end if;
  if v_site is not null and not exists (select 1 from public.crm_sites where id = v_site and client_id = v_client) then
    raise exception 'invalid site' using errcode = '22023', hint = 'site';
  end if;
  if v_kind = 'payment_notice' then
    if v_payment is null or not exists (select 1 from public.crm_payment_events p where p.id = v_payment and p.client_id = v_client
                                         and p.kind = 'receipt' and not exists (select 1 from public.crm_payment_events r where r.reverses_id = p.id)) then
      raise exception 'invalid payment' using errcode = '22023', hint = 'payment';
    end if;
    select * into d from public.crm_documents where payment_event_id = v_payment and kind = 'payment_notice' and status <> 'cancelled';
    if d.id is not null then return public.crm_document_get(d.id); end if;
  end if;
  insert into public.crm_documents (client_id, project_id, site_id, payment_event_id, kind, title, needs_signature)
  values (v_client, v_project, v_site, v_payment, v_kind,
          coalesce(nullif(btrim(p_data ->> 'title'), ''), t.title || ' · ' || (select name from public.crm_clients where id = v_client)),
          case when v_kind in ('agreement', 'maintenance_annex') then coalesce((p_data ->> 'needsSignature')::boolean, true)
               when v_kind = 'quote' then coalesce((p_data ->> 'needsSignature')::boolean, false) else false end)
  returning * into d;
  insert into public.crm_document_versions (document_id, client_id, template_id, version, blocks, data_snapshot)
  values (d.id, v_client, t.id, 1, t.blocks, '{}'::jsonb);
  perform public.crm_activity(v_client, 'document', 'טיוטה: ' || d.title, v_project, v_site);
  perform public.crm_log('document.create', 'document', d.id::text, v_client, jsonb_build_object('kind', v_kind));
  return public.crm_document_get(d.id);
end;
$$;

-- Edits the draft's blocks (the structure is validated; text is plain).
create or replace function public.crm_document_save(p_id uuid, p_revision integer, p_title text, p_blocks jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare d public.crm_documents; b jsonb;
begin
  perform public.crm_require_owner();
  select * into d from public.crm_documents where id = p_id for update;
  if d.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if d.revision is distinct from p_revision then perform public.crm_conflict(); end if;
  if d.status <> 'draft' then raise exception 'not a draft' using errcode = '22023', hint = 'not_draft'; end if;
  if jsonb_typeof(p_blocks) <> 'array' or jsonb_array_length(p_blocks) > 40 then raise exception 'invalid' using errcode = '22023'; end if;
  for b in select * from jsonb_array_elements(p_blocks) loop
    if not (b ->> 'type') = any (array['heading', 'paragraph', 'list', 'amounts', 'signature', 'notice'])
       or char_length(coalesce(b ->> 'text', '')) > 6000 or char_length(coalesce(b ->> 'title', '')) > 120 then
      raise exception 'invalid block' using errcode = '22023';
    end if;
  end loop;
  -- The legal notice of a payment acknowledgement cannot be removed.
  if d.kind = 'payment_notice' and not exists (select 1 from jsonb_array_elements(p_blocks) x where x ->> 'type' = 'notice'
                                                 and x ->> 'text' like 'אישור קבלת תשלום בלבד%') then
    raise exception 'notice required' using errcode = '22023', hint = 'notice';
  end if;
  update public.crm_document_versions set blocks = p_blocks
   where document_id = p_id and version = (select max(version) from public.crm_document_versions where document_id = p_id) and frozen_at is null;
  update public.crm_documents set title = coalesce(nullif(btrim(p_title), ''), title), revision = revision + 1, updated_at = now()
   where id = p_id;
  return public.crm_document_get(p_id);
end;
$$;

-- Freezes the draft and shares it in the portal. The app renders the HTML from the frozen blocks
-- and data, and passes its sha256 (the same renderer verifies it again at signing time).
-- p_recipients: [{membershipId, purpose: signer|reader}]
create or replace function public.crm_document_publish(p_id uuid, p_revision integer, p_html_sha256 text, p_snapshot jsonb, p_recipients jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare d public.crm_documents; v public.crm_document_versions; b public.crm_business_profile; v_year integer; v_seq bigint;
  r jsonb; m public.crm_portal_memberships; v_missing text[]; v_signers integer := 0; v_prefix text;
begin
  perform public.crm_require_owner();
  select * into d from public.crm_documents where id = p_id for update;
  if d.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if d.revision is distinct from p_revision then perform public.crm_conflict(); end if;
  if d.status <> 'draft' then raise exception 'not a draft' using errcode = '22023', hint = 'not_draft'; end if;
  select * into b from public.crm_business_profile;
  if d.kind = 'payment_notice' and not b.payment_notice_enabled then
    raise exception 'payment notices disabled' using errcode = '22023', hint = 'notice_disabled';
  end if;
  if d.kind in ('agreement', 'maintenance_annex') and not b.signing_enabled then
    raise exception 'signing disabled' using errcode = '22023', hint = 'signing_disabled';
  end if;
  if p_html_sha256 !~ '^[0-9a-f]{64}$' then raise exception 'hash' using errcode = '22023'; end if;
  -- The snapshot the app rendered must be today's data (no stale or forged values).
  if p_snapshot is distinct from public.crm_doc_data(d.client_id, d.project_id, d.site_id, d.payment_event_id) then
    perform public.crm_conflict();
  end if;
  v_missing := public.crm_doc_missing(d.kind, p_snapshot);
  if cardinality(v_missing) > 0 then
    raise exception 'missing variables' using errcode = '22023', hint = 'missing:' || array_to_string(v_missing, ',');
  end if;
  select * into v from public.crm_document_versions where document_id = p_id order by version desc limit 1 for update;

  for r in select * from jsonb_array_elements(coalesce(p_recipients, '[]'::jsonb)) loop
    select * into m from public.crm_portal_memberships where id = (r ->> 'membershipId')::uuid and client_id = d.client_id and state = 'active';
    if m.id is null then raise exception 'invalid recipient' using errcode = '22023', hint = 'recipient'; end if;
    if r ->> 'purpose' = 'signer' then
      if not d.needs_signature or not m.can_sign then raise exception 'invalid signer' using errcode = '22023', hint = 'signer'; end if;
      v_signers := v_signers + 1;
    end if;
    if d.kind = 'payment_notice' and not m.can_finance then raise exception 'finance permission' using errcode = '22023', hint = 'finance'; end if;
  end loop;
  if d.needs_signature and v_signers <> 1 then raise exception 'one signer' using errcode = '22023', hint = 'one_signer'; end if;
  if jsonb_array_length(coalesce(p_recipients, '[]'::jsonb)) = 0 then raise exception 'no recipients' using errcode = '22023', hint = 'recipients'; end if;

  -- Number: kept if a previous attempt already assigned one (retry after a failed render never double-counts).
  if d.number is null then
    v_year := extract(year from now() at time zone 'Asia/Jerusalem')::integer;
    insert into public.crm_number_counters (kind, calendar_year, next_value) values (d.kind, v_year, 1)
    on conflict (kind, calendar_year) do nothing;
    update public.crm_number_counters set next_value = next_value + 1 where kind = d.kind and calendar_year = v_year
    returning next_value - 1 into v_seq;
    v_prefix := case d.kind when 'quote' then 'Q' when 'agreement' then 'A' when 'maintenance_annex' then 'M' else 'P' end;
    update public.crm_documents set number = v_prefix || '-' || v_year || '-' || lpad(v_seq::text, 4, '0') where id = p_id;
  end if;
  update public.crm_document_versions set frozen_at = now(), data_snapshot = p_snapshot, html_sha256 = decode(p_html_sha256, 'hex')
   where id = v.id;
  for r in select * from jsonb_array_elements(p_recipients) loop
    insert into public.crm_document_recipients (document_id, version_id, membership_id, purpose)
    values (p_id, v.id, (r ->> 'membershipId')::uuid, r ->> 'purpose') on conflict do nothing;
  end loop;
  update public.crm_documents set status = 'sent', active_version_id = v.id, revision = revision + 1, updated_at = now()
   where id = p_id returning * into d;
  perform public.crm_activity(d.client_id, 'document', 'נשלח בפורטל: ' || d.title || ' · ' || d.number, d.project_id, d.site_id);
  perform public.crm_log('document.publish', 'document', p_id::text, d.client_id, jsonb_build_object('number', d.number, 'sha256', p_html_sha256));
  return public.crm_document_get(p_id);
end;
$$;

-- Assigns a number to a draft before its first render (so a failed render + retry keeps the number).
create or replace function public.crm_document_number_preview(p_id uuid)
returns text language plpgsql stable security definer set search_path = public
as $$
declare d public.crm_documents; v_year integer := extract(year from now() at time zone 'Asia/Jerusalem')::integer; v_next bigint;
begin
  perform public.crm_require_owner();
  select * into d from public.crm_documents where id = p_id;
  if d.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if d.number is not null then return d.number; end if;
  select next_value into v_next from public.crm_number_counters where kind = d.kind and calendar_year = v_year;
  return case d.kind when 'quote' then 'Q' when 'agreement' then 'A' when 'maintenance_annex' then 'M' else 'P' end
         || '-' || v_year || '-' || lpad(coalesce(v_next, 1)::text, 4, '0');
end;
$$;

-- A new wording after sending = a new draft that supersedes the old document (new number on publish).
create or replace function public.crm_document_supersede(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare d public.crm_documents; v public.crm_document_versions; n public.crm_documents;
begin
  perform public.crm_require_owner();
  select * into d from public.crm_documents where id = p_id;
  if d.id is null or d.status = 'draft' then raise exception 'invalid' using errcode = '22023'; end if;
  select * into v from public.crm_document_versions where id = d.active_version_id;
  insert into public.crm_documents (client_id, project_id, site_id, payment_event_id, kind, title, needs_signature, supersedes_id)
  values (d.client_id, d.project_id, d.site_id, null, case when d.kind = 'payment_notice' then 'quote' else d.kind end, d.title, d.needs_signature, d.id)
  returning * into n;
  insert into public.crm_document_versions (document_id, client_id, template_id, version, blocks, data_snapshot)
  values (n.id, n.client_id, v.template_id, 1, v.blocks, '{}'::jsonb);
  perform public.crm_log('document.supersede', 'document', p_id::text, d.client_id, jsonb_build_object('newId', n.id));
  return public.crm_document_get(n.id);
end;
$$;

create or replace function public.crm_document_cancel(p_id uuid, p_reason text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare d public.crm_documents;
begin
  perform public.crm_require_owner();
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then raise exception 'reason required' using errcode = '22023', hint = 'reason'; end if;
  update public.crm_documents set status = 'cancelled', cancelled_reason = btrim(p_reason), revision = revision + 1, updated_at = now()
   where id = p_id and status <> 'cancelled' returning * into d;
  if d.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  update public.crm_sign_challenges set used_at = now()
   where used_at is null and recipient_id in (select id from public.crm_document_recipients where document_id = p_id);
  perform public.crm_activity(d.client_id, 'document', 'בוטל: ' || d.title || ' · ' || btrim(p_reason), d.project_id, d.site_id);
  perform public.crm_log('document.cancel', 'document', p_id::text, d.client_id);
  return public.crm_document_get(p_id);
end;
$$;

-- ───────────────────────── Portal: documents & signing ─────────────────────────

create or replace function public.crm_portal_documents(p_client uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare m public.crm_portal_memberships := public.crm_portal_ctx(p_client);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'title', d.title, 'number', d.number, 'status', d.status,
                                                       'purpose', r.purpose, 'publishedAt', r.published_at, 'cancelledReason', d.cancelled_reason,
                                                       'signed', exists (select 1 from public.crm_signatures s where s.version_id = r.version_id))
                                    order by r.published_at desc)
                   from public.crm_document_recipients r join public.crm_documents d on d.id = r.document_id
                   where r.membership_id = m.id and r.revoked_at is null
                     and (d.kind <> 'payment_notice' or m.can_finance)), '[]'::jsonb);
end;
$$;

-- Opens a shared document (first real view marks it "viewed"). Returns the frozen blocks + data for rendering.
create or replace function public.crm_portal_document_open(p_client uuid, p_doc uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare m public.crm_portal_memberships := public.crm_portal_ctx(p_client); r public.crm_document_recipients; d public.crm_documents;
  v public.crm_document_versions;
begin
  select * into r from public.crm_document_recipients
   where document_id = p_doc and membership_id = m.id and revoked_at is null order by purpose = 'signer' desc limit 1;
  if r.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into d from public.crm_documents where id = p_doc;
  if d.kind = 'payment_notice' and not m.can_finance then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into v from public.crm_document_versions where id = r.version_id;
  if r.first_viewed_at is null then
    update public.crm_document_recipients set first_viewed_at = now() where id = r.id;
    if d.status = 'sent' then update public.crm_documents set status = 'viewed' where id = d.id; end if;
    perform public.crm_log('portal.document_view', 'document', d.id::text, d.client_id, '{}'::jsonb, 'portal');
  end if;
  return jsonb_build_object('id', d.id, 'kind', d.kind, 'title', d.title, 'number', d.number,
    'status', (select status from public.crm_documents where id = d.id), 'cancelledReason', d.cancelled_reason,
    'versionId', v.id, 'version', v.version, 'blocks', v.blocks, 'data', v.data_snapshot, 'htmlSha256', encode(v.html_sha256, 'hex'),
    'frozenAt', v.frozen_at, 'purpose', r.purpose, 'recipientId', r.id,
    'canSign', r.purpose = 'signer' and m.can_sign and d.status in ('sent', 'viewed') and d.needs_signature,
    'signature', (select jsonb_build_object('signedAt', s.signed_at, 'evidenceSha256', encode(s.evidence_sha256, 'hex'),
                                            'preSignSha256', encode(s.pre_sign_sha256, 'hex'), 'signer', s.signer_snapshot)
                    from public.crm_signatures s where s.version_id = v.id));
end;
$$;

-- Step 1 of signing: a short-lived single-use challenge bound to this recipient + version.
-- The app has just re-verified the signer's password; it passes only the sha256 of the token it keeps.
create or replace function public.crm_portal_sign_challenge(p_client uuid, p_doc uuid, p_token_sha256 text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare m public.crm_portal_memberships := public.crm_portal_ctx(p_client); r public.crm_document_recipients; d public.crm_documents;
begin
  if not m.can_sign then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_token_sha256 !~ '^[0-9a-f]{64}$' then raise exception 'invalid' using errcode = '22023'; end if;
  select * into d from public.crm_documents where id = p_doc and client_id = p_client;
  select * into r from public.crm_document_recipients
   where document_id = p_doc and membership_id = m.id and purpose = 'signer' and revoked_at is null and version_id = d.active_version_id;
  if r.id is null or d.status not in ('sent', 'viewed') then raise exception 'not found' using errcode = 'P0002'; end if;
  insert into public.crm_sign_challenges (recipient_id, token_sha256, expires_at)
  values (r.id, decode(p_token_sha256, 'hex'), now() + interval '5 minutes');
  return jsonb_build_object('versionId', r.version_id, 'expiresInSeconds', 300);
end;
$$;

-- Step 2: records the signature atomically. A second call returns the same signature.
create or replace function public.crm_portal_sign(p_client uuid, p_doc uuid, p_version uuid, p_token text, p_pre_sign_sha256 text,
                                                  p_consent_version text, p_ip_cipher text, p_device text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  m public.crm_portal_memberships := public.crm_portal_ctx(p_client); a public.crm_portal_accounts := public.crm_portal_account_active();
  d public.crm_documents; v public.crm_document_versions; r public.crm_document_recipients; ch public.crm_sign_challenges;
  s public.crm_signatures; v_signer jsonb; v_at timestamptz := now(); v_evidence text;
begin
  if not m.can_sign then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into d from public.crm_documents where id = p_doc and client_id = p_client for update;
  if d.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into s from public.crm_signatures where version_id = p_version;
  if s.id is not null then
    return jsonb_build_object('signedAt', s.signed_at, 'evidenceSha256', encode(s.evidence_sha256, 'hex'), 'already', true);
  end if;
  if d.status not in ('sent', 'viewed') or d.active_version_id is distinct from p_version then perform public.crm_conflict(); end if;
  select * into v from public.crm_document_versions where id = p_version;
  if encode(v.html_sha256, 'hex') is distinct from p_pre_sign_sha256 then perform public.crm_conflict(); end if;
  select * into r from public.crm_document_recipients
   where version_id = p_version and membership_id = m.id and purpose = 'signer' and revoked_at is null;
  if r.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into ch from public.crm_sign_challenges
   where recipient_id = r.id and token_sha256 = sha256(convert_to(coalesce(p_token, ''), 'UTF8')) for update;
  if ch.id is null or ch.used_at is not null or ch.expires_at < now() then
    raise exception 'challenge' using errcode = '22023', hint = 'challenge';
  end if;
  update public.crm_sign_challenges set used_at = now() where id = ch.id;
  v_signer := jsonb_build_object('accountId', a.id, 'displayName', a.display_name, 'email', a.email,
                                 'contactName', (select name from public.crm_contacts where id = m.contact_id),
                                 'roleTitle', (select role_title from public.crm_contacts where id = m.contact_id),
                                 'clientName', (select name from public.crm_clients where id = p_client));
  v_evidence := concat_ws('|', d.id, p_version, encode(v.html_sha256, 'hex'), v_signer::text, to_char(v_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
                          p_consent_version, 'password+challenge');
  insert into public.crm_signatures (document_id, version_id, recipient_id, signer_snapshot, signed_at, pre_sign_sha256, consent_version,
                                     authentication_method, ip_cipher, device_summary, evidence_sha256)
  values (d.id, p_version, r.id, v_signer, v_at, v.html_sha256, p_consent_version, 'password+challenge', p_ip_cipher, left(p_device, 160),
          sha256(convert_to(v_evidence, 'UTF8')))
  returning * into s;
  update public.crm_documents set status = 'signed', revision = revision + 1, updated_at = now() where id = d.id;
  perform public.crm_activity(p_client, 'document', 'נחתם בפורטל: ' || d.title || ' · ' || d.number, d.project_id, d.site_id, 'portal',
                              'signature:' || s.id, a.display_name);
  perform public.crm_log('portal.sign', 'document', d.id::text, p_client, jsonb_build_object('version', p_version), 'portal');
  return jsonb_build_object('signedAt', s.signed_at, 'evidenceSha256', encode(s.evidence_sha256, 'hex'), 'already', false);
end;
$$;

create or replace function public.crm_doc_templates_list()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'version', t.version, 'blocks', t.blocks,
                                                       'requiredVariables', to_jsonb(t.required_variables)) order by t.kind)
                   from public.crm_document_templates t where t.active), '[]'::jsonb);
end;
$$;

-- Saves an edited template as the new default for its kind (new version; existing documents keep theirs).
create or replace function public.crm_doc_template_save(p_kind text, p_title text, p_blocks jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare t public.crm_document_templates; v_version integer;
begin
  perform public.crm_require_owner();
  select * into t from public.crm_document_templates where kind = p_kind and active;
  if t.id is null then raise exception 'invalid' using errcode = '22023'; end if;
  if jsonb_typeof(p_blocks) <> 'array' or jsonb_array_length(p_blocks) not between 1 and 40 then raise exception 'invalid' using errcode = '22023'; end if;
  if p_kind = 'payment_notice' and not exists (select 1 from jsonb_array_elements(p_blocks) x where x ->> 'type' = 'notice'
                                                 and x ->> 'text' like 'אישור קבלת תשלום בלבד%') then
    raise exception 'notice required' using errcode = '22023', hint = 'notice';
  end if;
  select max(version) + 1 into v_version from public.crm_document_templates where kind = p_kind;
  update public.crm_document_templates set active = false where id = t.id;
  insert into public.crm_document_templates (kind, version, title, blocks, required_variables)
  values (p_kind, v_version, coalesce(nullif(btrim(p_title), ''), t.title), p_blocks, t.required_variables);
  perform public.crm_log('doc_template.publish', 'document_template', p_kind, null, jsonb_build_object('version', v_version));
  return public.crm_doc_templates_list();
end;
$$;
