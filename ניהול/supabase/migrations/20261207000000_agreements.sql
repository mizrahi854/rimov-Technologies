-- RIMOV agreements · digital signing of a work agreement by two parties.
--
-- Same access model as crm_* / site_*: every table is closed to anon and authenticated (RLS on, no
-- policies, no grants). All reads and writes go through SECURITY DEFINER functions:
--   owner  : agreement_admin_*  (crm_require_owner() first — the studio owner only)
--   client : agreement_public_* (authorised by the SHA-256 of a personal token; the raw token never
--            reaches the database)
-- Signature images and PDFs are stored in these closed tables (bytea / base64 text), never in a
-- public bucket, and are served only through route handlers that check access first.
-- What gets signed is agreements.content (a stored copy) and its canonical-JSON SHA-256.

-- ───────────────────────── Tables ─────────────────────────

create table public.sign_agreements (
  id               uuid primary key default gen_random_uuid(),
  public_id        text not null check (public_id ~ '^RM-[0-9A-F]{6}$'),
  version          integer not null default 1 check (version >= 1),
  root_id          uuid not null,
  parent_id        uuid references public.sign_agreements (id),
  status           text not null default 'pending' check (status in ('pending', 'completed', 'superseded')),
  content          jsonb not null check (jsonb_typeof(content) = 'object' and pg_column_size(content) < 100000),
  content_hash     text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  created_by       uuid,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  completed_at     timestamptz,
  superseded_at    timestamptz,
  pdf_status       text not null default 'none' check (pdf_status in ('none', 'generating', 'ready', 'failed')),
  pdf_claim        uuid,
  pdf_claim_at     timestamptz,
  pdf_bytes        bytea,
  pdf_sha256       text,
  pdf_generated_at timestamptz,
  unique (public_id, version)
);
create index sign_agreements_root on public.sign_agreements (root_id, version);

create table public.sign_agreement_invites (
  id           uuid primary key default gen_random_uuid(),
  agreement_id uuid not null references public.sign_agreements (id) on delete cascade,
  role         text not null default 'client' check (role = 'client'),
  invite_email text not null check (char_length(invite_email) between 3 and 200),
  token_hash   text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null,
  opened_at    timestamptz,
  used_at      timestamptz,
  revoked_at   timestamptz
);
create index sign_agreement_invites_agreement on public.sign_agreement_invites (agreement_id);

create table public.sign_agreement_signatures (
  id            uuid primary key default gen_random_uuid(),
  agreement_id  uuid not null references public.sign_agreements (id) on delete cascade,
  role          text not null check (role in ('client', 'provider')),
  full_name     text not null check (char_length(btrim(full_name)) between 1 and 120),
  company       text check (company is null or char_length(company) <= 120),
  contact_email text check (contact_email is null or char_length(contact_email) <= 200),
  signature_png text not null check (char_length(signature_png) between 100 and 400000),
  content_hash  text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  ip            text check (ip is null or char_length(ip) <= 64),
  user_agent    text check (user_agent is null or char_length(user_agent) <= 300),
  signed_at     timestamptz not null default now(),
  unique (agreement_id, role)
);

create table public.sign_agreement_events (
  id           bigint generated always as identity primary key,
  agreement_id uuid not null references public.sign_agreements (id) on delete cascade,
  at           timestamptz not null default now(),
  kind         text not null check (kind in ('created', 'updated', 'link_created', 'link_opened', 'signed', 'completed',
                                             'pdf_generated', 'pdf_failed', 'downloaded', 'superseded')),
  actor        text not null check (actor in ('owner', 'client', 'system')),
  details      jsonb not null default '{}'::jsonb
);
create index sign_agreement_events_agreement on public.sign_agreement_events (agreement_id, at);

alter table public.sign_agreements enable row level security;
alter table public.sign_agreement_invites enable row level security;
alter table public.sign_agreement_signatures enable row level security;
alter table public.sign_agreement_events enable row level security;
revoke all on public.sign_agreements, public.sign_agreement_invites, public.sign_agreement_signatures, public.sign_agreement_events
  from anon, authenticated, public;

-- ───────────────────────── Internal helpers (no grants) ─────────────────────────

create or replace function public.agreement_log(p_agreement uuid, p_kind text, p_actor text, p_details jsonb default '{}'::jsonb)
returns void language sql volatile security definer set search_path = public
as $$ insert into public.sign_agreement_events (agreement_id, kind, actor, details) values (p_agreement, p_kind, p_actor, coalesce(p_details, '{}'::jsonb)) $$;

