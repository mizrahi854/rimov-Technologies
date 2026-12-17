import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

/**
 * Guards the screenshot browser against server-side request forgery: only public http(s)
 * websites on the default ports are allowed; loopback, private, link-local, metadata and
 * other internal addresses are refused, for the first request and for every redirect/sub-request.
 */

export class UnsafeUrlError extends Error {
  constructor(public reason: string) {
    super(reason);
  }
}

const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal', '.lan', '.intranet', '.corp', '.home', '.localdomain', '.test', '.invalid', '.example', '.onion'];

function v4ToInt(ip: string): number {
  return ip.split('.').reduce((a, o) => a * 256 + Number(o), 0);
}

const V4_BLOCKS: [string, number][] = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
];

function v4Private(ip: string): boolean {
  const n = v4ToInt(ip);
  return V4_BLOCKS.some(([base, bits]) => {
    const size = 2 ** (32 - bits);
    const start = Math.floor(v4ToInt(base) / size) * size;
    return n >= start && n < start + size;
  });
}

/** Expands an IPv6 address to 8 hextets. */
function v6Groups(ip: string): number[] {
  let s = ip.toLowerCase().split('%')[0] ?? '';
  const dotted = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted?.[1]) {
    const n = v4ToInt(dotted[1]);
    s = s.replace(dotted[1], `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`);
  }
  const parts = s.split('::');
  const head = parts[0] ?? '';
  const tail = parts[1];
  const h = head ? head.split(':') : [];
  const t = tail !== undefined ? (tail ? tail.split(':') : []) : [];
  const fill = tail !== undefined ? new Array<string>(Math.max(0, 8 - h.length - t.length)).fill('0') : [];
  return [...h, ...fill, ...t].map((x) => parseInt(x || '0', 16));
}

function v6Private(ip: string): boolean {
  const g = v6Groups(ip);
  if (g.length !== 8 || g.some((x) => Number.isNaN(x))) return true;
  const [g0 = 0, g1 = 0, g2 = 0, , , g5 = 0, g6 = 0, g7 = 0] = g;
  const embedded = (hi: number, lo: number) => `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
  if (g.slice(0, 5).every((x) => x === 0) && (g5 === 0xffff || g5 === 0)) {
    // ::, ::1, v4-mapped (::ffff:a.b.c.d) and v4-compatible
    if (g5 === 0 && g6 === 0 && g7 <= 1) return true;
    return v4Private(embedded(g6, g7));
  }
  if (g0 === 0x64 && g1 === 0xff9b) return v4Private(embedded(g6, g7)); // NAT64
  if (g0 === 0x2002) return v4Private(embedded(g1, g2)); // 6to4
  if ((g0 & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((g0 & 0xffc0) === 0xfe80) return true; // link-local
  if ((g0 & 0xffc0) === 0xfec0) return true; // site-local
  if ((g0 & 0xff00) === 0xff00) return true; // multicast
  if (g0 === 0x2001 && g1 === 0x0db8) return true; // documentation
  if (g0 === 0x2001 && g1 === 0) return true; // teredo
  return false;
}

export function isPrivateAddress(ip: string): boolean {
  const kind = isIP(ip);
  if (kind === 4) return v4Private(ip);
  if (kind === 6) return v6Private(ip);
  return true;
}

/** Normalises user input into a safe absolute http(s) URL, or throws UnsafeUrlError. */
export function parseTarget(raw: string): URL {
  let s = String(raw ?? '').trim();
  if (!s || s.length > 2048) throw new UnsafeUrlError('invalid_url');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    throw new UnsafeUrlError('invalid_url');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new UnsafeUrlError('scheme');
  if (u.username || u.password) throw new UnsafeUrlError('credentials');
  if (u.port && u.port !== '80' && u.port !== '443') throw new UnsafeUrlError('port');
  const host = u.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host) throw new UnsafeUrlError('invalid_url');
  if (isIP(host)) {
    if (isPrivateAddress(host)) throw new UnsafeUrlError('private_address');
  } else {
    if (!host.includes('.') || host.endsWith('.')) throw new UnsafeUrlError('private_host');
    if (BLOCKED_SUFFIXES.some((x) => host.endsWith(x))) throw new UnsafeUrlError('private_host');
  }
  return u;
}

const cache = new Map<string, number>();

/** Resolves a hostname and refuses it when any address is internal. Cached for a minute. */
export async function assertPublicHost(hostname: string): Promise<void> {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const hit = cache.get(host);
  if (hit && hit > Date.now()) return;
  if (isIP(host)) {
    if (isPrivateAddress(host)) throw new UnsafeUrlError('private_address');
  } else {
    if (!host.includes('.') || BLOCKED_SUFFIXES.some((x) => host.endsWith(x))) throw new UnsafeUrlError('private_host');
    let addrs: { address: string }[];
    try {
      addrs = await lookup(host, { all: true, verbatim: true });
    } catch {
      throw new UnsafeUrlError('unresolvable');
    }
    if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) throw new UnsafeUrlError('private_address');
  }
  cache.set(host, Date.now() + 60_000);
  if (cache.size > 500) cache.clear();
}

/** Used for every request the page makes (sub-resources and redirects). */
export async function isAllowedRequest(rawUrl: string): Promise<boolean> {
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return false;
  }
  if (u.protocol === 'data:' || u.protocol === 'blob:' || u.protocol === 'about:') return true;
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  if (u.port && u.port !== '80' && u.port !== '443') return false;
  try {
    await assertPublicHost(u.hostname);
    return true;
  } catch {
    return false;
  }
}
