import { expect, it } from 'vitest';
import { cleanQuote, draftQuote, guessKind, quoteMessage, switchKind, togglePack, totals, type PlanSource, type QuoteData, type QuoteSource } from '@/lib/crm/quote';

const src = (message: string, issue = ''): QuoteSource => ({ lead: { message, businessName: 'מדפים', contactName: null, sourceDetail: 'שיווק בוואטסאפ', needs: [] }, prospect: { issue, reply: null, note: 'סודי' }, quote: null }) as unknown as QuoteSource;

it('writes a draft from the lead, never a price and never an internal note', () => {
  const d = draftQuote(src('אשמח להצעה', 'האתר לא עולה'));
  expect(d).toMatchObject({ kind: 'site', to: 'מדפים', price: null, time: '', payment: '' });
  expect(JSON.stringify(d)).not.toMatch(/סודי|לא עולה/);
  expect([guessKind('שואלים על קטלוג של מוצרים'), guessKind('צריך מערכת CRM'), guessKind('דף נחיתה לקמפיין'), guessKind('')]).toEqual(['shop', 'system', 'landing', 'site']);
});
it('changes the kind without losing what was written', () => {
  const d = { ...draftQuote(src('')), title: 'הכותרת שלי', price: 500000 };
  const n = switchKind(d, 'shop');
  expect(n).toMatchObject({ kind: 'shop', title: 'הכותרת שלי', price: 500000 });
  expect(n.items).toContain('עגלת קניות והזמנה');
  expect(switchKind({ ...d, items: ['רק זה'] }, 'shop').items).toEqual(['רק זה']);
});
it('keeps only valid values', () => {
  const d = cleanQuote({ ...draftQuote(src('')), items: [' א ', '', 'ב'], price: -5, monthly: 1.5, validDays: 0, kind: 'x' } as unknown as QuoteData);
  expect(d).toMatchObject({ items: ['א', 'ב'], price: null, monthly: null, validDays: 30, kind: 'site' });
  expect(quoteMessage(d, 'https://a/b')).toContain('https://a/b');
});

const plan = (key: string): PlanSource => ({ key, name: key.toUpperCase(), model: '', site: ['א', 'ב'], system: ['ג'] });
it('builds a quote from several plans, sums once and monthly apart, and returns to the kind when the last is removed', () => {
  let d = togglePack(draftQuote(src('')), plan('essential'), 'site');
  d = togglePack(d, plan('advanced'), 'system');
  expect(d).toMatchObject({ items: [], gift: false, packs: [{ items: ['א', 'ב'], monthly: false }, { items: ['ג'], monthly: false }] });
  const full = cleanQuote({ ...d, monthly: 100, packs: [{ ...d.packs![0]!, price: 5000 }, { ...d.packs![1]!, price: 300, monthly: true }] });
  expect(full.price).toBe(5000);
  expect(totals(full)).toEqual({ once: 5000, monthly: 400 });
  const none = togglePack(togglePack(full, plan('essential'), 'site'), plan('advanced'), 'system');
  expect(none.packs).toBeUndefined();
  expect(none.items.length).toBeGreaterThan(0);
});

it('offers two plans as a choice without adding them up', () => {
  let d = togglePack(togglePack(draftQuote(src('')), plan('essential'), 'site'), plan('full'), 'site');
  const c = cleanQuote({ ...d, choice: true, pick: 'site:full', packs: d.packs!.map((p, i) => ({ ...p, price: (i + 1) * 1000 })) });
  expect(c).toMatchObject({ choice: true, pick: 'site:full', price: null });
  expect(totals(c)).toEqual({ once: null, monthly: null });
  expect(cleanQuote({ ...c, packs: c.packs!.slice(0, 1) }).choice).toBeUndefined();
});
