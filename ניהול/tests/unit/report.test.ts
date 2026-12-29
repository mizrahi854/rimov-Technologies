import { expect, it } from 'vitest';
import { monthly, topVendors } from '@/lib/crm/report';
import type { Expense } from '@/lib/crm/types';

const x = (vendor: string, issuedOn: string, amountAgorot: number, over: Partial<Expense> = {}): Expense =>
  ({ id: issuedOn + vendor, vendor, issuedOn, amountAgorot, subject: null, currency: 'ILS', status: 'approved', category: 'other', fileName: null, hasFile: false, files: [], ...over });

it('counts approved shekel expenses of the year beside the money received', () => {
  const list = [x('A', '2026-03-05', 5900), x('A', '2026-03-20', 100), x('B', '2026-12-01', 900), x('B', '2025-12-01', 7),
    x('C', '2026-03-01', 50, { status: 'pending' }), x('D', '2026-03-01', 50, { currency: 'USD' })];
  const rows = monthly(2026, [{ month: '2026-03', receivedAgorot: 10000 }], list);
  expect(rows[2]).toEqual({ income: 10000, out: 6000 });
  expect(rows[11]).toEqual({ income: 0, out: 900 });
  expect(topVendors(2026, list)).toEqual([{ name: 'A', total: 6000 }, { name: 'B', total: 900 }]);
});