create or replace function public.agreement_new_public_id()
returns text language plpgsql volatile security definer set search_path = public
as $$
declare v text;
begin
  loop
    v := 'RM-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from public.sign_agreements where public_id = v);
  end loop;
  return v;
end;
$$;

create or replace function public.agreement_check_content(p_content jsonb, p_hash text)
returns void language plpgsql immutable set search_path = public
as $$
begin
  if p_content is null or jsonb_typeof(p_content) <> 'object'
     or p_content -> 'docTitle' is null or p_content -> 'parties' is null or p_content -> 'body' is null
     or p_content -> 'services' is null or p_content -> 'signers' is null then
    raise exception 'invalid content' using errcode = '22023';
  end if;
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid hash' using errcode = '22023';
  end if;
end;
$$;

create or replace function public.agreement_json(a public.sign_agreements)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'id', a.id, 'publicId', a.public_id, 'version', a.version, 'rootId', a.root_id, 'status', a.status,
    'content', a.content, 'contentHash', a.content_hash, 'createdAt', a.created_at, 'completedAt', a.completed_at,
    'supersededAt', a.superseded_at, 'pdfStatus', a.pdf_status, 'pdfSha256', a.pdf_sha256)
$$;

-- Signatures keyed by role. The signer's own contact details are for the owner only.
create or replace function public.agreement_signatures_json(p_agreement uuid, p_admin boolean)
returns jsonb language sql stable security definer set search_path = public
as $$
  select coalesce(jsonb_object_agg(s.role,
    jsonb_build_object('fullName', s.full_name, 'company', s.company, 'signedAt', s.signed_at, 'image', s.signature_png)
    || case when p_admin then jsonb_build_object('contactEmail', s.contact_email, 'ip', s.ip, 'userAgent', s.user_agent,
                                                 'contentHash', s.content_hash)
            else '{}'::jsonb end), '{}'::jsonb)
  from public.sign_agreement_signatures s where s.agreement_id = p_agreement
$$;

