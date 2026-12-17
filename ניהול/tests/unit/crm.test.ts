import { createHash, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { fill, renderDocumentBody } from '@/lib/crm/doc-render';
import { fromLocalInput, parseIls } from '@/lib/crm/format';
import { isPublicAddress } from '@/server/crm-monitor';
import { AAD, createKeyset, deriveKek, open, parseRecoveryKey, seal, selfTest } from '@/server/crm-vault-crypto';

describe('vault crypto', () => {
  it('passes its self-test', async () => {
    expect(await selfTest()).toBe(true);
  });
  it('opens the DEK with the password and the recovery key, and rejects others', async () => {
    const ks = await createKeyset('owner-1', 'a long vault passphrase', true);
    const dek = open(await deriveKek('a long vault passphrase', ks.salt), ks.wrapped.nonce, ks.wrapped.body, AAD.wrap('owner-1'));
    expect(dek.equals(ks.dek)).toBe(true);
    await expect(async () => open(await deriveKek('wrong', ks.salt), ks.wrapped.nonce, ks.wrapped.body, AAD.wrap('owner-1'))).rejects.toThrow();
    // A keyset is bound to its owner (AAD).
    await expect(async () => open(await deriveKek('a long vault passphrase', ks.salt), ks.wrapped.nonce, ks.wrapped.body, AAD.wrap('owner-2'))).rejects.toThrow();
    const rk = parseRecoveryKey(ks.recovery!.key)!;
    expect(open(rk, ks.recovery!.nonce, ks.recovery!.envelope, AAD.recovery('owner-1')).equals(ks.dek)).toBe(true);
  });
  it('binds items to their id and detects tampering', () => {
    const dek = randomBytes(32);
    const e = seal(dek, Buffer.from('{"password":"x"}'), AAD.item('o', 'item-a'));
    expect(() => open(dek, e.nonce, e.body, AAD.item('o', 'item-b'))).toThrow();
    const bad = Buffer.from(e.body); bad[bad.length - 1]! ^= 1;
    expect(() => open(dek, e.nonce, bad, AAD.item('o', 'item-a'))).toThrow();
  });
});

describe('document renderer', () => {
  const data = { 'client.name': 'מאפיית <השדה>', 'project.name': 'אתר', 'project.price': '₪8,000', 'business.legal_name': 'בדיקה', 'contact.email': 'a@b.co' };
  it('is deterministic and escapes everything', () => {
    const blocks = [{ id: 'p', type: 'paragraph' as const, text: 'עבור {{client.name}} · <script>alert(1)</script>' }];
    const a = renderDocumentBody('quote', 'הצעה', blocks, data);
    const b = renderDocumentBody('quote', 'הצעה', blocks, data);
    expect(createHash('sha256').update(a).digest('hex')).toBe(createHash('sha256').update(b).digest('hex'));
    expect(a).not.toContain('<script>');
    expect(a).toContain('&lt;השדה&gt;');
  });
  it('marks missing variables instead of inventing values', () => {
    expect(fill('{{business.signer_name}}', {})).toBe('[חסר: business.signer_name]');
  });
  it('keeps amounts and e-mails isolated left-to-right', () => {
    const html = renderDocumentBody('quote', 't', [{ id: 'x', type: 'paragraph', text: 'מחיר {{project.price}}, מייל a@b.co' }], data);
    expect(html).toContain('<bdi dir="ltr">₪8,000</bdi>');
    expect(html).toContain('<bdi dir="ltr">a@b.co</bdi>');
  });
});

describe('uptime probe guard', () => {
  it('refuses private, loopback and link-local addresses', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1'])
      expect(isPublicAddress(ip)).toBe(false);
    for (const ip of ['76.76.21.21', '2606:4700::6810:84e5']) expect(isPublicAddress(ip)).toBe(true);
  });
});

describe('formatting', () => {
  it('parses shekels to agorot', () => {
    expect(parseIls('12,500')).toBe(1250000);
    expect(parseIls('99.9')).toBe(9990);
    expect(parseIls('-5')).toBeNull();
    expect(parseIls('abc')).toBeNull();
  });
  it('converts Israel wall time to UTC (DST aware)', () => {
    expect(fromLocalInput('2026-11-20T09:00')).toBe('2026-11-20T07:00:00.000Z');
    expect(fromLocalInput('2026-07-01T09:00')).toBe('2026-07-01T06:00:00.000Z');
  });
});
