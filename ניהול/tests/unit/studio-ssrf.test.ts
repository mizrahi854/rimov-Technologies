import { describe, expect, it } from 'vitest';
import { isAllowedRequest, isPrivateAddress, parseTarget, UnsafeUrlError } from '@/studio/scanner/ssrf';

const bad = (u: string) => expect(() => parseTarget(u)).toThrow(UnsafeUrlError);

describe('parseTarget', () => {
  it('accepts public sites and adds https', () => {
    expect(parseTarget('example.com').href).toBe('https://example.com/');
    expect(parseTarget('http://example.com/a?b=1').protocol).toBe('http:');
    expect(parseTarget('https://example.com:443/').hostname).toBe('example.com');
  });
  it('refuses internal and unusual targets', () => {
    bad('localhost');
    bad('http://localhost:3000');
    bad('http://127.0.0.1');
    bad('http://2130706433'); // decimal 127.0.0.1
    bad('http://0x7f.1');
    bad('http://[::1]/');
    bad('http://[::ffff:127.0.0.1]/');
    bad('http://169.254.169.254/latest/meta-data');
    bad('http://10.0.0.5');
    bad('http://192.168.1.1');
    bad('http://172.20.0.1');
    bad('http://100.64.0.1');
    bad('http://[fd00::1]/');
    bad('http://[fe80::1]/');
    bad('http://service.internal');
    bad('http://printer.local');
    bad('http://intranet');
    bad('file:///etc/passwd');
    bad('ftp://example.com');
    bad('javascript:alert(1)');
    bad('http://user:pass@example.com');
    bad('http://example.com:8080');
    bad('');
  });
});

describe('isPrivateAddress', () => {
  it('knows public from private', () => {
    expect(isPrivateAddress('93.184.216.34')).toBe(false);
    expect(isPrivateAddress('8.8.8.8')).toBe(false);
    expect(isPrivateAddress('2606:4700:4700::1111')).toBe(false);
    expect(isPrivateAddress('172.15.0.1')).toBe(false);
    expect(isPrivateAddress('172.31.255.255')).toBe(true);
    expect(isPrivateAddress('64:ff9b::7f00:1')).toBe(true);
  });
});

describe('isAllowedRequest', () => {
  it('allows data/blob and blocks other schemes, ports and internal hosts', async () => {
    expect(await isAllowedRequest('data:image/png;base64,AAAA')).toBe(true);
    expect(await isAllowedRequest('file:///etc/passwd')).toBe(false);
    expect(await isAllowedRequest('http://127.0.0.1/')).toBe(false);
    expect(await isAllowedRequest('https://example.com:8443/')).toBe(false);
    expect(await isAllowedRequest('http://metadata.google.internal/')).toBe(false);
  });
});
