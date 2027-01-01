import 'server-only';
import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { isIP } from 'node:net';
import type { TLSSocket } from 'node:tls';

/**
 * One uptime probe: HTTPS GET, 6s timeout, at most 16KB of body read, at most 2 redirects to the
 * same registrable host. Every connection resolves the name first and refuses private, loopback,
 * link-local and other non-public addresses (IPv4 and IPv6), and connects to that checked address
 * (no second DNS lookup → no rebinding). No JavaScript, no forms, no cookies.
 */
export type ProbeCategory = 'ok' | 'fail' | 'limited';
export interface ProbeResult { category: ProbeCategory; status: number | null; ms: number; detail: string | null; /** the day the certificate ends */ ssl?: string | null }

const TIMEOUT_MS = 6000;
const MAX_BODY = 16 * 1024;

export function isPublicAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number) as [number, number, number, number];
    if (a === 10 || a === 127 || a === 0 || a >= 224) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
    if (a === 192 && b === 0) return false;
    if (a === 198 && (b === 18 || b === 19)) return false;
    return true;
  }
  if (isIP(ip) === 6) {
    const x = ip.toLowerCase();
    if (x === '::' || x === '::1') return false;
    if (x.startsWith('fe8') || x.startsWith('fe9') || x.startsWith('fea') || x.startsWith('feb')) return false; // link-local
    if (x.startsWith('fc') || x.startsWith('fd')) return false; // unique local
    if (x.startsWith('ff')) return false; // multicast
    if (x.startsWith('::ffff:')) return isPublicAddress(x.slice(7));
    if (x.startsWith('64:ff9b:') || x.startsWith('2001:db8')) return false;
    return true;
  }
  return false;
}

function baseHost(h: string) {
  return h.toLowerCase().replace(/^www\./, '');
}

async function once(url: URL): Promise<{ status: number; location: string | null; body: string; ssl: string | null }> {
  if (url.protocol !== 'https:') throw new Error('https only');
  if (isIP(url.hostname)) throw new Error('ip literal');
  const addrs = await lookup(url.hostname, { all: true, verbatim: true });
  const safe = addrs.find((a) => isPublicAddress(a.address));
  if (!safe || addrs.some((a) => !isPublicAddress(a.address))) throw new Error('non-public address');
  return new Promise((resolve, reject) => {
    const req = request({
      host: safe.address, family: safe.family, servername: url.hostname, port: url.port || 443,
      path: url.pathname + url.search, method: 'GET',
      headers: { host: url.host, 'user-agent': 'RIMOV-uptime/1.0', accept: 'text/html,*/*;q=0.5' },
      timeout: TIMEOUT_MS,
    }, (res) => {
      const until = (res.socket as TLSSocket).getPeerCertificate?.()?.valid_to;
      const ssl = until && !Number.isNaN(Date.parse(until)) ? new Date(until).toISOString().slice(0, 10) : null;
      let size = 0;
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => {
        size += c.length;
        if (size <= MAX_BODY) chunks.push(c);
        else res.destroy();
      });
      const done = () => resolve({ status: res.statusCode ?? 0, location: (res.headers.location as string) ?? null, body: Buffer.concat(chunks).toString('utf8'), ssl });
      res.on('end', done);
      res.on('close', done);
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end();
  });
}

export async function probe(siteUrl: string, monitorPath = '/'): Promise<ProbeResult> {
  const t0 = Date.now();
  let url: URL;
  try {
    url = new URL(monitorPath || '/', siteUrl);
  } catch {
    return { category: 'fail', status: null, ms: 0, detail: 'כתובת לא תקינה' };
  }
  const host = baseHost(url.hostname);
  try {
    for (let hop = 0; hop <= 2; hop++) {
      const r = await once(url);
      const ms = Date.now() - t0;
      if (r.status >= 300 && r.status < 400 && r.location) {
        const next = new URL(r.location, url);
        if (hop === 2 || next.protocol !== 'https:' || baseHost(next.hostname) !== host) {
          return { category: 'limited', status: r.status, ms, detail: 'הפניה לא צפויה' };
        }
        url = next;
        continue;
      }
      if (r.status >= 200 && r.status < 300) {
        if (/captcha|cf-challenge|challenge-platform/i.test(r.body)) return { category: 'limited', status: r.status, ms, detail: 'דף אימות (CAPTCHA)' };
        return { category: 'ok', status: r.status, ms, detail: null, ssl: r.ssl };
      }
      if (r.status === 403 || r.status === 429) return { category: 'limited', status: r.status, ms, detail: `HTTP ${r.status} · נחסם לבדיקה` };
      return { category: 'fail', status: r.status, ms, detail: `HTTP ${r.status}` };
    }
    return { category: 'limited', status: null, ms: Date.now() - t0, detail: 'יותר מדי הפניות' };
  } catch (e) {
    const msg = (e as Error).message ?? '';
    const ms = Date.now() - t0;
    if (msg === 'non-public address' || msg === 'ip literal' || msg === 'https only') return { category: 'limited', status: null, ms, detail: 'כתובת לא ציבורית או לא HTTPS' };
    if (msg === 'timeout') return { category: 'fail', status: null, ms, detail: 'לא הגיב תוך 6 שניות' };
    if (/ENOTFOUND|EAI_AGAIN/.test(msg)) return { category: 'fail', status: null, ms, detail: 'שגיאת DNS' };
    if (/CERT|SSL|TLS|self.signed|altnames/i.test(msg)) return { category: 'fail', status: null, ms, detail: 'שגיאת תעודת SSL' };
    return { category: 'fail', status: null, ms, detail: 'החיבור נכשל' };
  }
}