-- One atomic signing step for both parties. Locks the agreement row, so concurrent or repeated
-- submissions are serialised; a second submission for the same role returns the first result.
create or replace function public.agreement_sign_core(
  p_agreement uuid, p_role text, p_full_name text, p_company text, p_email text, p_signature text,
  p_hash text, p_ip text, p_ua text, p_actor text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare a public.sign_agreements; s public.sign_agreement_signatures; both_signed boolean;
begin
  select * into a from public.sign_agreements where id = p_agreement for update;
  if a.id is null then raise exception 'not found' using errcode = 'P0002'; end if;

  select * into s from public.sign_agreement_signatures where agreement_id = a.id and role = p_role;
  if s.id is not null then
    return jsonb_build_object('ok', true, 'replay', true, 'completed', a.status = 'completed', 'signedAt', s.signed_at);
  end if;
  if a.status = 'superseded' then
    raise exception 'superseded' using errcode = 'CF409', hint = 'superseded';
  end if;
  if a.status <> 'pending' then
    raise exception 'closed' using errcode = 'CF409', hint = 'closed';
  end if;
  if p_hash is distinct from a.content_hash then
    raise exception 'content changed' using errcode = 'CF409', hint = 'content_changed';
  end if;

  if p_full_name is null or char_length(btrim(p_full_name)) not between 2 and 120 then
    raise exception 'name' using errcode = '22023', hint = 'name';
  end if;
  if p_role = 'client' then
    if p_company is null or char_length(btrim(p_company)) not between 1 and 120 then
      raise exception 'company' using errcode = '22023', hint = 'company';
    end if;
    if p_email is null or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or char_length(p_email) > 200 then
      raise exception 'email' using errcode = '22023', hint = 'email';
    end if;
  end if;
  -- A PNG (base64 starts with the 8-byte signature) of a sane size; never an arbitrary blob.
  if p_signature is null or p_signature !~ '^iVBORw0KGgo[A-Za-z0-9+/]+=*$' or char_length(p_signature) > 400000 then
    raise exception 'signature' using errcode = '22023', hint = 'signature';
  end if;

  insert into public.sign_agreement_signatures (agreement_id, role, full_name, company, contact_email, signature_png, content_hash, ip, user_agent)
  values (a.id, p_role, btrim(p_full_name), nullif(btrim(coalesce(p_company, '')), ''), nullif(lower(btrim(coalesce(p_email, ''))), ''),
          p_signature, p_hash, left(p_ip, 64), left(p_ua, 300))
  returning * into s;
  perform public.agreement_log(a.id, 'signed', p_actor, jsonb_build_object('role', p_role));

  select count(distinct role) = 2 into both_signed from public.sign_agreement_signatures where agreement_id = a.id;
  if both_signed then
    update public.sign_agreements set status = 'completed', completed_at = now(), updated_at = now() where id = a.id;
    perform public.agreement_log(a.id, 'completed', 'system', '{}'::jsonb);
  else
    update public.sign_agreements set updated_at = now() where id = a.id;
  end if;
  return jsonb_build_object('ok', true, 'replay', false, 'completed', both_signed, 'signedAt', s.signed_at);
end;
$$;

-- PDF generation claim: none|failed|stale → generating. Returns the claim only to the one caller who got it.
create or replace function public.agreement_pdf_claim_core(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare a public.sign_agreements; c uuid;
begin
  select * into a from public.sign_agreements where id = p_id for update;
  if a.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if a.status <> 'completed' then return jsonb_build_object('state', 'not_completed'); end if;
  if a.pdf_status = 'ready' and a.pdf_bytes is not null then return jsonb_build_object('state', 'ready'); end if;
  if a.pdf_status = 'generating' and a.pdf_claim_at is not null and a.pdf_claim_at > now() - interval '3 minutes' then
    return jsonb_build_object('state', 'busy');
  end if;
  c := gen_random_uuid();
  update public.sign_agreements set pdf_status = 'generating', pdf_claim = c, pdf_claim_at = now() where id = a.id;
  return jsonb_build_object('state', 'claimed', 'claim', c, 'id', a.id);
end;
$$;

-- Token → live invite. Raises nothing; the caller decides what to say.
create or replace function public.agreement_invite_state(p_token_hash text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare i public.sign_agreement_invites; a public.sign_agreements;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then return jsonb_build_object('state', 'invalid'); end if;
  select * into i from public.sign_agreement_invites where token_hash = p_token_hash;
  if i.id is null then return jsonb_build_object('state', 'invalid'); end if;
  select * into a from public.sign_agreements where id = i.agreement_id;
  if a.status = 'superseded' then return jsonb_build_object('state', 'superseded'); end if;
  if i.revoked_at is not null then return jsonb_build_object('state', 'revoked'); end if;
  if i.expires_at < now() then return jsonb_build_object('state', 'expired'); end if;
  return jsonb_build_object('state', 'ok', 'agreementId', a.id, 'inviteId', i.id, 'expiresAt', i.expires_at, 'used', i.used_at is not null);
end;
$$;

-- ───────────────────────── Owner (Yanai) ─────────────────────────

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
      'title', a.content ->> 'docTitle')
      order by a.created_at desc)
    from public.sign_agreements a), '[]'::jsonb);
end;
$$;

create or replace function public.agreement_admin_get(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare a public.sign_agreements;
begin
  perform public.crm_require_owner();
  select * into a from public.sign_agreements where id = p_id;
  if a.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'agreement', public.agreement_json(a),
    'signatures', public.agreement_signatures_json(a.id, true),
    'invite', (select jsonb_build_object('inviteEmail', i.invite_email, 'expiresAt', i.expires_at, 'usedAt', i.used_at,
                                         'openedAt', i.opened_at, 'revokedAt', i.revoked_at, 'createdAt', i.created_at)
               from public.sign_agreement_invites i where i.agreement_id = a.id order by i.created_at desc limit 1),
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'at', e.at, 'kind', e.kind, 'actor', e.actor, 'details', e.details)
                                         order by e.at, e.id)
                        from public.sign_agreement_events e where e.agreement_id = a.id), '[]'::jsonb),
    'versions', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'version', v.version, 'status', v.status, 'createdAt', v.created_at)
                                           order by v.version)
                          from public.sign_agreements v where v.root_id = a.root_id), '[]'::jsonb));
end;
$$;

