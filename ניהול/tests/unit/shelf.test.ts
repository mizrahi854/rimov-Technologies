import { expect, it } from 'vitest';
import { gmailScript } from '@/lib/crm/gmail-script';
import { vendorName } from '@/lib/crm/expense';
import { categoriesOf, daysTo, searchShelf, webAddress } from '@/lib/crm/shelf';

const x = (title: string, category: string, note: string | null = null) => ({ title, category, note, url: null, file: null });

it('orders categories, searches every field and completes an address', () => {
  expect(categoriesOf('doc', [x('א', 'שלי'), x('ב', 'טקסטים')]).at(-1)).toBe('שלי');
  expect(searchShelf([x('rimov.com', 'דומיינים'), x('ב', 'טקסטים', 'נוסח פתיחה')], 'פתיחה נוסח').map((i) => i.title)).toEqual(['ב']);
  expect(webAddress('rimov.co.il')).toBe('https://rimov.co.il');
  expect(webAddress('javascript:alert(1)')).toBeNull();
  expect(webAddress('סתם טקסט')).toBeNull();
  expect(daysTo('2027-01-02', '2026-12-28')).toBe(5);
});
it('reads the shop behind an Apple hidden address', () => {
  expect(vendorName('no-reply_at_ksp_co_il_abcd1234_ef567890@privaterelay.appleid.com')).toBe('ksp.co.il');
});

/** The script runs against a small copy of Gmail. */
const play = (mails: { id: string; subject: string; files?: string[]; broken?: boolean }[], status = 201) => {
  const sent: { key: string; mime: string }[] = []; const props = new Map<string, string>(); let last = '';
  const blob = (mime: string, name = '') => ({ getContentType: () => mime, getSize: () => 10, getName: () => name, getBytes: () => [1, 2], getAs: (m: string) => blob(m) });
  const msg = (m: (typeof mails)[number]) => ({ getId: () => m.id, getSubject: () => m.subject, getFrom: () => 'A <a@a.test>', getDate: () => new Date(), getPlainBody: () => '', getBody: () => { if (m.broken) throw new Error('x'); return '<p>1</p>'; }, getAttachments: () => (m.files ?? []).map((f) => blob('application/pdf', f)) });
  const run = new Function('PropertiesService', 'GmailApp', 'UrlFetchApp', 'Utilities', 'Logger', `${gmailScript('https://x.test', 't')}\nreturn sync;`)(
    { getScriptProperties: () => ({ getProperty: (k: string) => props.get(k) ?? null, setProperty: (k: string, v: string) => props.set(k, v) }) },
    { search: (q: string, from: number) => { last = q; return from ? [] : mails.map((m) => ({ getMessages: () => [msg(m)] })); } },
    { fetch: (_: string, o: { payload: string }) => { sent.push(JSON.parse(o.payload)); return { getResponseCode: () => status }; } },
    { newBlob: () => blob('text/html'), formatDate: () => '2026-12-01', base64Encode: () => 'AQI=' }, { log: () => {} });
  return { run, sent, props, query: () => last };
};
it('the Gmail script sends files, turns a mail without a file into a PDF, once each', () => {
  const g = play([{ id: 'a', subject: 'invoice', files: ['1.pdf', '2.pdf'] }, { id: 'b', subject: 'Payment successful' }, { id: 'c', subject: 'הקבלה שלך מ-Apple' }, { id: 'd', subject: 'שלום' }]);
  g.run(); g.run();
  expect(g.sent.map((s) => s.key)).toEqual(['a:0', 'a:1', 'b:mail', 'c:mail']);
  expect(g.query()).toContain('newer_than:14d');
});
it('the Gmail script tries again what was not accepted, and looks back a year until it is', () => {
  const g = play([{ id: 'a', subject: 'invoice', files: ['1.pdf'] }], 503);
  g.run(); g.run();
  expect(g.sent).toHaveLength(2);
  expect(g.query()).toContain('newer_than:365d');
});
