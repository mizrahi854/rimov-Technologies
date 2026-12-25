import snapshot from '../data/work-snapshot.json'

/**
 * Single place for business details. Leave a value empty until it is real —
 * the UI hides anything that is not configured instead of inventing it.
 * Confirmed by the owner on 2026-12-16 (see site/compliance/PROJECT.md).
 */
type Contact = Partial<Record<'phone' | 'whatsapp' | 'email' | 'instagram' | 'tiktok' | 'facebook' | 'linkedin' | 'googleReview', unknown>>
export const site = {
  name: 'RIMOV Technologies',
  /** The Hebrew name: what people in Israel type, and the main name in the structured data. */
  nameHe: 'רימוב טכנולוגיה',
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

const OWN = { phone: site.phone, whatsapp: site.whatsapp, email: site.email, googleReview: site.googleReview, social: { ...site.social } }
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const link = (v: unknown, d: string) => (/^https:\/\/[^\s"'<>]+$/.test(str(v)) ? str(v) : d)
/** Contact details published in ניהול האתר → פרטי קשר. Anything missing or malformed keeps the value written above. */
export function applyContact(raw: unknown) {
  const c = (raw && typeof raw === 'object' ? raw : {}) as Contact
  site.phone = /^0[\d-]{8,11}$/.test(str(c.phone)) ? str(c.phone) : OWN.phone
  const wa = str(c.whatsapp).replace(/\D/g, '').replace(/^972/, '').replace(/^0/, '')
  site.whatsapp = wa.length >= 8 && wa.length <= 10 ? `https://wa.me/972${wa}` : OWN.whatsapp
  site.email = /^[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]{2,}$/.test(str(c.email)) ? str(c.email) : OWN.email
  site.googleReview = link(c.googleReview, OWN.googleReview)
  for (const k of ['instagram', 'tiktok', 'facebook', 'linkedin'] as const) site.social[k] = link(c[k], OWN.social[k])
}
applyContact((snapshot as { copy?: { contact?: unknown } }).copy?.contact)
