import { expect, it } from 'vitest';
import { cleanQuote, draftQuote, guessKind, quoteMessage, switchKind, type QuoteData, type QuoteSource } from '@/lib/crm/quote';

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
