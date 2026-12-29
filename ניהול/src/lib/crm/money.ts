import type { Expense, Ledger, LedgerEntry } from './types';

/** Everything the money dashboard shows, computed from the ledger. Agorot and shekels only; each entry is counted once. */
export const CATEGORIES = { site: 'אתרים', system: 'מערכות', care: 'תחזוקה', promo: 'קידום', other: 'אחר' } as const;
export const STATUSES = { expected: 'צפוי', agreed: 'סוכם', received: 'התקבל' } as const;

/** Only approved shekel expenses with a price are documented expenses. */
export const counted = (x: Expense) => x.status === 'approved' && x.currency === 'ILS' && !!x.amountAgorot;

const sum = <T>(list: T[], of: (x: T) => number) => list.reduce((n, x) => n + of(x), 0);
const amount = (e: LedgerEntry) => e.amountAgorot;

export function summary(ledger: Ledger, expenses: Expense[]) {
  const month = ledger.today.slice(0, 7), year = ledger.today.slice(0, 4);
  const [y, m] = month.split('-').map(Number) as [number, number];
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
  const by = (status: LedgerEntry['status'], starts = '') => sum(ledger.entries.filter((e) => e.status === status && (!starts || e.date?.startsWith(starts))), amount);
  const spent = (starts: string) => sum(expenses.filter((x) => counted(x) && x.issuedOn.startsWith(starts)), (x) => x.amountAgorot!);
  const thisMonth = by('received', month), before = by('received', prev), thisYear = by('received', year);
  return {
    total: by('received'), month: thisMonth, year: thisYear, expected: by('expected'), waiting: by('agreed'),
    spentMonth: spent(month), spentYear: spent(year), profitMonth: thisMonth - spent(month), profitYear: thisYear - spent(year),
    recurring: ledger.recurringAgorot,
    /** null when there is nothing to compare with */
    change: before ? Math.round(((thisMonth - before) / before) * 100) : null,
    /** received money with no date yet: in the total, in no month */
    undated: ledger.entries.filter((e) => e.status === 'received' && !e.date).length,
  };
}

export interface Month { received: number; agreed: number; expected: number; out: number; previous: number }
export function months(ledger: Ledger, expenses: Expense[], year: number): Month[] {
  const rows: Month[] = Array.from({ length: 12 }, () => ({ received: 0, agreed: 0, expected: 0, out: 0, previous: 0 }));
  const at = (day: string) => rows[Number(day.slice(5, 7)) - 1]!;
  for (const e of ledger.entries) {
    if (!e.date) continue;
    if (e.date.startsWith(`${year}-`)) at(e.date)[e.status] += e.amountAgorot;
    else if (e.status === 'received' && e.date.startsWith(`${year - 1}-`)) at(e.date).previous += e.amountAgorot;
  }
  for (const x of expenses) if (counted(x) && x.issuedOn.startsWith(`${year}-`)) at(x.issuedOn).out += x.amountAgorot!;
  return rows;
}

/** Received money of one year, grouped and sorted. */
export function split(ledger: Ledger, year: number, key: (e: LedgerEntry) => string) {
  const map = new Map<string, number>();
  for (const e of ledger.entries) if (e.status === 'received' && (e.date?.startsWith(`${year}-`) ?? true)) map.set(key(e), (map.get(key(e)) ?? 0) + e.amountAgorot);
  return [...map].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total);
}

/** Every year that has anything in it, newest first. */
export function years(ledger: Ledger, expenses: Expense[]) {
  const all = new Set([Number(ledger.today.slice(0, 4))]);
  for (const e of ledger.entries) if (e.date) all.add(Number(e.date.slice(0, 4)));
  for (const x of expenses) if (counted(x)) all.add(Number(x.issuedOn.slice(0, 4)));
  return [...all].sort((a, b) => b - a);
}

export function yearTotals(ledger: Ledger, expenses: Expense[]) {
  return years(ledger, expenses).map((year) => {
    const rows = months(ledger, expenses, year);
    return { year, received: sum(rows, (r) => r.received), out: sum(rows, (r) => r.out) };
  });
}