create or replace function public.agreement_admin_create(p_content jsonb, p_hash text, p_invite_email text, p_token_hash text, p_expires_at timestamptz)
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
  v_public := public.agreement_new_public_id();
  insert into public.sign_agreements (id, public_id, version, root_id, content, content_hash, created_by)
  values (v_id, v_public, 1, v_id, p_content, p_hash, auth.uid());
  insert into public.sign_agreement_invites (agreement_id, invite_email, token_hash, expires_at)
  values (v_id, lower(btrim(p_invite_email)), p_token_hash, p_expires_at);
  perform public.agreement_log(v_id, 'created', 'owner', jsonb_build_object('version', 1));
  perform public.agreement_log(v_id, 'link_created', 'owner', jsonb_build_object('expiresAt', p_expires_at));
  return jsonb_build_object('id', v_id, 'publicId', v_public, 'version', 1);
end;
$$;

-- Edit. No signatures yet → the version is edited in place (re-hashed). Any signature → version N+1,
-- a new link, the old version becomes read-only history, and everyone signs again.
create or replace function public.agreement_admin_update(p_id uuid, p_content jsonb, p_hash text, p_invite_email text, p_token_hash text, p_expires_at timestamptz)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare a public.sign_agreements; n uuid := gen_random_uuid(); has_sig boolean;
begin
  perform public.crm_require_owner();
  perform public.agreement_check_content(p_content, p_hash);
  if p_invite_email is null or p_invite_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or p_expires_at is null or p_expires_at <= now() then
    raise exception 'invalid invite' using errcode = '22023';
  end if;
  select * into a from public.sign_agreements where id = p_id for update;
  if a.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if a.status = 'superseded' then raise exception 'superseded' using errcode = 'CF409', hint = 'superseded'; end if;
  select exists (select 1 from public.sign_agreement_signatures where agreement_id = a.id) into has_sig;

  if not has_sig then
    update public.sign_agreements set content = p_content, content_hash = p_hash, updated_at = now() where id = a.id;
    update public.sign_agreement_invites set invite_email = lower(btrim(p_invite_email)), expires_at = p_expires_at
     where agreement_id = a.id and revoked_at is null;
    perform public.agreement_log(a.id, 'updated', 'owner', jsonb_build_object('inPlace', true));
    return jsonb_build_object('id', a.id, 'versionCreated', false, 'version', a.version, 'publicId', a.public_id);
  end if;

  if p_hash = a.content_hash then
    raise exception 'no change' using errcode = '22023', hint = 'no_change';
  end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid invite' using errcode = '22023';
  end if;
  insert into public.sign_agreements (id, public_id, version, root_id, parent_id, content, content_hash, created_by)
  values (n, a.public_id, a.version + 1, a.root_id, a.id, p_content, p_hash, auth.uid());
  insert into public.sign_agreement_invites (agreement_id, invite_email, token_hash, expires_at)
  values (n, lower(btrim(p_invite_email)), p_token_hash, p_expires_at);
  update public.sign_agreements set status = 'superseded', superseded_at = now(), updated_at = now() where id = a.id;
  update public.sign_agreement_invites set revoked_at = now() where agreement_id = a.id and revoked_at is null;
  perform public.agreement_log(a.id, 'superseded', 'owner', jsonb_build_object('by', n, 'version', a.version + 1));
  perform public.agreement_log(n, 'created', 'owner', jsonb_build_object('version', a.version + 1, 'from', a.id));
  perform public.agreement_log(n, 'link_created', 'owner', jsonb_build_object('expiresAt', p_expires_at));
  return jsonb_build_object('id', n, 'versionCreated', true, 'version', a.version + 1, 'publicId', a.public_id);
end;
$$;

