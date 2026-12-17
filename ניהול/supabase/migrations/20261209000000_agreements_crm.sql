-- Agreements ↔ CRM, a saved provider signature, and reusable templates.
--  * sign_agreements.client_id / project_id link an agreement to a CRM client / project.
--  * sign_settings holds the owner's saved signature (applied automatically to every new agreement).
--  * sign_templates are starting points for new agreements.
-- Same model as before: closed tables, owner-only SECURITY DEFINER functions.

alter table public.sign_agreements
  add column client_id  uuid references public.crm_clients (id) on delete set null,
  add column project_id uuid references public.crm_projects (id) on delete set null;
create index sign_agreements_client on public.sign_agreements (client_id) where client_id is not null;

create table public.sign_settings (
  id                 boolean primary key default true check (id),
  provider_signature text check (provider_signature ~ '^iVBORw0KGgo[A-Za-z0-9+/]+=*$' and char_length(provider_signature) <= 400000),
  updated_at         timestamptz not null default now()
);
insert into public.sign_settings (id) values (true);

create table public.sign_templates (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 120),
  content    jsonb not null check (jsonb_typeof(content) = 'object' and pg_column_size(content) < 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.sign_settings enable row level security;
alter table public.sign_templates enable row level security;
revoke all on public.sign_settings, public.sign_templates from anon, authenticated, public;

insert into public.sign_templates (name, content) values ('הסכם עבודה למתן שירותים', $tpl${"docTitle":"הסכם עבודה למתן שירותים","subtitle":"ניהול אתר ופנייה יזומה לעסקים | Rentus","parties":{"heading":"פרטי ההתקשרות","rows":[{"label":"ספק השירות","value":"ינאי מזרחי | RIMOV Technologies"},{"label":"הלקוח","value":"גלעד שעשוע"},{"label":"האתר","value":"rentus.co.il"},{"label":"ניהול עד","value":"1 בינואר 2027"}]},"body":{"heading":"תשלום, הוספת עסקים והמשך עבודה","items":["סה״כ לשני השירותים: 398 ₪. כל תשלום שכבר שולם יקוזז מהשירות שעבורו שולם. הארכת הניהול או סבב פניות נוסף טעונים אישור מראש בכתב.","הוספת עסקים: ינאי יעביר לגלעד לאישור את נוסח הפנייה לפני השליחה. לעסקים שהסכימו, ינאי יעביר לגלעד את פרטי העסק ואת האישור בכתב. גלעד יעלה את העסקים לאתר. העלאה על ידי ינאי תתומחר מראש אם תתבקש. מספר הפניות הוא יעד, ומספר המצטרפים תלוי בתגובות העסקים.","גלעד יספק את הגישה והחומרים הדרושים לניהול האתר. פיתוח חדש, שינויים מהותיים ועלויות של שירותים חיצוניים יתומחרו בנפרד ויבוצעו לאחר אישור בכתב."]},"signatures":{"heading":"חתימות","intro":"ולראיה באו הצדדים על החתום:","clientLabel":"שם וחתימת הלקוח","providerLabel":"חתימת ספק השירות"},"services":{"heading":"שירותים ותמחור","columns":["שירות","מה כלול","מחיר"],"rows":[{"service":"פנייה יזומה","included":"איתור ופנייה במייל לכ־300 עד 350 עסקי השכרה רלוונטיים, ריכוז התשובות והעברת פרטי העסקים שהסכימו לפרסום.","price":"199 ₪ לסבב אחד"},{"service":"ניהול האתר","included":"תחזוקה שוטפת, טיפול בתקלות, עדכוני תוכן ושיפורי תצוגה ותפקוד לפי תיאום עד 1 בינואר 2027.","price":"199 ₪ לתקופה"}],"total":{"label":"סה״כ לשני השירותים","price":"398 ₪"}},"footer":{"left":"הסכם עבודה | Rentus","right":"RIMOV TECHNOLOGIES"},"signers":{"provider":{"name":"ינאי מזרחי","company":"RIMOV Technologies","roleLabel":"ספק השירות"},"client":{"roleLabel":"הלקוח"}}}$tpl$::jsonb);

create or replace function public.agreement_json(a public.sign_agreements)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'id', a.id, 'publicId', a.public_id, 'version', a.version, 'rootId', a.root_id, 'status', a.status,
    'content', a.content, 'contentHash', a.content_hash, 'createdAt', a.created_at, 'completedAt', a.completed_at,
    'supersededAt', a.superseded_at, 'pdfStatus', a.pdf_status, 'pdfSha256', a.pdf_sha256,
    'clientId', a.client_id, 'projectId', a.project_id,
    'clientName', (select c.name from public.crm_clients c where c.id = a.client_id),
    'projectTitle', (select p.title from public.crm_projects p where p.id = a.project_id))
