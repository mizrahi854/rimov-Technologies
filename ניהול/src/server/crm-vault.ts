import 'server-only';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { cookies } from 'next/headers';
import { BASE_PATH } from '@/config/base-path';
import {
  AAD, argon2Available, createKeyset, deriveKek, formatRecoveryKey, KDF_PARAMS, MIN_PASSWORD, open, parseRecoveryKey, seal, selfTest, sha256Hex,
  type KdfParams, type VaultSecret,
} from './crm-vault-crypto';
import { backendMode } from './env';
import { DbError, rpc } from './session';

/**
 * Vault service. Plaintext exists only in this process for the length of one request, and is
 * returned to the browser only by reveal/copy (both logged in SQL first). The DEK never leaves
 * the server: between requests it is sealed with the server key inside crm_vault_sessions.
 */
const COOKIE = 'rimov_vault';
const hex = (b: Buffer) => b.toString('hex');
const bin = (s: string) => Buffer.from(s, 'hex');

export type VaultAvailability = { ok: true } | { ok: false; reason: 'no_server_key' | 'no_argon2' };

/** Server key: CRM_VAULT_SERVER_KEY (base64, 32 bytes) in production; generated into .local-db in local dev. */
function serverKey(): { key: Buffer; version: number } | null {
  const env = process.env.CRM_VAULT_SERVER_KEY;
  if (env) {
    const key = Buffer.from(env, 'base64');
    return key.length === 32 ? { key, version: Number(process.env.CRM_VAULT_SERVER_KEY_VERSION || 1) } : null;
  }
  if (backendMode() !== 'local') return null;
  const dir = path.join(process.cwd(), '.local-db');
  const file = path.join(dir, 'vault-server-key');
  mkdirSync(dir, { recursive: true });
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString('base64'), { mode: 0o600 });
  return { key: Buffer.from(readFileSync(file, 'utf8').trim(), 'base64'), version: 1 };
}

export function vaultAvailability(): VaultAvailability {
  if (!argon2Available()) return { ok: false, reason: 'no_argon2' };
  return serverKey() ? { ok: true } : { ok: false, reason: 'no_server_key' };
}

interface StateKeyset { id: string; version: number; wrappedDek: string; nonce: string; salt: string; params: KdfParams;
  hasRecovery: boolean; recoveryEnvelope: string | null; recoveryNonce: string | null; createdAt: string }
interface VaultState { enabled: boolean; recentFailures: number; keyset: StateKeyset | null }

async function me() {
  const m = await rpc<{ id: string } | null>('crm_me');
  if (!m) throw new DbError('unauthorized');
  return m.id;
}

async function setCookie(token: string) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: `${BASE_PATH}/crm`, maxAge: 15 * 60,
  });
}

export async function vaultStatus() {
  const s = await rpc<VaultState>('crm_vault_state');
  const token = (await cookies()).get(COOKIE)?.value;
  let unlocked = false;
  let expiresAt: string | null = null;
  if (s.enabled && token) {
    try {
      const u = await rpc<{ idleExpiresAt: string }>('crm_vault_session_use', { p_token_sha256: sha256Hex(token) });
      unlocked = true;
      expiresAt = u.idleExpiresAt;
    } catch { unlocked = false; }
  }
  return { enabled: s.enabled, unlocked, expiresAt, hasRecovery: !!s.keyset?.hasRecovery, recentFailures: s.recentFailures,
           availability: vaultAvailability() };
}

async function openSession(owner: string, dek: Buffer) {
  const sk = serverKey();
  if (!sk) throw new DbError('unavailable', 'no_server_key');
  const token = randomBytes(32).toString('base64url');
  const sealed = seal(sk.key, dek, AAD.session(owner, token));
  const r = await rpc<{ rateLimited?: boolean }>('crm_vault_session_open', {
    p_token_sha256: sha256Hex(token), p_sealed: hex(sealed.body), p_seal_nonce: hex(sealed.nonce), p_server_key_version: sk.version,
    p_request: randomUUID(),
  });
  if (r.rateLimited) throw new DbError('rate_limited');
  await setCookie(token);
}

/** Enables the vault: runs the crypto self-test, creates the keyset and returns the recovery key (shown once). */
export async function vaultSetup(password: string, withRecovery: boolean): Promise<{ recoveryKey: string | null }> {
  if (password.length < MIN_PASSWORD) throw new DbError('invalid', 'password_short');
  if (!serverKey()) throw new DbError('unavailable', 'no_server_key');
  const owner = await me();
  const ok = await selfTest();
  if (!ok) throw new DbError('invalid', 'selftest');
  const ks = await createKeyset(owner, password, withRecovery);
  await rpc('crm_vault_setup', {
    p_wrapped: hex(ks.wrapped.body), p_nonce: hex(ks.wrapped.nonce), p_salt: hex(ks.salt), p_params: KDF_PARAMS,
    p_recovery: ks.recovery ? hex(ks.recovery.envelope) : null, p_recovery_nonce: ks.recovery ? hex(ks.recovery.nonce) : null,
    p_selftest: ok, p_request: randomUUID(),
  });
  await openSession(owner, ks.dek);
  return { recoveryKey: ks.recovery?.key ?? null };
}

export async function vaultUnlock(password: string) {
  const owner = await me();
  const s = await rpc<VaultState>('crm_vault_state');
  if (!s.enabled || !s.keyset) throw new DbError('not_found');
  if (s.recentFailures >= 5) {
    await rpc('crm_vault_attempt', { p_action: 'unlock', p_outcome: 'rate_limited', p_request: randomUUID() });
    throw new DbError('rate_limited');
  }
  let dek: Buffer;
  try {
    const kek = await deriveKek(password, bin(s.keyset.salt), s.keyset.params);
    dek = open(kek, bin(s.keyset.nonce), bin(s.keyset.wrappedDek), AAD.wrap(owner));
  } catch {
    await rpc('crm_vault_attempt', { p_action: 'unlock', p_outcome: 'fail', p_request: randomUUID() });
    throw new DbError('invalid', 'wrong_password');
  }
  await openSession(owner, dek);
}

