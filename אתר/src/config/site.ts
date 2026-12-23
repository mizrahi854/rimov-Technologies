/**
 * Single place for business details. Leave a value empty until it is real —
 * the UI hides anything that is not configured instead of inventing it.
 * Confirmed by the owner on 2026-12-16 (see site/compliance/PROJECT.md).
 */
export const site = {
  name: 'RIMOV Technologies',
  /** The Hebrew name: what people in Israel type, and the main name in the structured data. */
  nameHe: 'רימוב טכנולוגיות',
  url: 'https://rimov-technologies.com',
  /** Lead form → /api/lead (Vercel function) → Supabase RPC site_public_lead → CRM "leads" screen. */
  contactEndpoint: import.meta.env?.VITE_CONTACT_ENDPOINT ?? '/api/lead',
  phone: '050-512-0820',
  /** Public contact e-mail (customer, privacy and accessibility). Set VITE_CONTACT_EMAIL in Vercel; empty = hidden. */
  email: import.meta.env?.VITE_CONTACT_EMAIL ?? '',
  whatsapp: 'https://wa.me/972505120820',
  /** The official Google review link of the business profile (owner, 2026-12-22). */
  googleReview: 'https://g.page/r/CR0BTCAWAbttEBM/review',
  /** Privacy + accessibility contact (same person, owner's decision). */
  contactPerson: { name: 'ינאי', role: 'מנכ"ל ומייסד' },
  /** Owner is not a registered business yet: no business number and no public address are published. */
  legal: { businessNumber: '', address: '' },
  social: {
    facebook: '',
    instagram: 'https://www.instagram.com/rimov.technologies/',
    tiktok: 'https://www.tiktok.com/@rimov.technologies',
    linkedin: '',
  },
}
