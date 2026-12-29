/** What the Gmail script sends, checked before it reaches the database. The amount is only a suggestion the owner confirms. */
export type ExpenseInput = { key: string; vendor: string; subject: string; date: string; amountAgorot: number | null; currency: 'ILS' | 'USD' | 'EUR'; fileName: string; mime: string; base64: string };

export const EXPENSE_MAX_BYTES = 3 * 1024 * 1024;
const MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
const SIGN: Record<string, ExpenseInput['currency']> = { '₪': 'ILS', 'ש"ח': 'ILS', 'ש״ח': 'ILS', ils: 'ILS', nis: 'ILS', $: 'USD', usd: 'USD', '€': 'EUR', eur: 'EUR' };
const CUR = '(₪|ש["״]ח|ILS|NIS|\\$|USD|€|EUR)';
const NUM = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)';

/** The total in a mail's text: an amount beside a currency, preferring one that follows "total". */
export function findAmount(text: string): { amountAgorot: number; currency: ExpenseInput['currency'] } | null {
  const hits = [...text.matchAll(new RegExp(`${CUR}\\s?${NUM}|${NUM}\\s?${CUR}`, 'gi'))].map((m) => {
    const before = text.slice(Math.max(0, m.index - 30), m.index).toLowerCase();
    return { total: /סה["״]?כ|לתשלום|total|amount (paid|due)/.test(before), currency: SIGN[(m[1] ?? m[4])!.toLowerCase()]!, amountAgorot: Math.round(Number((m[2] ?? m[3])!.replace(/,/g, '')) * 100) };
  }).filter((h) => h.amountAgorot > 0 && h.amountAgorot < 100_000_000_00);
  const best = hits.find((h) => h.total) ?? hits.sort((a, b) => b.amountAgorot - a.amountAgorot)[0];
  return best ? { amountAgorot: best.amountAgorot, currency: best.currency } : null;
}

/** `"Acme Ltd" <billing@acme.com>` → `Acme Ltd`; a bare address → its domain. */
export function vendorName(from: string): string {
  // Apple's hidden address: no-reply_at_ksp_co_il_<id>_<id>@privaterelay.appleid.com → ksp.co.il
  const relay = /_at_(.+?)_[a-z0-9]{6,12}_[a-z0-9]{6,12}@privaterelay\.appleid\.com/i.exec(from)?.[1];
  if (relay) return relay.replace(/_/g, '.').slice(0, 160);
  const name = from.replace(/<[^>]*>/, '').replace(/["']/g, '').trim();
  return (name && !name.includes('@') ? name : /@([\w.-]+)/.exec(from)?.[1] ?? name).slice(0, 160);
}

export function parseExpense(body: unknown): ExpenseInput | null {
  const b = (body ?? {}) as Record<string, unknown>;
  const str = (k: string) => (typeof b[k] === 'string' ? (b[k] as string) : '');
  const vendor = vendorName(str('from'));
  const date = str('date').slice(0, 10);
  const base64 = str('base64');
  if (!str('key') || str('key').length > 200 || !vendor || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || !MIMES.has(str('mime'))) return null;
  if (!base64 || base64.length > Math.ceil(EXPENSE_MAX_BYTES / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return null;
  const found = findAmount(`${str('subject')}\n${str('text').slice(0, 20_000)}`);
  return { key: str('key'), vendor, subject: str('subject').slice(0, 300), date, mime: str('mime'), fileName: str('fileName').slice(0, 200) || 'חשבונית', base64, amountAgorot: found?.amountAgorot ?? null, currency: found?.currency ?? 'ILS' };
}
