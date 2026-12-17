import 'server-only';
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Crypto for the 4-digit sign-in code. Needs RIMOV_PIN_SECRET (32+ random bytes,
 * set on the server only). In local development the dev session secret is used.
 *  - lookupFor(code): HMAC(secret, code) — what the database stores to find the account.
 *  - seal/open: AES-256-GCM with a key derived from the secret AND the code.
 */
function secret(): Buffer | null {
  const env = process.env.RIMOV_PIN_SECRET;
  if (env && env.length >= 32) return Buffer.from(env);
  if (process.env.NODE_ENV !== 'production') {
    const file = path.join(process.cwd(), '.local-db', 'session-secret');
    if (existsSync(file)) return Buffer.from(readFileSync(file, 'utf8').trim());
  }
  return null;
}

export const pinAvailable = () => secret() !== null;
export const isPin = (v: string) => /^\d{4}$/.test(v);

export function lookupFor(code: string) {
  const s = secret();
  if (!s) throw new Error('pin secret missing');
  return createHmac('sha256', s).update(`rimov-pin-lookup:${code}`).digest('hex');
}

function keyFor(code: string, salt: Buffer) {
  const s = secret();
  if (!s) throw new Error('pin secret missing');
  return Buffer.from(hkdfSync('sha256', s, salt, `rimov-pin-box:${code}`, 32));
}

export function seal(code: string, password: string) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', keyFor(code, salt), iv);
  const body = Buffer.concat([c.update(password, 'utf8'), c.final()]);
  return Buffer.concat([salt, iv, c.getAuthTag(), body]).toString('base64url');
}

export function open(code: string, box: string): string | null {
  try {
    const raw = Buffer.from(box, 'base64url');
    const salt = raw.subarray(0, 16);
    const iv = raw.subarray(16, 28);
    const tag = raw.subarray(28, 44);
    const d = createDecipheriv('aes-256-gcm', keyFor(code, salt), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(raw.subarray(44)), d.final()]).toString('utf8');
  } catch {
    return null;
  }
}
