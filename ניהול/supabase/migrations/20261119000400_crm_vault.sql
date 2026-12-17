-- RIMOV CRM · vault (owner-only access credentials).
--
-- Encryption happens in the app server (Node crypto): Argon2id(password, salt) → KEK; KEK wraps a random
-- 256-bit DEK with AES-256-GCM; every item is AES-256-GCM with its own nonce and AAD (item, owner, schema).
-- This database only ever stores ciphertext, wrapped keys and hashes. A vault session keeps the DEK sealed
-- with a separate server key (env secret) and an opaque cookie token whose sha256 is stored here.
-- Nothing in this file is reachable by portal accounts; no vault data appears in search or the portal.

create table public.crm_vault_keysets (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  owner_member_id   uuid not null references public.crm_internal_members (id) on delete restrict,
  key_version       integer not null,
  wrapped_dek       bytea not null,
  wrapping_nonce    bytea not null,
  kdf_salt          bytea not null,
  kdf_params        jsonb not null,
  recovery_envelope bytea,
  recovery_nonce    bytea,
  selftest_at       timestamptz not null,
  retired_at        timestamptz,
  unique (owner_member_id, key_version)
);
create unique index crm_vault_one_active on public.crm_vault_keysets (owner_member_id) where retired_at is null;

create table public.crm_vault_items (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  owner_member_id  uuid not null references public.crm_internal_members (id) on delete restrict,
  keyset_id        uuid not null references public.crm_vault_keysets (id) on delete restrict,
  client_id        uuid references public.crm_clients (id) on delete set null,
  site_id          uuid references public.crm_sites (id) on delete set null,
  ciphertext       bytea not null,
  nonce            bytea not null,
  schema_version   integer not null default 1,
  archived_at      timestamptz,
  unique (keyset_id, nonce)
);
create index crm_vault_items_owner on public.crm_vault_items (owner_member_id, archived_at);

create table public.crm_vault_sessions (
  id                 uuid primary key default gen_random_uuid(),
  owner_member_id    uuid not null references public.crm_internal_members (id) on delete cascade,
  auth_user_id       uuid not null,
  token_sha256       bytea not null unique,
  sealed_dek         bytea not null,
  seal_nonce         bytea not null,
  server_key_version integer not null,
  issued_at          timestamptz not null default now(),
  idle_expires_at    timestamptz not null,
  hard_expires_at    timestamptz not null,
  revoked_at         timestamptz
);
create index crm_vault_sessions_owner on public.crm_vault_sessions (owner_member_id, hard_expires_at);

create table public.crm_vault_events (
  id               bigint generated always as identity primary key,
  owner_member_id  uuid not null references public.crm_internal_members (id) on delete cascade,
  vault_item_id    uuid references public.crm_vault_items (id) on delete set null,
  session_id       uuid references public.crm_vault_sessions (id) on delete set null,
  action           text not null check (action in ('setup', 'unlock', 'lock', 'reveal', 'copy', 'create', 'update', 'archive',
                                                   'recover', 'reset', 'rekey')),
  outcome          text not null check (outcome in ('ok', 'fail', 'rate_limited')),
  happened_at      timestamptz not null default now(),
  request_id       uuid not null,
  unique (request_id, action)
);
create index crm_vault_events_owner on public.crm_vault_events (owner_member_id, happened_at desc);

alter table public.crm_vault_keysets enable row level security;
alter table public.crm_vault_items enable row level security;
alter table public.crm_vault_sessions enable row level security;
alter table public.crm_vault_events enable row level security;
revoke all on public.crm_vault_keysets, public.crm_vault_items, public.crm_vault_sessions, public.crm_vault_events
  from anon, authenticated, public;

create or replace function public.crm_vault_hex(b bytea) returns text language sql immutable as $$ select encode(b, 'hex') $$;
create or replace function public.crm_vault_bin(t text) returns bytea language plpgsql immutable as $$
begin
  if t is null or t !~ '^([0-9a-f]{2})+$' then raise exception 'invalid' using errcode = '22023'; end if;
  return decode(t, 'hex');
end; $$;

create or replace function public.crm_vault_log(p_member uuid, p_action text, p_outcome text, p_request uuid, p_item uuid default null,
                                                p_session uuid default null)
