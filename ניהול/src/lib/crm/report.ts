import type { Expense, Finance } from './types';

const counted = (year: number, x: Expense) => x.status === 'approved' && x.currency === 'ILS' && x.amountAgorot && x.issuedOn.startsWith(`${year}-`);

/** Twelve months of the year: money received and approved shekel expenses, in agorot. */
export function monthly(year: number, received: Finance['months'], expenses: Expense[]) {
  const rows = Array.from({ length: 12 }, (_, i) => ({ income: received.find((m) => m.month === `${year}-${String(i + 1).padStart(2, '0')}`)?.receivedAgorot ?? 0, out: 0 }));
  for (const x of expenses) if (counted(year, x)) rows[Number(x.issuedOn.slice(5, 7)) - 1]!.out += x.amountAgorot!;
  return rows;
}

export function topVendors(year: number, expenses: Expense[], n = 6) {
  const by = new Map<string, number>();
  for (const x of expenses) if (counted(year, x)) by.set(x.vendor, (by.get(x.vendor) ?? 0) + x.amountAgorot!);
  return [...by].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total).slice(0, n);
}