$$;

create or replace function public.agreement_admin_list()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', a.id, 'publicId', a.public_id, 'version', a.version, 'rootId', a.root_id, 'status', a.status,
      'createdAt', a.created_at, 'completedAt', a.completed_at, 'pdfStatus', a.pdf_status,
      'clientSigned', exists (select 1 from public.sign_agreement_signatures s where s.agreement_id = a.id and s.role = 'client'),
      'providerSigned', exists (select 1 from public.sign_agreement_signatures s where s.agreement_id = a.id and s.role = 'provider'),
      'inviteEmail', (select i.invite_email from public.sign_agreement_invites i where i.agreement_id = a.id order by i.created_at desc limit 1),
      'title', a.content ->> 'docTitle',
      'clientId', a.client_id, 'projectId', a.project_id,
      'clientName', (select c.name from public.crm_clients c where c.id = a.client_id),
      'projectTitle', (select p.title from public.crm_projects p where p.id = a.project_id))
      order by a.created_at desc)
    from public.sign_agreements a), '[]'::jsonb);
end;
$$;

-- create now accepts the CRM links (replaces the 5-argument version).
drop function public.agreement_admin_create(jsonb, text, text, text, timestamptz);
create or replace function public.agreement_admin_create(
  p_content jsonb, p_hash text, p_invite_email text, p_token_hash text, p_expires_at timestamptz,
  p_client uuid default null, p_project uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_id uuid := gen_random_uuid(); v_public text; v_owner uuid;
begin
  v_owner := public.crm_require_owner();
  perform public.agreement_check_content(p_content, p_hash);
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' or p_expires_at is null or p_expires_at <= now()
     or p_invite_email is null or p_invite_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'invalid invite' using errcode = '22023';
  end if;
  if p_project is not null then
    select client_id into p_client from public.crm_projects where id = p_project;
    if p_client is null then raise exception 'project' using errcode = '22023'; end if;
  elsif p_client is not null and not exists (select 1 from public.crm_clients where id = p_client) then
    raise exception 'client' using errcode = '22023';
  end if;
  v_public := public.agreement_new_public_id();
  insert into public.sign_agreements (id, public_id, version, root_id, content, content_hash, created_by, client_id, project_id)
  values (v_id, v_public, 1, v_id, p_content, p_hash, auth.uid(), p_client, p_project);
  insert into public.sign_agreement_invites (agreement_id, invite_email, token_hash, expires_at)
  values (v_id, lower(btrim(p_invite_email)), p_token_hash, p_expires_at);
  perform public.agreement_log(v_id, 'created', 'owner', jsonb_build_object('version', 1));
  perform public.agreement_log(v_id, 'link_created', 'owner', jsonb_build_object('expiresAt', p_expires_at));
  return jsonb_build_object('id', v_id, 'publicId', v_public, 'version', 1);
end;
$$;

-- New versions keep the CRM links of the version they replace.
create or replace function public.agreement_inherit_links() returns trigger language plpgsql
as $$
begin
  if new.parent_id is not null and new.client_id is null and new.project_id is null then
    select client_id, project_id into new.client_id, new.project_id from public.sign_agreements where id = new.parent_id;
  end if;
  return new;
end;
$$;
create trigger sign_agreements_inherit before insert on public.sign_agreements
  for each row execute function public.agreement_inherit_links();

create or replace function public.agreement_admin_link(p_id uuid, p_client uuid, p_project uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  if p_project is not null then
    select client_id into p_client from public.crm_projects where id = p_project;
    if p_client is null then raise exception 'project' using errcode = '22023'; end if;
  elsif p_client is not null and not exists (select 1 from public.crm_clients where id = p_client) then
    raise exception 'client' using errcode = '22023';
  end if;
  update public.sign_agreements set client_id = p_client, project_id = p_project
   where root_id = (select root_id from public.sign_agreements where id = p_id);
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- ── Saved provider signature ──
create or replace function public.agreement_admin_get_signature()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare s public.sign_settings;
begin
  perform public.crm_require_owner();
  select * into s from public.sign_settings where id;
  return jsonb_build_object('signature', s.provider_signature, 'updatedAt', s.updated_at);
end;
$$;

create or replace function public.agreement_admin_set_signature(p_signature text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  if p_signature is not null and (p_signature !~ '^iVBORw0KGgo[A-Za-z0-9+/]+=*$' or char_length(p_signature) > 400000) then
    raise exception 'signature' using errcode = '22023', hint = 'signature';
  end if;
  update public.sign_settings set provider_signature = p_signature, updated_at = now() where id;
  return jsonb_build_object('ok', true);
end;
$$;

-- Signs as the provider with the saved signature (still bound to the exact content hash).
create or replace function public.agreement_admin_sign_saved(p_id uuid, p_hash text, p_ip text, p_ua text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare sig text;
begin
  perform public.crm_require_owner();
  select provider_signature into sig from public.sign_settings where id;
  if sig is null then return jsonb_build_object('ok', false, 'reason', 'no_saved_signature'); end if;
  return public.agreement_admin_sign(p_id, p_hash, sig, p_ip, p_ua);
end;
$$;

-- ── Templates ──
create or replace function public.agreement_admin_templates()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'content', t.content, 'updatedAt', t.updated_at)
                                    order by t.created_at) from public.sign_templates t), '[]'::jsonb);
