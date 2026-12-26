import type { CrmLead } from '@/lib/crm/flow';
import { packTitle } from '@/lib/crm/quote';

/** The number printed on the quote. */
export const quoteNumber = (token: string) => `RQ-${token.slice(0, 6).toUpperCase()}`;

/** Every word must be found somewhere: the customer, the phone, the quote's title, its plans or its number. Newest first. */
export function searchQuotes(leads: CrmLead[], words: string) {
  const want = words.toLowerCase().split(/\s+/).filter(Boolean);
  return leads.filter((l) => {
    const q = l.quote;
    if (!q) return false;
    const text = [q.data.to, l.businessName, l.contactName, l.phone, l.phone?.replace(/\D/g, ''), l.email, q.data.title, ...(q.data.packs ?? []).map(packTitle), quoteNumber(q.token)].join(' ').toLowerCase();
    return want.every((w) => text.includes(w));
  }).sort((a, b) => b.quote!.updatedAt.localeCompare(a.quote!.updatedAt));
}
