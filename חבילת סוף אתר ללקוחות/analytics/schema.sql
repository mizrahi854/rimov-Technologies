-- אנליטיקה פנימית. Postgres / Supabase. הרץ פעם אחת.
create table if not exists site_events (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  visitor_id  text,            -- אקראי, נוצר בדפדפן, רק אחרי הסכמה; null בהחלטות הסכמה אנונימיות
  session_id  text,
  type        text not null check (type in ('visit','page_view','click','consent_accept','consent_reject','consent_custom','consent_withdraw')),
  path        text,
  referrer    text,            -- דומיין בלבד
  target      text,            -- לחיצה: label/href, עד 120 תווים
  device      text,            -- mobile | tablet | desktop
  consent_v   int,
  meta        jsonb not null default '{}'::jsonb
);
create index if not exists site_events_created_idx on site_events (created_at desc);
create index if not exists site_events_type_idx    on site_events (type, created_at desc);
create index if not exists site_events_path_idx    on site_events (path, created_at desc);

-- RLS: הכתיבה רק מהשרת (service role). אין גישה ציבורית.
alter table site_events enable row level security;
-- הקריאה רק למנהלים מחוברים (התאם לטבלת המנהלים של הפרויקט):
-- create policy "admins read" on site_events for select using (auth.role() = 'authenticated');

-- תצוגות לדשבורד
create or replace view v_daily as
  select date_trunc('day', created_at) d,
         count(*) filter (where type='page_view') page_views,
         count(distinct visitor_id) filter (where type='page_view') visitors,
         count(*) filter (where type='click') clicks
  from site_events group by 1 order by 1 desc;
create or replace view v_top_pages as
  select path, count(*) views, count(distinct visitor_id) visitors from site_events where type='page_view' group by 1 order by 2 desc;
create or replace view v_consent as
  select type, count(*) n from site_events where type like 'consent_%' group by 1;
-- מחיקה אוטומטית אחרי 13 חודשים (התאם לפי מדיניות הפרטיות):
-- delete from site_events where created_at < now() - interval '13 months';
