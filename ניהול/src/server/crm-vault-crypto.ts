import * as nodeCrypto from 'node:crypto';
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';

// Node ≥ 24.7 ships Argon2 in node:crypto; @types/node in this project predates it.
type Argon2 = (alg: 'argon2id', p: { message: Buffer; nonce: Buffer; parallelism: number; tagLength: number; memory: number; passes: number },
               cb: (err: Error | null, key: Buffer) => void) => void;
const argon2 = (nodeCrypto as unknown as { argon2?: Argon2 }).argon2;

/**
 * Vault cryptography (pure functions; no I/O, testable).
 * Password → Argon2id → KEK (256 bit). KEK wraps a random DEK (256 bit) with AES-256-GCM.
 * Items: AES-256-GCM(DEK, random 96-bit nonce, AAD = "rimov-vault|v{schema}|{owner}|{item}").
 * Recovery key: 256 random bits shown once; it wraps the same DEK in a second envelope.
 * Session: the DEK is sealed with a server key (env secret) for the life of a vault session.
 */
export interface KdfParams { alg: 'argon2id'; memory: number; passes: number; parallelism: number; v: 1 }
export const KDF_PARAMS: KdfParams = { alg: 'argon2id', memory: 65536, passes: 3, parallelism: 1, v: 1 };
export const MIN_PASSWORD = 14;
export const argon2Available = () => typeof argon2 === 'function';

export interface VaultSecret { title: string; username: string; url: string; password: string; notes: string }

export function deriveKek(password: string, salt: Buffer, p: KdfParams = KDF_PARAMS): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    if (!argon2) return reject(new Error('argon2 unavailable: Node 24.7+ is required'));
    argon2('argon2id', { message: Buffer.from(password.normalize('NFC'), 'utf8'), nonce: salt, parallelism: p.parallelism, tagLength: 32,
                         memory: p.memory, passes: p.passes }, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

export function seal(key: Buffer, plain: Buffer, aad: string) {
  const nonce = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, nonce);
  c.setAAD(Buffer.from(aad, 'utf8'));
  const body = Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]);
  return { nonce, body };
}

/** Throws on a wrong key or any tampering (GCM tag). */
export function open(key: Buffer, nonce: Buffer, body: Buffer, aad: string): Buffer {
  if (body.length < 17) throw new Error('short');
  const d = createDecipheriv('aes-256-gcm', key, nonce);
  d.setAAD(Buffer.from(aad, 'utf8'));
  d.setAuthTag(body.subarray(body.length - 16));
  return Buffer.concat([d.update(body.subarray(0, body.length - 16)), d.final()]);
}

export const AAD = {
  wrap: (owner: string) => `rimov-vault|wrap|${owner}`,
  recovery: (owner: string) => `rimov-vault|recovery|${owner}`,
  session: (owner: string, token: string) => `rimov-vault|session|${owner}|${sha256Hex(token)}`,
  item: (owner: string, item: string, schema = 1) => `rimov-vault|v${schema}|${owner}|${item}`,
};

export function sha256Hex(s: string | Buffer) {
  return createHash('sha256').update(s).digest('hex');
}

/** Recovery key format: 64 hex chars in groups of 8 ("1a2b3c4d-…"). */
export function formatRecoveryKey(b: Buffer) {
  return b.toString('hex').match(/.{8}/g)!.join('-');
}
export function parseRecoveryKey(s: string): Buffer | null {
  const hex = s.toLowerCase().replace(/[^0-9a-f]/g, '');
  return hex.length === 64 ? Buffer.from(hex, 'hex') : null;
}

export async function createKeyset(owner: string, password: string, withRecovery: boolean) {
  const dek = randomBytes(32);
  const salt = randomBytes(16);
  const kek = await deriveKek(password, salt);
  const wrapped = seal(kek, dek, AAD.wrap(owner));
  let recovery: { key: string; envelope: Buffer; nonce: Buffer } | null = null;
  if (withRecovery) {
    const rk = randomBytes(32);
    const env = seal(rk, dek, AAD.recovery(owner));
    recovery = { key: formatRecoveryKey(rk), envelope: env.body, nonce: env.nonce };
  }
  return { dek, salt, wrapped, recovery };
}

/**
 * Self-test that must pass before the vault can be enabled: round trip, wrong password rejected,
 * tampered ciphertext rejected, AAD binding enforced, recovery envelope opens the same DEK.
 */
export async function selfTest(): Promise<boolean> {
  try {
    const owner = 'selftest-owner';
    const pw = 'correct horse battery staple';
    const ks = await createKeyset(owner, pw, true);
    const kek = await deriveKek(pw, ks.salt);
    const dek = open(kek, ks.wrapped.nonce, ks.wrapped.body, AAD.wrap(owner));
    if (!timingSafeEqual(dek, ks.dek)) return false;
    const wrong = await deriveKek(pw + 'x', ks.salt);
    let rejected = false;
    try { open(wrong, ks.wrapped.nonce, ks.wrapped.body, AAD.wrap(owner)); } catch { rejected = true; }
    if (!rejected) return false;
    const item = seal(dek, Buffer.from('{"password":"s3cret"}'), AAD.item(owner, 'i1'));
    if (open(dek, item.nonce, item.body, AAD.item(owner, 'i1')).toString() !== '{"password":"s3cret"}') return false;
    const tampered = Buffer.from(item.body); tampered[0] = tampered[0]! ^ 1;
    rejected = false;
    try { open(dek, item.nonce, tampered, AAD.item(owner, 'i1')); } catch { rejected = true; }
    if (!rejected) return false;
    rejected = false;
    try { open(dek, item.nonce, item.body, AAD.item(owner, 'i2')); } catch { rejected = true; }
    if (!rejected) return false;
    const rk = parseRecoveryKey(ks.recovery!.key)!;
    const viaRecovery = open(rk, ks.recovery!.nonce, ks.recovery!.envelope, AAD.recovery(owner));
    return timingSafeEqual(viaRecovery, ks.dek);
  } catch {
    return false;
  }
}
