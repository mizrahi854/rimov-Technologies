import { createHash, randomBytes } from 'node:crypto';
import { canonicalJson, type AgreementContent } from './content';

/** SHA-256 (hex) of the canonical JSON of the content, signer setup included. */
export function hashContent(content: AgreementContent): string {
  return createHash('sha256').update(canonicalJson(content), 'utf8').digest('hex');
}

/** A personal link token: 256 random bits. Only its SHA-256 is ever stored. */
export function newToken(): string {
  return randomBytes(32).toString('base64url');
}
export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}
export const TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/;

export const sha256Hex = (buf: Buffer | Uint8Array) => createHash('sha256').update(buf).digest('hex');
