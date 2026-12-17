/**
 * ═══════════════ קטלוג "מערכות שכבר בנינו" (עמוד /systems) ═══════════════
 *
 * זה המקור היחיד לקטלוג. הקטגוריות, סדר התצוגה, התמונות והקישורים נקראים רק מכאן.
 * לאתר אין מסך ניהול או CMS, ולכן מוסיפים מערכת על ידי הוספת אובייקט למערך SYSTEMS_CATALOG.
 *
 * ── איך מוסיפים מערכת אחרי מסירה ──
 * 1. שמים את תמונת השער (ומסכים נוספים אם יש) ב-public/media/systems/
 *    מומלץ: WebP, רוחב 1440–1600px, יחס 16:10. הנתיב בקובץ מתחיל ב-/media/systems/...
 * 2. מעתיקים את הדוגמה שבתחתית הקובץ (EXAMPLE_ENTRY) לתוך SYSTEMS_CATALOG וממלאים.
 * 3. משאירים status: 'draft' עד שהשם, התיאור והתמונה סופיים. 'draft' לא מוצג בעמוד.
 * 4. מעבירים ל-status: 'published' כדי להציג.
 * 5. קישור (link) יוצג רק אם linkApproved: true, כלומר הלקוח אישר להציג אותו בפומבי.
 *
 * ── כללי הצגה ──
 * - כרטיס עם demo: true מסומן "מערכת דמו".
 * - קטגוריה שאין בה אף פריט מפורסם מציגה הדמיית דוגמה מסומנת, לא פרויקט מומצא.
 * - הסדר נקבע לפי order (מספר קטן קודם), ואחריו לפי השם.
 */

export type SystemCategory = 'crm' | 'site-admin'

export const SYSTEM_CATEGORIES: Record<SystemCategory, { title: string; blurb: string }> = {
  crm: {
    title: 'מערכות CRM',
    blurb: 'לידים, תיקי לקוח, משימות ומעקב אחרי הצעות.',
  },
  'site-admin': {
    title: 'מערכות ניהול לאתרים',
    blurb: 'מסך ניהול שבו בעל האתר מעדכן פרויקטים, שירותים, גלריות ותוכן בעצמו.',
  },
}

export type SystemEntry = {
  /** מזהה קבוע באנגלית, בלי רווחים. לא משנים אחרי פרסום. */
  id: string
  category: SystemCategory
  /** שם המערכת או הלקוח, כפי שאושר להצגה */
  name: string
  /** משפט אחד: מה המערכת מנהלת */
  summary: string
  /** תמונת שער: נתיב תחת /public, לדוגמה /media/systems/acme-cover.webp */
  cover: string
  /** טקסט חלופי שמתאר מה רואים בתמונה */
  coverAlt: string
  /** מסכים נוספים (לא חובה) */
  gallery?: { src: string; alt: string }[]
  /** תגיות יכולת קצרות, עד 4 */
  tags: string[]
  /** סדר תצוגה בתוך הקטגוריה */
  order: number
  /** קישור ציבורי לדמו, לאתר או לעמוד פרויקט (לא חובה) */
  link?: { href: string; label: string; kind: 'demo' | 'site' | 'project' }
  /** הלקוח אישר להציג את הקישור. בלי זה הקישור לא מוצג. */
  linkApproved?: boolean
  /** מערכת דמו עם נתוני דוגמה */
  demo?: boolean
  status: 'draft' | 'published'
}

export const SYSTEMS_CATALOG: SystemEntry[] = [
  {
    id: 'lotem-office-demo',
    category: 'crm',
    name: 'מערכת למשרד רואי חשבון',
    summary: 'תיקי לקוחות, מסמכים שמחכים ללקוח, משימות צוות ופעילות אחרונה, במסך אחד.',
    cover: '/media/systems/lotem-office.webp',
    coverAlt: 'מסך הסקירה של מערכת הדמו למשרד רואי חשבון: משימות פתוחות, מסמכים חסרים ופעילות אחרונה',
    tags: ['תיקי לקוח', 'מעקב מסמכים', 'משימות צוות'],
    order: 1,
    link: { href: '/demo', label: 'לפתוח את הדמו', kind: 'demo' },
    linkApproved: true,
    demo: true,
    status: 'published',
  },
]

/** תבנית להעתקה. לא נטענת לעמוד. */
export const EXAMPLE_ENTRY: SystemEntry = {
  id: 'client-name-crm',
  category: 'crm', // או 'site-admin'
  name: 'שם הלקוח או המערכת',
  summary: 'מה המערכת מנהלת, במשפט אחד.',
  cover: '/media/systems/client-name-cover.webp',
  coverAlt: 'מה רואים בתמונה',
  gallery: [{ src: '/media/systems/client-name-2.webp', alt: 'מסך נוסף' }],
  tags: ['לידים', 'הצעות מחיר'],
  order: 10,
  link: { href: 'https://example.co.il', label: 'לאתר הלקוח', kind: 'site' },
  linkApproved: false,
  status: 'draft',
}

/** מה שהעמוד מציג: רק פריטים מפורסמים, ממוינים, מקובצים לפי קטגוריה. */
export function publishedByCategory(list: SystemEntry[] = SYSTEMS_CATALOG) {
  const out: Record<SystemCategory, SystemEntry[]> = { crm: [], 'site-admin': [] }
  list
    .filter((s) => s.status === 'published' && s.name.trim() && s.summary.trim() && s.cover.trim())
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'he'))
    .forEach((s) => out[s.category]?.push(s))
  return out
}

/** קישור מוצג רק אם אושר, ורק אם הוא ציבורי (נתיב פנימי או https). */
export function publicLink(s: SystemEntry) {
  if (!s.link || !s.linkApproved) return null
  const h = s.link.href
  return h.startsWith('/') || h.startsWith('https://') ? s.link : null
}
