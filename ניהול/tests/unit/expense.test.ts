import { describe, expect, it } from 'vitest';
import { findAmount, parseExpense, vendorName } from '@/lib/crm/expense';

describe('expense from a mail', () => {
  it('reads the total, not the first or biggest number around', () => {
    expect(findAmount('מחיר ₪100.00\nסה"כ לתשלום: ₪1,170.50 ומספר 2026')).toEqual({ amountAgorot: 117050, currency: 'ILS' });
    expect(findAmount('Amount paid $20.00')).toEqual({ amountAgorot: 2000, currency: 'USD' });
    expect(findAmount('45 ש"ח')).toEqual({ amountAgorot: 4500, currency: 'ILS' });
    expect(findAmount('invoice 2026 number 55')).toBeNull();
  });
  it('names the vendor', () => {
    expect(vendorName('"Acme Ltd" <billing@acme.test>')).toBe('Acme Ltd');
    expect(vendorName('billing@acme.test')).toBe('acme.test');
  });
  it('refuses what is not an attachment it can keep', () => {
    const ok = { key: 'a:0', from: 'Acme <a@acme.test>', subject: 'קבלה', date: '2026-12-01', mime: 'application/pdf', base64: 'JVBERi0=', fileName: 'a.pdf' };
    expect(parseExpense(ok)).toMatchObject({ vendor: 'Acme', amountAgorot: null, currency: 'ILS' });
    expect(parseExpense({ ...ok, mime: 'text/html' })).toBeNull();
    expect(parseExpense({ ...ok, base64: '<svg>' })).toBeNull();
    expect(parseExpense({ ...ok, date: '2026-13-45' })).toBeNull();
    expect(parseExpense(null)).toBeNull();
  });
});