end;
$$;

create or replace function public.agreement_admin_template_save(p_name text, p_content jsonb, p_id uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v uuid;
begin
  perform public.crm_require_owner();
  if p_name is null or char_length(btrim(p_name)) not between 1 and 120 then raise exception 'name' using errcode = '22023'; end if;
  if p_id is null then
    insert into public.sign_templates (name, content) values (btrim(p_name), p_content) returning id into v;
  else
    update public.sign_templates set name = btrim(p_name), content = p_content, updated_at = now() where id = p_id returning id into v;
    if v is null then raise exception 'not found' using errcode = 'P0002'; end if;
  end if;
  return jsonb_build_object('id', v);
end;
$$;

create or replace function public.agreement_admin_template_delete(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  delete from public.sign_templates where id = p_id;
  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function
  public.agreement_inherit_links(),
  public.agreement_admin_create(jsonb, text, text, text, timestamptz, uuid, uuid), public.agreement_admin_link(uuid, uuid, uuid),
  public.agreement_admin_get_signature(), public.agreement_admin_set_signature(text),
  public.agreement_admin_sign_saved(uuid, text, text, text),
  public.agreement_admin_templates(), public.agreement_admin_template_save(text, jsonb, uuid), public.agreement_admin_template_delete(uuid)
  from public, anon, authenticated;
grant execute on function
  public.agreement_admin_create(jsonb, text, text, text, timestamptz, uuid, uuid), public.agreement_admin_link(uuid, uuid, uuid),
  public.agreement_admin_get_signature(), public.agreement_admin_set_signature(text),
  public.agreement_admin_sign_saved(uuid, text, text, text),
  public.agreement_admin_templates(), public.agreement_admin_template_save(text, jsonb, uuid), public.agreement_admin_template_delete(uuid)
  to authenticated;