returns void language sql volatile security definer set search_path = public
as $$
  insert into public.crm_vault_events (owner_member_id, vault_item_id, session_id, action, outcome, request_id)
  values (p_member, p_item, p_session, p_action, p_outcome, p_request)
  on conflict (request_id, action) do nothing
$$;

-- Keyset material for the app server only (the browser never receives it).
create or replace function public.crm_vault_state()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare v_member uuid := public.crm_require_owner(); k public.crm_vault_keysets; v_fails integer;
begin
  select * into k from public.crm_vault_keysets where owner_member_id = v_member and retired_at is null;
  select count(*) into v_fails from public.crm_vault_events
   where owner_member_id = v_member and action in ('unlock', 'recover') and outcome = 'fail' and happened_at > now() - interval '15 minutes';
  return jsonb_build_object('enabled', k.id is not null, 'recentFailures', v_fails,
    'keyset', case when k.id is null then null else jsonb_build_object('id', k.id, 'version', k.key_version,
      'wrappedDek', encode(k.wrapped_dek, 'hex'), 'nonce', encode(k.wrapping_nonce, 'hex'), 'salt', encode(k.kdf_salt, 'hex'),
      'params', k.kdf_params, 'hasRecovery', k.recovery_envelope is not null,
      'recoveryEnvelope', encode(k.recovery_envelope, 'hex'), 'recoveryNonce', encode(k.recovery_nonce, 'hex'),
      'createdAt', k.created_at) end);
end;
$$;