/** Forgotten password: the recovery key opens the DEK; a new password and a new recovery key are issued. */
export async function vaultRecover(recoveryKey: string, newPassword: string): Promise<{ recoveryKey: string }> {
  if (newPassword.length < MIN_PASSWORD) throw new DbError('invalid', 'password_short');
  const owner = await me();
  const s = await rpc<VaultState>('crm_vault_state');
  if (!s.enabled || !s.keyset?.recoveryEnvelope || !s.keyset.recoveryNonce) throw new DbError('not_found');
  if (s.recentFailures >= 5) throw new DbError('rate_limited');
  const rk = parseRecoveryKey(recoveryKey);
  let dek: Buffer;
  try {
    if (!rk) throw new Error('format');
    dek = open(rk, bin(s.keyset.recoveryNonce), bin(s.keyset.recoveryEnvelope), AAD.recovery(owner));
  } catch {
    await rpc('crm_vault_attempt', { p_action: 'recover', p_outcome: 'fail', p_request: randomUUID() });
    throw new DbError('invalid', 'wrong_recovery');
  }
  const salt = randomBytes(16);
  const kek = await deriveKek(newPassword, salt);
  const wrapped = seal(kek, dek, AAD.wrap(owner));
  const newRk = randomBytes(32);
  const env = seal(newRk, dek, AAD.recovery(owner));
  await rpc('crm_vault_rewrap', {
    p_keyset: s.keyset.id, p_wrapped: hex(wrapped.body), p_nonce: hex(wrapped.nonce), p_salt: hex(salt), p_params: KDF_PARAMS,
    p_recovery: hex(env.body), p_recovery_nonce: hex(env.nonce), p_action: 'recover', p_request: randomUUID(),
  });
  await openSession(owner, dek);
  return { recoveryKey: formatRecoveryKey(newRk) };
}

export async function vaultLock() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  await rpc('crm_vault_lock', { p_token_sha256: token ? sha256Hex(token) : null, p_request: randomUUID() });
  store.delete({ name: COOKIE, path: `${BASE_PATH}/crm` });
}

async function sessionDek() {
  const owner = await me();
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) throw new DbError('unauthorized', 'vault_locked');
  const u = await rpc<{ sessionId: string; sealed: string; sealNonce: string; keysetId: string }>('crm_vault_session_use', { p_token_sha256: sha256Hex(token) });
  const sk = serverKey();
  if (!sk) throw new DbError('unavailable', 'no_server_key');
  try {
    return { owner, sessionId: u.sessionId, keysetId: u.keysetId, dek: open(sk.key, bin(u.sealNonce), bin(u.sealed), AAD.session(owner, token)) };
  } catch {
    throw new DbError('unauthorized', 'vault_locked');
  }
}

export interface VaultListItem { id: string; title: string; username: string; url: string; clientId: string | null; siteId: string | null; updatedAt: string }

/** Lists items with their title / username / address. The password itself is never part of the list. */
export async function vaultList(): Promise<VaultListItem[]> {
  const s = await sessionDek();
  const raw = await rpc<{ id: string; ciphertext: string; nonce: string; schema: number; clientId: string | null; siteId: string | null; updatedAt: string }[]>('crm_vault_items_raw');
  return raw.map((r) => {
    try {
      const v = JSON.parse(open(s.dek, bin(r.nonce), bin(r.ciphertext), AAD.item(s.owner, r.id, r.schema)).toString('utf8')) as VaultSecret;
      return { id: r.id, title: v.title, username: v.username, url: v.url, clientId: r.clientId, siteId: r.siteId, updatedAt: r.updatedAt };
    } catch {
      return { id: r.id, title: 'לא ניתן לפענח (מפתח שגוי או נתון פגום)', username: '', url: '', clientId: r.clientId, siteId: r.siteId, updatedAt: r.updatedAt };
    }
  });
}

export async function vaultPut(id: string | null, secret: VaultSecret, clientId: string | null, siteId: string | null) {
  const s = await sessionDek();
  const itemId = id ?? randomUUID();
  const enc = seal(s.dek, Buffer.from(JSON.stringify(secret), 'utf8'), AAD.item(s.owner, itemId));
  await rpc('crm_vault_item_put', {
    p_id: id, p_new_id: itemId, p_keyset: s.keysetId, p_client: clientId, p_site: siteId,
    p_ciphertext: hex(enc.body), p_nonce: hex(enc.nonce), p_request: randomUUID(),
  });
  return itemId;
}

/** Logged in SQL before decrypting and returning. */
export async function vaultAccess(id: string, action: 'reveal' | 'copy'): Promise<VaultSecret> {
  const s = await sessionDek();
  const r = await rpc<{ ciphertext: string; nonce: string; schema: number }>('crm_vault_item_access', {
    p_id: id, p_action: action, p_session: s.sessionId, p_request: randomUUID(),
  });
  return JSON.parse(open(s.dek, bin(r.nonce), bin(r.ciphertext), AAD.item(s.owner, id, r.schema)).toString('utf8')) as VaultSecret;
}

export async function vaultArchive(id: string) {
  await sessionDek();
  await rpc('crm_vault_item_archive', { p_id: id, p_request: randomUUID() });
}

export async function vaultReset(confirm: string) {
  await rpc('crm_vault_reset', { p_confirm: confirm, p_request: randomUUID() });
  (await cookies()).delete({ name: COOKIE, path: `${BASE_PATH}/crm` });
}
