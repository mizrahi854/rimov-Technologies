import { expect, it } from 'vitest';
import { chatLink, fullPhone, isToday, localPhone, NO_FILTERS, pick, results, type Prospect, letter, offerFor } from '@/lib/crm/outreach';

const p = (x: Partial<Prospect>): Prospect => ({ id: x.name!, name: 'א', phone: '0501234567', kind: 'business', category: null, city: null, website: null, issue: null, note: null,
  message: '', status: 'ready', reply: null, sentAt: null, repliedAt: null, leadId: null, leadStatus: null, clientId: null, createdAt: '2026-12-26T10:00:00Z', ...x });
const list = [p({ name: 'בית קפה', city: 'חיפה', category: 'אוכל' }), p({ name: 'אופניים', phone: '+972 52-765 4321', createdAt: '2026-12-27T10:00:00Z' }), p({ name: 'גלריה', city: 'אילת', status: 'sent', kind: 'partner', sentAt: '2026-12-26T22:30:00Z' })];
const names = (f: object) => pick(list, { ...NO_FILTERS, ...f }).map((x) => x.name);

it('filters and sorts', () => {
  expect(names({})).toEqual(['אופניים', 'בית קפה']);
  expect(names({ status: 'all', sort: 'city' })).toEqual(['גלריה', 'בית קפה', 'אופניים']);
  expect(names({ status: 'all', sort: 'sent' })[0]).toBe('גלריה');
  expect(names({ q: '052-7654' })).toEqual(['אופניים']);
  expect(names({ status: 'all', kind: 'partner' })).toEqual(['גלריה']);
  expect(names({ category: 'אוכל', city: 'אילת' })).toEqual([]);
});
it('opens the right chat with the exact text', () => {
  const text = 'היי & שלום\n\nיש 100%?';
  const web = new URL(chatLink('050-123 4567', text, true)!);
  expect([web.host, web.searchParams.get('phone'), web.searchParams.get('text')]).toEqual(['web.whatsapp.com', '972501234567', text]);
  const app = new URL(chatLink('00972501234567', text, false)!);
  expect([app.host, app.pathname, app.searchParams.get('text')]).toEqual(['wa.me', '/972501234567', text]);
  expect(chatLink('0501234567', '  ', false)).toBe('https://wa.me/972501234567');
  expect(chatLink('123', text, true)).toBeNull();
});
it('counts days in Israel time', () => {
  expect(isToday('2026-12-26T22:30:00Z', new Date('2026-12-27T08:00:00Z'))).toBe(true);
  expect(isToday('2026-12-26T21:30:00Z', new Date('2026-12-27T08:00:00Z'))).toBe(false);
});
it('sums up what came of the messages', () => {
  const s = '2026-12-20T10:00:00Z';
  const r = results([p({ name: 'א', sentAt: s, status: 'sent' }), p({ name: 'ב', category: 'אוכל', sentAt: s, repliedAt: s, status: 'replied', leadId: 'l', leadStatus: 'won' }), p({ name: 'ג' })], new Date('2026-12-26T10:00:00Z'));
  expect(r.steps.map((x) => x.n)).toEqual([2, 1, 1, 1]);
  expect(r.groups[0]).toEqual({ name: 'אוכל', sent: 1, replied: 1 });
  expect(r.waiting.map((x) => x.name)).toEqual(['א']);
});
it('knows a whole number in any format', () => {
  expect(['0501234567', '+972 50-123 4567', '00972501234567', '04-6930000'].every(fullPhone)).toBe(true);
  expect(['050123456', '05012345678', ''].some(fullPhone)).toBe(false);
  expect(localPhone('+972 50-123 4567')).toBe('0501234567');
});
it('writes the message for the kind of business', () => {
  expect(['אירוח', 'אירוח חלבי', 'קייטרינג', 'אופניים', 'אינסטלציה', 'מורה נהיגה', 'עורך דין', 'פילאטיס', 'תקליטן'].map(offerFor)).toEqual(['stay', 'food', 'food', 'shop', 'work', 'teach', 'pro', 'care', 'fun']);
  const m = letter('shop');
  expect(m).toContain('חוויית הקנייה');
  expect(m.endsWith('https://rimov-technologies.com')).toBe(true);
  expect(m.length).toBeLessThan(900);
});