-- First-time setup. Requires that the app's crypto self-test passed (p_selftest) and that no vault is active.
create or replace function public.crm_vault_setup(p_wrapped text, p_nonce text, p_salt text, p_params jsonb,
                                                  p_recovery text, p_recovery_nonce text, p_selftest boolean, p_request uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_member uuid := public.crm_require_owner(); v_version integer;
begin
  if not coalesce(p_selftest, false) then raise exception 'self-test failed' using errcode = '22023', hint = 'selftest'; end if;
  if exists (select 1 from public.crm_vault_keysets where owner_member_id = v_member and retired_at is null) then
    raise exception 'exists' using errcode = '23505';
  end if;
  select coalesce(max(key_version), 0) + 1 into v_version from public.crm_vault_keysets where owner_member_id = v_member;
  insert into public.crm_vault_keysets (owner_member_id, key_version, wrapped_dek, wrapping_nonce, kdf_salt, kdf_params,
                                        recovery_envelope, recovery_nonce, selftest_at)
  values (v_member, v_version, public.crm_vault_bin(p_wrapped), public.crm_vault_bin(p_nonce), public.crm_vault_bin(p_salt), p_params,
          case when p_recovery is not null then public.crm_vault_bin(p_recovery) end,
          case when p_recovery_nonce is not null then public.crm_vault_bin(p_recovery_nonce) end, now());
  perform public.crm_vault_log(v_member, 'setup', 'ok', p_request);
  perform public.crm_log('vault.setup', 'vault', v_member::text);
  return jsonb_build_object('enabled', true);
end;
$$;

-- New password (and new recovery key) for the same DEK: after unlock with the old password or the recovery key.
create or replace function public.crm_vault_rewrap(p_keyset uuid, p_wrapped text, p_nonce text, p_salt text, p_params jsonb,
                                                   p_recovery text, p_recovery_nonce text, p_action text, p_request uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_member uuid := public.crm_require_owner();
begin
  if p_action not in ('rekey', 'recover') then raise exception 'invalid' using errcode = '22023'; end if;
  update public.crm_vault_keysets set wrapped_dek = public.crm_vault_bin(p_wrapped), wrapping_nonce = public.crm_vault_bin(p_nonce),
    kdf_salt = public.crm_vault_bin(p_salt), kdf_params = p_params,
    recovery_envelope = case when p_recovery is not null then public.crm_vault_bin(p_recovery) else recovery_envelope end,
    recovery_nonce = case when p_recovery_nonce is not null then public.crm_vault_bin(p_recovery_nonce) else recovery_nonce end
  where id = p_keyset and owner_member_id = v_member and retired_at is null;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  update public.crm_vault_sessions set revoked_at = now() where owner_member_id = v_member and revoked_at is null;
  perform public.crm_vault_log(v_member, p_action, 'ok', p_request);
  perform public.crm_log('vault.' || p_action, 'vault', v_member::text);
  return jsonb_build_object('ok', true);
end;
$$;

-- No password and no recovery key: start over with an empty vault (old secrets are unrecoverable by design).
create or replace function public.crm_vault_reset(p_confirm text, p_request uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_member uuid := public.crm_require_owner();
begin
  if p_confirm is distinct from 'איפוס כספת' then raise exception 'confirm' using errcode = '22023', hint = 'confirm'; end if;
  update public.crm_vault_items set archived_at = coalesce(archived_at, now()) where owner_member_id = v_member;
  update public.crm_vault_keysets set retired_at = now() where owner_member_id = v_member and retired_at is null;
  update public.crm_vault_sessions set revoked_at = now() where owner_member_id = v_member and revoked_at is null;
  perform public.crm_vault_log(v_member, 'reset', 'ok', p_request);
  perform public.crm_log('vault.reset', 'vault', v_member::text);
  return jsonb_build_object('enabled', false);
end;
$$;

create or replace function public.crm_vault_attempt(p_action text, p_outcome text, p_request uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_member uuid := public.crm_require_owner(); v_fails integer;
begin
  if p_action not in ('unlock', 'recover') or p_outcome not in ('fail', 'rate_limited') then raise exception 'invalid' using errcode = '22023'; end if;
  perform public.crm_vault_log(v_member, p_action, p_outcome, p_request);
  select count(*) into v_fails from public.crm_vault_events
   where owner_member_id = v_member and action in ('unlock', 'recover') and outcome = 'fail' and happened_at > now() - interval '15 minutes';
  return jsonb_build_object('recentFailures', v_fails);
end;
$$;

create or replace function public.crm_vault_session_open(p_token_sha256 text, p_sealed text, p_seal_nonce text, p_server_key_version integer,
                                                         p_request uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_member uuid := public.crm_require_owner(); s public.crm_vault_sessions;
begin
  if (select count(*) from public.crm_vault_events where owner_member_id = v_member and action in ('unlock', 'recover')
        and outcome = 'fail' and happened_at > now() - interval '15 minutes') >= 5 then
    perform public.crm_vault_log(v_member, 'unlock', 'rate_limited', p_request);
    return jsonb_build_object('rateLimited', true);
  end if;
  -- One open vault session at a time.
  update public.crm_vault_sessions set revoked_at = now() where owner_member_id = v_member and revoked_at is null;
  insert into public.crm_vault_sessions (owner_member_id, auth_user_id, token_sha256, sealed_dek, seal_nonce, server_key_version,
                                         idle_expires_at, hard_expires_at)
  values (v_member, auth.uid(), public.crm_vault_bin(p_token_sha256), public.crm_vault_bin(p_sealed), public.crm_vault_bin(p_seal_nonce),
          p_server_key_version, now() + interval '3 minutes', now() + interval '15 minutes')
  returning * into s;
  perform public.crm_vault_log(v_member, 'unlock', 'ok', p_request, null, s.id);
  return jsonb_build_object('sessionId', s.id, 'idleExpiresAt', s.idle_expires_at, 'hardExpiresAt', s.hard_expires_at);
end;
$$;

-- Returns the sealed DEK for a live session (and extends the idle timeout), or 401.
create or replace function public.crm_vault_session_use(p_token_sha256 text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_member uuid := public.crm_require_owner(); s public.crm_vault_sessions;
begin
  select * into s from public.crm_vault_sessions
   where token_sha256 = public.crm_vault_bin(p_token_sha256) and owner_member_id = v_member and auth_user_id = auth.uid()
     and revoked_at is null and idle_expires_at > now() and hard_expires_at > now()
   for update;
  if s.id is null then raise exception 'locked' using errcode = '42501', hint = 'vault_locked'; end if;
  update public.crm_vault_sessions set idle_expires_at = least(now() + interval '3 minutes', hard_expires_at) where id = s.id
  returning * into s;
  return jsonb_build_object('sessionId', s.id, 'sealed', encode(s.sealed_dek, 'hex'), 'sealNonce', encode(s.seal_nonce, 'hex'),
                            'serverKeyVersion', s.server_key_version, 'idleExpiresAt', s.idle_expires_at, 'hardExpiresAt', s.hard_expires_at,
                            'keysetId', (select id from public.crm_vault_keysets where owner_member_id = v_member and retired_at is null));
end;
$$;

create or replace function public.crm_vault_lock(p_token_sha256 text, p_request uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_member uuid := public.crm_require_owner(); v_session uuid;
begin
  update public.crm_vault_sessions set revoked_at = now()
   where owner_member_id = v_member and revoked_at is null and (p_token_sha256 is null or token_sha256 = public.crm_vault_bin(p_token_sha256))
  returning id into v_session;
  if v_session is not null then perform public.crm_vault_log(v_member, 'lock', 'ok', p_request, null, v_session); end if;
  return jsonb_build_object('locked', true);
end;
$$;

create or replace function public.crm_vault_items_raw(p_include_archived boolean default false)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare v_member uuid := public.crm_require_owner();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'keysetId', i.keyset_id, 'clientId', i.client_id, 'siteId', i.site_id,
                                                       'ciphertext', encode(i.ciphertext, 'hex'), 'nonce', encode(i.nonce, 'hex'),
                                                       'schema', i.schema_version, 'updatedAt', i.updated_at, 'archivedAt', i.archived_at)
                                    order by i.updated_at desc)
                   from public.crm_vault_items i join public.crm_vault_keysets k on k.id = i.keyset_id and k.retired_at is null
                   where i.owner_member_id = v_member and (p_include_archived or i.archived_at is null)), '[]'::jsonb);
end;
$$;

create or replace function public.crm_vault_item_put(p_id uuid, p_new_id uuid, p_keyset uuid, p_client uuid, p_site uuid, p_ciphertext text,
                                                     p_nonce text, p_request uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_member uuid := public.crm_require_owner(); v_id uuid;
begin
  if not exists (select 1 from public.crm_vault_keysets where id = p_keyset and owner_member_id = v_member and retired_at is null) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if p_site is not null and not exists (select 1 from public.crm_sites where id = p_site and (p_client is null or client_id = p_client)) then
    raise exception 'invalid site' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.crm_vault_items (id, owner_member_id, keyset_id, client_id, site_id, ciphertext, nonce)
    values (p_new_id, v_member, p_keyset, p_client, p_site, public.crm_vault_bin(p_ciphertext), public.crm_vault_bin(p_nonce))
    returning id into v_id;
    perform public.crm_vault_log(v_member, 'create', 'ok', p_request, v_id);
  else
    update public.crm_vault_items set ciphertext = public.crm_vault_bin(p_ciphertext), nonce = public.crm_vault_bin(p_nonce),
      client_id = p_client, site_id = p_site, updated_at = now()
    where id = p_id and owner_member_id = v_member and archived_at is null returning id into v_id;
    if v_id is null then raise exception 'not found' using errcode = 'P0002'; end if;
    perform public.crm_vault_log(v_member, 'update', 'ok', p_request, v_id);
  end if;
  return jsonb_build_object('id', v_id);
end;
$$;

create or replace function public.crm_vault_item_archive(p_id uuid, p_request uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_member uuid := public.crm_require_owner();
begin
  update public.crm_vault_items set archived_at = now() where id = p_id and owner_member_id = v_member and archived_at is null;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform public.crm_vault_log(v_member, 'archive', 'ok', p_request, p_id);
  return jsonb_build_object('archived', true);
end;
$$;

-- Reveal / copy are logged BEFORE the app returns plaintext.
create or replace function public.crm_vault_item_access(p_id uuid, p_action text, p_session uuid, p_request uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare v_member uuid := public.crm_require_owner(); i public.crm_vault_items;
begin
  if p_action not in ('reveal', 'copy') then raise exception 'invalid' using errcode = '22023'; end if;
  select * into i from public.crm_vault_items where id = p_id and owner_member_id = v_member and archived_at is null;
  if i.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  perform public.crm_vault_log(v_member, p_action, 'ok', p_request, p_id, p_session);
  return jsonb_build_object('id', i.id, 'keysetId', i.keyset_id, 'ciphertext', encode(i.ciphertext, 'hex'), 'nonce', encode(i.nonce, 'hex'),
                            'schema', i.schema_version);
end;
$$;

create or replace function public.crm_vault_events_list()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare v_member uuid := public.crm_require_owner();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('at', e.happened_at, 'action', e.action, 'outcome', e.outcome, 'itemId', e.vault_item_id)
                                    order by e.happened_at desc)
                   from (select * from public.crm_vault_events where owner_member_id = v_member order by happened_at desc limit 100) e), '[]'::jsonb);
end;
$$;