-- "צור קישור חדש": revokes the old link, so the old URL stops working.
create or replace function public.agreement_admin_new_link(p_id uuid, p_token_hash text, p_expires_at timestamptz)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare a public.sign_agreements; v_email text;
begin
  perform public.crm_require_owner();
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' or p_expires_at is null or p_expires_at <= now() then
    raise exception 'invalid invite' using errcode = '22023';
  end if;
  select * into a from public.sign_agreements where id = p_id for update;
  if a.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if a.status = 'superseded' then raise exception 'superseded' using errcode = 'CF409', hint = 'superseded'; end if;
  select invite_email into v_email from public.sign_agreement_invites where agreement_id = a.id order by created_at desc limit 1;
  update public.sign_agreement_invites set revoked_at = now() where agreement_id = a.id and revoked_at is null;
  insert into public.sign_agreement_invites (agreement_id, invite_email, token_hash, expires_at)
  values (a.id, coalesce(v_email, 'unknown@invalid'), p_token_hash, p_expires_at);
  perform public.agreement_log(a.id, 'link_created', 'owner', jsonb_build_object('expiresAt', p_expires_at, 'regenerated', true));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.agreement_admin_sign(p_id uuid, p_hash text, p_signature text, p_ip text, p_ua text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare a public.sign_agreements;
begin
  perform public.crm_require_owner();
  select * into a from public.sign_agreements where id = p_id;
  if a.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  -- Name and role come from the stored content, never from the request.
  return public.agreement_sign_core(a.id, 'provider',
    coalesce(a.content #>> '{signers,provider,name}', 'ינאי מזרחי'), a.content #>> '{signers,provider,company}', null,
    p_signature, p_hash, p_ip, p_ua, 'owner');
end;
$$;

create or replace function public.agreement_admin_pdf_claim(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform public.crm_require_owner();
  return public.agreement_pdf_claim_core(p_id);
end;
$$;

create or replace function public.agreement_admin_pdf_fetch(p_id uuid, p_log boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare a public.sign_agreements;
begin
  perform public.crm_require_owner();
  select * into a from public.sign_agreements where id = p_id;
  if a.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if a.status = 'pending' or a.pdf_status <> 'ready' or a.pdf_bytes is null then
    return jsonb_build_object('ready', false, 'pdfStatus', a.pdf_status, 'status', a.status);
  end if;
  if p_log then perform public.agreement_log(a.id, 'downloaded', 'owner', '{}'::jsonb); end if;
  return jsonb_build_object('ready', true, 'pdf', translate(encode(a.pdf_bytes, 'base64'), E'\n', ''), 'sha256', a.pdf_sha256,
                            'publicId', a.public_id, 'version', a.version);
end;
$$;

-- ───────────────────────── Client (Gilad) — token only ─────────────────────────

create or replace function public.agreement_public_get(p_token_hash text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare st jsonb; a public.sign_agreements; i public.sign_agreement_invites;
begin
  st := public.agreement_invite_state(p_token_hash);
  if st ->> 'state' <> 'ok' then return st; end if;
  select * into a from public.sign_agreements where id = (st ->> 'agreementId')::uuid;
  select * into i from public.sign_agreement_invites where id = (st ->> 'inviteId')::uuid;
  if i.opened_at is null then
    update public.sign_agreement_invites set opened_at = now() where id = i.id;
    perform public.agreement_log(a.id, 'link_opened', 'client', '{}'::jsonb);
  end if;
  return jsonb_build_object('state', 'ok', 'agreement', public.agreement_json(a),
    'signatures', public.agreement_signatures_json(a.id, false), 'expiresAt', i.expires_at);
end;
$$;

create or replace function public.agreement_public_sign(
  p_token_hash text, p_full_name text, p_company text, p_email text, p_signature text, p_hash text, p_ip text, p_ua text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare st jsonb; r jsonb;
begin
  st := public.agreement_invite_state(p_token_hash);
  if st ->> 'state' = 'superseded' then raise exception 'superseded' using errcode = 'CF409', hint = 'superseded'; end if;
  if st ->> 'state' <> 'ok' then raise exception 'invalid link' using errcode = 'P0002', hint = st ->> 'state'; end if;
  r := public.agreement_sign_core((st ->> 'agreementId')::uuid, 'client', p_full_name, p_company, p_email, p_signature, p_hash, p_ip, p_ua, 'client');
  update public.sign_agreement_invites set used_at = coalesce(used_at, now()) where id = (st ->> 'inviteId')::uuid;
  return r;
end;
$$;

create or replace function public.agreement_pdf_claim_token(p_token_hash text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare st jsonb;
begin
  st := public.agreement_invite_state(p_token_hash);
  if st ->> 'state' <> 'ok' then return st; end if;
  return public.agreement_pdf_claim_core((st ->> 'agreementId')::uuid);
end;
$$;

create or replace function public.agreement_pdf_fetch_token(p_token_hash text, p_log boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare st jsonb; a public.sign_agreements;
begin
  st := public.agreement_invite_state(p_token_hash);
  if st ->> 'state' <> 'ok' then return jsonb_build_object('ready', false, 'state', st ->> 'state'); end if;
  select * into a from public.sign_agreements where id = (st ->> 'agreementId')::uuid;
  if a.status <> 'completed' or a.pdf_status <> 'ready' or a.pdf_bytes is null then
    return jsonb_build_object('ready', false, 'state', 'ok', 'pdfStatus', a.pdf_status, 'status', a.status);
  end if;
  if p_log then perform public.agreement_log(a.id, 'downloaded', 'client', '{}'::jsonb); end if;
  return jsonb_build_object('ready', true, 'pdf', translate(encode(a.pdf_bytes, 'base64'), E'\n', ''), 'sha256', a.pdf_sha256,
                            'publicId', a.public_id, 'version', a.version);
end;
$$;

-- Stored by whoever holds the claim (a random uuid only the generating server knows). The checksum is
-- computed here, from the bytes actually stored.
create or replace function public.agreement_pdf_store(p_id uuid, p_claim uuid, p_pdf text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare a public.sign_agreements; b bytea;
begin
  select * into a from public.sign_agreements where id = p_id for update;
  if a.id is null or a.status <> 'completed' or a.pdf_status <> 'generating' or a.pdf_claim is distinct from p_claim or p_claim is null then
    raise exception 'claim lost' using errcode = 'CF409', hint = 'claim_lost';
  end if;
  b := decode(p_pdf, 'base64');
  if b is null or length(b) < 1000 or length(b) > 12000000 or substring(b from 1 for 5) <> '\x255044462d'::bytea then
    raise exception 'not a pdf' using errcode = '22023';
  end if;
  update public.sign_agreements set pdf_bytes = b, pdf_sha256 = encode(sha256(b), 'hex'), pdf_status = 'ready', pdf_claim = null,
         pdf_generated_at = now(), updated_at = now() where id = a.id;
  perform public.agreement_log(a.id, 'pdf_generated', 'system', jsonb_build_object('bytes', length(b)));
  return jsonb_build_object('ok', true, 'sha256', encode(sha256(b), 'hex'));
end;
$$;

create or replace function public.agreement_pdf_fail(p_id uuid, p_claim uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  update public.sign_agreements set pdf_status = 'failed', pdf_claim = null
   where id = p_id and pdf_status = 'generating' and pdf_claim = p_claim and p_claim is not null;
  if found then perform public.agreement_log(p_id, 'pdf_failed', 'system', '{}'::jsonb); end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- ───────────────────────── Grants ─────────────────────────

revoke execute on function
  public.agreement_log(uuid, text, text, jsonb), public.agreement_new_public_id(), public.agreement_check_content(jsonb, text),
  public.agreement_json(public.sign_agreements), public.agreement_signatures_json(uuid, boolean),
  public.agreement_sign_core(uuid, text, text, text, text, text, text, text, text, text),
  public.agreement_pdf_claim_core(uuid), public.agreement_invite_state(text),
  public.agreement_admin_list(), public.agreement_admin_get(uuid), public.agreement_admin_create(jsonb, text, text, text, timestamptz),
  public.agreement_admin_update(uuid, jsonb, text, text, text, timestamptz), public.agreement_admin_new_link(uuid, text, timestamptz),
  public.agreement_admin_sign(uuid, text, text, text, text), public.agreement_admin_pdf_claim(uuid),
  public.agreement_admin_pdf_fetch(uuid, boolean),
  public.agreement_public_get(text), public.agreement_public_sign(text, text, text, text, text, text, text, text),
  public.agreement_pdf_claim_token(text), public.agreement_pdf_fetch_token(text, boolean),
  public.agreement_pdf_store(uuid, uuid, text), public.agreement_pdf_fail(uuid, uuid)
  from public, anon, authenticated;

grant execute on function
  public.agreement_admin_list(), public.agreement_admin_get(uuid), public.agreement_admin_create(jsonb, text, text, text, timestamptz),
  public.agreement_admin_update(uuid, jsonb, text, text, text, timestamptz), public.agreement_admin_new_link(uuid, text, timestamptz),
  public.agreement_admin_sign(uuid, text, text, text, text), public.agreement_admin_pdf_claim(uuid),
  public.agreement_admin_pdf_fetch(uuid, boolean)
  to authenticated;

grant execute on function
  public.agreement_public_get(text), public.agreement_public_sign(text, text, text, text, text, text, text, text),
  public.agreement_pdf_claim_token(text), public.agreement_pdf_fetch_token(text, boolean),
  public.agreement_pdf_store(uuid, uuid, text), public.agreement_pdf_fail(uuid, uuid)
  to anon, authenticated;
