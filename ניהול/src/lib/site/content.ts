/**
 * What the site admin can edit, described as data: field schemas for page
 * sections, global settings and the collections (projects, services,
 * testimonials, posts). One generic form renders all of them.
 * Starting content is the public site's current copy, so nothing is invented.
 */

export type Field =
  | { key: string; label: string; kind: 'text' | 'textarea' | 'url'; help?: string; max?: number; placeholder?: string }
  | { key: string; label: string; kind: 'media'; accept: 'image' | 'video' | 'any'; help?: string }
  | { key: string; label: string; kind: 'toggle'; help?: string }
  | { key: string; label: string; kind: 'select'; options: { value: string; label: string }[]; help?: string }
  | { key: string; label: string; kind: 'multiselect'; options: { value: string; label: string }[]; help?: string }
  | { key: string; label: string; kind: 'list'; of: Field[]; itemLabel: string; help?: string; max?: number }
  | { key: string; label: string; kind: 'tags'; help?: string; max?: number };

export type Data = Record<string, unknown>;

export interface SectionDef {
  type: string;
  label: string;
  /** Can be moved up/down without breaking the design. */
  movable: boolean;
  /** Can be hidden. */
  hideable: boolean;
  fields: Field[];
}

export interface Section {
  id: string;
  type: string;
  hidden: boolean;
  data: Data;
}

export interface PageDoc {
  title: string;
  path: string;
  /** False for pages that do not exist on the site yet. */
  live: boolean;
  seo: { title: string; description: string; ogImage: string };
  sections: Section[];
}

const cta = (prefix = 'cta'): Field[] => [
  { key: `${prefix}Label`, label: 'טקסט הכפתור', kind: 'text', max: 40 },
  { key: `${prefix}Href`, label: 'קישור הכפתור', kind: 'url', placeholder: '/systems#contact' },
];

export const SEO_FIELDS: Field[] = [
  { key: 'title', label: 'כותרת בגוגל', kind: 'text', max: 70, help: 'עד 60 תווים מוצגים בתוצאות החיפוש.' },
  { key: 'description', label: 'תיאור בגוגל', kind: 'textarea', max: 200, help: 'עד 155 תווים מוצגים.' },
  { key: 'ogImage', label: 'תמונה לשיתוף בוואטסאפ ובפייסבוק', kind: 'media', accept: 'image', help: 'מומלץ 1200×630.' },
];

export const SECTIONS: Record<string, SectionDef> = {
  hero: {
    type: 'hero',
    label: 'פתיחה',
    movable: false,
    hideable: false,
    fields: [
      { key: 'title', label: 'כותרת', kind: 'text', max: 90 },
      { key: 'title2', label: 'שורה שנייה בכותרת', kind: 'text', max: 90 },
      { key: 'subtitle', label: 'משפט מתחת לכותרת', kind: 'textarea', max: 240 },
      ...cta(),
      { key: 'media', label: 'תמונה או סרטון', kind: 'media', accept: 'any' },
    ],
  },
  text: {
    type: 'text',
    label: 'טקסט וכפתור',
    movable: true,
    hideable: true,
    fields: [
      { key: 'kicker', label: 'כותרת קטנה', kind: 'text', max: 40 },
      { key: 'title', label: 'כותרת', kind: 'text', max: 120 },
      { key: 'body', label: 'טקסט', kind: 'textarea', max: 1200 },
      ...cta(),
      { key: 'media', label: 'תמונה או סרטון', kind: 'media', accept: 'any' },
    ],
  },
  steps: {
    type: 'steps',
    label: 'שלבים',
    movable: true,
    hideable: true,
    fields: [
      { key: 'title', label: 'כותרת', kind: 'text', max: 80 },
      {
        key: 'items',
        label: 'שלבים',
        kind: 'list',
        itemLabel: 'שלב',
        max: 8,
        of: [
          { key: 'title', label: 'שם השלב', kind: 'text', max: 40 },
          { key: 'body', label: 'הסבר', kind: 'textarea', max: 600 },
        ],
      },
    ],
  },
  features: {
    type: 'features',
    label: 'רשימת יתרונות',
    movable: true,
    hideable: true,
    fields: [
      { key: 'title', label: 'כותרת', kind: 'text', max: 80 },
      {
        key: 'items',
        label: 'פריטים',
        kind: 'list',
        itemLabel: 'פריט',
        max: 10,
        of: [
          { key: 'title', label: 'כותרת', kind: 'text', max: 60 },
          { key: 'body', label: 'הסבר', kind: 'textarea', max: 300 },
        ],
      },
    ],
  },
  collection: {
    type: 'collection',
    label: 'תצוגת פריטים',
    movable: true,
    hideable: true,
    fields: [
      { key: 'title', label: 'כותרת', kind: 'text', max: 80 },
      { key: 'intro', label: 'פתיח', kind: 'textarea', max: 300 },
      ...cta(),
    ],
  },
  contact: {
    type: 'contact',
    label: 'טופס יצירת קשר',
    movable: false,
    hideable: false,
    fields: [
      { key: 'title', label: 'כותרת', kind: 'text', max: 80 },
      { key: 'body', label: 'טקסט', kind: 'textarea', max: 400 },
      { key: 'messageLabel', label: 'תווית שדה ההודעה', kind: 'text', max: 60 },
      { key: 'button', label: 'טקסט כפתור השליחה', kind: 'text', max: 30 },
      { key: 'success', label: 'הודעה אחרי שליחה', kind: 'textarea', max: 300 },
    ],
  },
};

const sec = (id: string, type: string, data: Data, hidden = false): Section => ({ id, type, hidden, data });
const seo = (title: string, description: string) => ({ title, description, ogImage: '' });

export const PAGE_KEYS = ['page:home', 'page:systems', 'page:websites', 'page:ecommerce', 'page:about', 'page:contact'] as const;

export const DEFAULT_PAGES: Record<(typeof PAGE_KEYS)[number], PageDoc> = {
  'page:home': {
    title: 'דף הבית',
    path: '/',
    live: true,
    seo: seo('RIMOV Technologies · אתרים ומערכות לעסקים', 'עיצוב ופיתוח אתרים, חנויות ומערכות בהתאמה לעסק שלכם.'),
    sections: [
      sec('hero', 'hero', {
        title: 'אתרים שחושבים קדימה.',
        title2: 'מערכות שעובדות בשבילכם.',
        subtitle: 'עיצוב ופיתוח אתרים, חנויות ומערכות בהתאמה לעסק שלכם.',
        ctaLabel: 'בואו נדבר',
        ctaHref: '#contact',
        media: '',
      }),
      sec('about', 'text', { kicker: 'מי אנחנו', title: 'מאחורי כל מסך יש עסק שרוצה להתקדם.', body: '', ctaLabel: 'בואו להכיר אותנו', ctaHref: '/#about', media: '' }),
      sec('services', 'collection', { title: 'מה אנחנו בונים', intro: '', ctaLabel: '', ctaHref: '' }),
      sec('work', 'collection', { title: 'עבודות נבחרות', intro: '', ctaLabel: 'לכל העבודות', ctaHref: '/work' }),
      sec('process', 'steps', {
        title: 'תהליך העבודה',
        items: [
          { title: 'אפיון', body: 'אפיון חוויית משתמש הוא חלק בלתי נפרד מתהליך היצירה של כל ממשק דיגיטלי.' },
          { title: 'מחקר', body: 'המחקר נועד לוודא שהמוצר מפותח בצורה נכונה ולקהל היעד הנכון.' },
          { title: 'בניית אב טיפוס', body: 'סקירה ויזואלית של האתר לפני שלב הפיתוח, שמאפשרת קבלת פידבק ממשתמשים.' },
          { title: 'בדיקות שמישות', body: 'בונים תסריטי שימוש ומפגישים את הממשק עם משתמשים שמייצגים את קהל היעד.' },
        ],
      }),
      sec('reasons', 'features', { title: 'למה לעבוד איתנו', items: [] }),
      sec('contact', 'contact', {
        title: 'יש לכם הרבה מידע להנגיש?',
        body: 'ספרו לי מה יש לכם, ונהפוך את זה לאתר מסודר שקל לנהל לבד.',
        messageLabel: 'מה יש לכם (לא חובה)',
        button: 'שליחה',
        success: 'קיבלנו את הפנייה ונחזור אליכם בהקדם.',
      }),
    ],
  },
  'page:systems': {
    title: 'מערכות',
    path: '/systems',
    live: true,
    seo: seo('מערכות CRM וניהול לעסקים · RIMOV', 'מערכות ניהול בהתאמה לעסק: פניות, לקוחות, משימות ומעקב.'),
    sections: [
      sec('hero', 'hero', {
        title: 'מישהו בצוות מקבל אחריות, הצעת המחיר נשלחת',
        title2: 'ואתם יודעים בדיוק מה הצעד הבא',
        subtitle: '',
        ctaLabel: 'לקביעת שיחת אפיון',
        ctaHref: '#contact',
        media: '',
      }),
      sec('catalog', 'collection', { title: 'מערכות שכבר בנינו', intro: '', ctaLabel: '', ctaHref: '' }),
      sec('closing', 'text', {
        kicker: '',
        title: 'ספרו לנו מה אתם רוצים לנהל טוב יותר',
        body: 'שיחת אפיון קצרה: מה קורה היום, איפה זה נתקע ואיך מערכת יכולה לעזור.',
        ctaLabel: 'לקביעת שיחת אפיון',
        ctaHref: '#contact',
        media: '',
      }),
    ],
  },
  'page:websites': {
    title: 'אתרים',
    path: '/websites',
    live: true,
    seo: seo('בניית אתרים לעסקים · RIMOV', 'אתרי תדמית, דפי נחיתה ואתרי שירותים שמעוצבים סביב המותג שלכם.'),
    sections: [
      sec('hero', 'hero', {
        title: 'אתר שמציג את העסק שלכם כמו שמגיע לו.',
        title2: '',
        subtitle: 'אתרי תדמית, דפי נחיתה ואתרי שירותים שמעוצבים סביב המותג שלכם ובנויים כדי שלקוחות יבינו מהר מה אתם עושים.',
        ctaLabel: 'לעבודות לדוגמה',
        ctaHref: '/work',
        media: '',
      }),
    ],
  },
  'page:ecommerce': {
    title: 'חנויות',
    path: '/ecommerce',
    live: true,
    seo: seo('בניית חנויות אונליין · RIMOV', 'חנויות אונליין שנעים לגלוש בהן ופשוט לקנות בהן.'),
    sections: [
      sec('hero', 'hero', {
        title: 'חנות שמחברת בין חוויית קנייה למכירה פשוטה.',
        title2: '',
        subtitle: 'חנויות אונליין שנעים לגלוש בהן ופשוט לקנות בהן, עם ממשק ניהול שמאפשר לכם להתמקד במכירה.',
        ctaLabel: '',
        ctaHref: '',
        media: '',
      }),
    ],
  },
  'page:about': {
    title: 'אודות',
    path: '/about',
    live: false,
    seo: seo('אודות RIMOV Technologies', ''),
    sections: [
      sec('hero', 'hero', { title: 'מאחורי כל מסך יש עסק שרוצה להתקדם.', title2: '', subtitle: '', ctaLabel: '', ctaHref: '', media: '' }),
      sec('story', 'text', { kicker: 'מי אנחנו', title: '', body: '', ctaLabel: '', ctaHref: '', media: '' }),
    ],
  },
  'page:contact': {
    title: 'יצירת קשר',
    path: '/#contact',
    live: true,
    seo: seo('יצירת קשר · RIMOV', ''),
    sections: [
      sec('contact', 'contact', {
        title: 'יש לכם הרבה מידע להנגיש?',
        body: 'ספרו לי מה יש לכם, ונהפוך את זה לאתר מסודר שקל לנהל לבד.',
        messageLabel: 'מה יש לכם (לא חובה)',
        button: 'שליחה',
        success: 'קיבלנו את הפנייה ונחזור אליכם בהקדם.',
      }),
    ],
  },
};

// ───────────────────────── Globals ─────────────────────────

export const SETTINGS_FIELDS: Field[] = [
  { key: 'name', label: 'שם העסק', kind: 'text', max: 80 },
  { key: 'phone', label: 'טלפון', kind: 'text', max: 30, help: 'שדה ריק לא מוצג באתר.' },
  { key: 'email', label: 'מייל', kind: 'text', max: 120 },
  { key: 'whatsapp', label: 'מספר וואטסאפ', kind: 'text', max: 30, help: 'בפורמט בינלאומי, למשל 972501234567.' },
  { key: 'address', label: 'כתובת', kind: 'text', max: 160 },
  { key: 'hours', label: 'שעות פעילות', kind: 'text', max: 120 },
  { key: 'facebook', label: 'פייסבוק', kind: 'url' },
  { key: 'instagram', label: 'אינסטגרם', kind: 'url' },
  { key: 'linkedin', label: 'לינקדאין', kind: 'url' },
  { key: 'tiktok', label: 'טיקטוק', kind: 'url' },
];

export const NAV_FIELDS: Field[] = [
  {
    key: 'items',
    label: 'קישורים בתפריט',
    kind: 'list',
    itemLabel: 'קישור',
    max: 10,
    of: [
      { key: 'label', label: 'טקסט', kind: 'text', max: 30 },
      { key: 'href', label: 'כתובת', kind: 'url' },
      { key: 'hidden', label: 'מוסתר', kind: 'toggle' },
    ],
  },
  ...cta(),
];

export const FOOTER_FIELDS: Field[] = [
  { key: 'tagline', label: 'משפט בפוטר', kind: 'textarea', max: 200 },
  {
    key: 'links',
    label: 'קישורים בפוטר',
    kind: 'list',
    itemLabel: 'קישור',
    max: 16,
    of: [
      { key: 'label', label: 'טקסט', kind: 'text', max: 40 },
      { key: 'href', label: 'כתובת', kind: 'url' },
    ],
  },
  { key: 'legal', label: 'שורת זכויות', kind: 'text', max: 120 },
];

export const REDIRECT_FIELDS: Field[] = [
  {
    key: 'items',
    label: 'הפניות',
    kind: 'list',
    itemLabel: 'הפניה',
    max: 200,
    help: 'כשכתובת של עמוד משתנה, הפנו מהכתובת הישנה לחדשה כדי לא לאבד מבקרים מגוגל.',
    of: [
      { key: 'from', label: 'מכתובת', kind: 'url', placeholder: '/old-page' },
      { key: 'to', label: 'לכתובת', kind: 'url', placeholder: '/new-page' },
      { key: 'permanent', label: 'הפניה קבועה (301)', kind: 'toggle' },
    ],
  },
];

export const BLOG_FIELDS: Field[] = [
  { key: 'enabled', label: 'אזור המאמרים פעיל באתר', kind: 'toggle', help: 'כבוי עד שהבלוג עולה.' },
  { key: 'title', label: 'כותרת אזור המאמרים', kind: 'text', max: 60 },
  { key: 'categories', label: 'קטגוריות', kind: 'tags', max: 20 },
];

export const GLOBAL_DOCS = {
  settings: { title: 'פרטי העסק ורשתות', fields: SETTINGS_FIELDS },
  nav: { title: 'תפריט עליון', fields: NAV_FIELDS },
  footer: { title: 'פוטר', fields: FOOTER_FIELDS },
  redirects: { title: 'הפניות כתובות', fields: REDIRECT_FIELDS },
  blog: { title: 'הגדרות מאמרים', fields: BLOG_FIELDS },
} as const;

export const DEFAULT_GLOBALS: Record<keyof typeof GLOBAL_DOCS, Data> = {
  settings: { title: 'פרטי העסק ורשתות', name: 'RIMOV Technologies', phone: '', email: '', whatsapp: '', address: '', hours: '', facebook: '', instagram: '', linkedin: '', tiktok: '' },
  nav: {
    title: 'תפריט עליון',
    items: [
      { label: 'מערכות', href: '/systems', hidden: false },
      { label: 'אתרים', href: '/websites', hidden: false },
      { label: 'חנויות', href: '/ecommerce', hidden: false },
      { label: 'עבודות', href: '/work', hidden: false },
    ],
    ctaLabel: 'בואו נדבר',
    ctaHref: '#contact',
  },
  footer: { title: 'פוטר', tagline: 'אתרים מסודרים, מערכות שעובדות.', links: [], legal: '© RIMOV Technologies' },
  redirects: { title: 'הפניות כתובות', items: [] },
  blog: { title: 'הגדרות מאמרים', enabled: false, categories: [] },
};

// ───────────────────────── Collections ─────────────────────────

export type ItemType = 'project' | 'service' | 'testimonial' | 'post';

export const PLACEMENTS = [
  { value: 'home', label: 'דף הבית' },
  { value: 'systems', label: 'מערכות' },
  { value: 'websites', label: 'אתרים' },
  { value: 'ecommerce', label: 'חנויות' },
  { value: 'services', label: 'עמודי שירות' },
];

export function collectionFields(type: ItemType, ctx: { templates: { value: string; label: string }[]; projects: { value: string; label: string }[]; categories: string[] }): Field[] {
  switch (type) {
    case 'project':
      return [
        { key: 'title', label: 'שם הפרויקט', kind: 'text', max: 80 },
        { key: 'client', label: 'לקוח', kind: 'text', max: 80 },
        { key: 'field', label: 'תחום', kind: 'text', max: 80, placeholder: 'למשל: אתר לחברת הנדסה' },
        { key: 'year', label: 'שנה', kind: 'text', max: 4, placeholder: '2026' },
        { key: 'shots', label: 'תמונות לכרטיס בדף הבית', kind: 'list', itemLabel: 'תמונה', max: 3, help: 'עד 3 תמונות. אפשר ליצור אותן מהאתר עצמו בכפתור "יצירת הדמיות".', of: [
          { key: 'src', label: 'קובץ', kind: 'media', accept: 'image' },
        ] },
        { key: 'cover', label: 'תמונת קאבר', kind: 'media', accept: 'image' },
        { key: 'summary', label: 'תיאור', kind: 'textarea', max: 800 },
        { key: 'lead', label: 'דף הפרויקט: משפט פתיחה', kind: 'textarea', max: 240, help: 'ריק: נשאר המשפט שבאתר היום.' },
        { key: 'about', label: 'דף הפרויקט: על הפרויקט', kind: 'textarea', max: 2000, help: 'כל שורה היא פסקה. ריק: נשאר הטקסט שבאתר היום.' },
        { key: 'cards', label: 'דף הפרויקט: שלוש התמונות למעלה', kind: 'list', itemLabel: 'תמונה', max: 3, help: 'תמונות לאורך. מוחלפות רק כשבוחרים שלוש.', of: [
          { key: 'src', label: 'קובץ', kind: 'media', accept: 'image' },
        ] },
        { key: 'built', label: 'מה בנינו בפועל', kind: 'tags', max: 10 },
        { key: 'gallery', label: 'גלריה', help: 'מוצגת בדף הפרויקט, מתחת לטקסט.', kind: 'list', itemLabel: 'תמונה', max: 20, of: [
          { key: 'src', label: 'קובץ', kind: 'media', accept: 'image' },
          { key: 'caption', label: 'כיתוב', kind: 'text', max: 120 },
        ] },
        { key: 'video', label: 'סרטון', kind: 'media', accept: 'video' },
        { key: 'url', label: 'קישור לאתר', kind: 'url' },
      ];
    case 'service':
      return [
        { key: 'title', label: 'שם השירות', kind: 'text', max: 60 },
        { key: 'slug', label: 'כתובת העמוד', kind: 'text', max: 60, placeholder: 'crm-systems' },
        { key: 'summary', label: 'משפט קצר', kind: 'textarea', max: 240 },
        { key: 'body', label: 'תיאור מלא', kind: 'textarea', max: 3000 },
        { key: 'image', label: 'תמונה', kind: 'media', accept: 'image' },
        { key: 'demoTemplate', label: 'הדמיה קשורה', kind: 'select', options: [{ value: '', label: 'בלי הדמיה' }, ...ctx.templates] },
        { key: 'ctaLabel', label: 'טקסט כפתור הפנייה', kind: 'text', max: 40 },
      ];
    case 'testimonial':
      return [
        { key: 'name', label: 'שם', kind: 'text', max: 60 },
        { key: 'role', label: 'תפקיד ועסק', kind: 'text', max: 80 },
        { key: 'quote', label: 'ציטוט', kind: 'textarea', max: 600, help: 'רק ציטוט אמיתי שקיבלתם אישור לפרסם.' },
        { key: 'photo', label: 'תמונה (לא חובה)', kind: 'media', accept: 'image' },
        { key: 'project', label: 'פרויקט קשור', kind: 'select', options: [{ value: '', label: 'ללא' }, ...ctx.projects] },
        { key: 'placements', label: 'איפה להציג', kind: 'multiselect', options: PLACEMENTS },
      ];
    case 'post':
      return [
        { key: 'title', label: 'כותרת', kind: 'text', max: 120 },
        { key: 'slug', label: 'כתובת', kind: 'text', max: 80 },
        { key: 'category', label: 'קטגוריה', kind: 'select', options: [{ value: '', label: 'ללא' }, ...ctx.categories.map((c) => ({ value: c, label: c }))] },
        { key: 'cover', label: 'תמונת שער', kind: 'media', accept: 'image' },
        { key: 'excerpt', label: 'תקציר', kind: 'textarea', max: 300 },
        { key: 'body', label: 'גוף המאמר', kind: 'textarea', max: 20000 },
        { key: 'date', label: 'תאריך פרסום', kind: 'text', max: 10, placeholder: '2026-11-20' },
      ];
  }
}

export const COLLECTIONS: Record<ItemType, { title: string; single: string; titleKey: string; featuredLabel?: string }> = {
  project: { title: 'פרויקטים', single: 'פרויקט', titleKey: 'title', featuredLabel: 'בדף הבית' },
  service: { title: 'שירותים', single: 'שירות', titleKey: 'title' },
  testimonial: { title: 'המלצות', single: 'המלצה', titleKey: 'name' },
  post: { title: 'מאמרים', single: 'מאמר', titleKey: 'title' },
};

export const SEED_ITEMS: { type: ItemType; data: Data; live: boolean; sort: number; featured: boolean }[] = [
  {
    type: 'project',
    live: true,
    sort: 0,
    featured: true,
    data: {
      title: 'מלאכים בדרכים',
      client: 'מלאכים בדרכים',
      field: 'אתר לארגון סיוע בדרכים',
      cover: '',
      summary: 'אתר לארגון מתנדבים שמגיע לנהגים שנתקעו בדרך. הדגש: גישה מהירה לבקשת עזרה, מפת סניפים ומסלול ברור לתרומה ולהתנדבות.',
      built: ['עיצוב ממשק', 'פיתוח אתר', 'מותאם למובייל'],
      gallery: [],
      video: '',
      url: 'https://malachimbadrachim.com/',
    },
  },
  {
    type: 'project',
    live: true,
    sort: 1,
    featured: true,
    data: {
      title: 'תכלת הנדסה',
      client: 'תכלת הנדסה',
      field: 'אתר לחברת בדק בית והנדסה',
      cover: '',
      summary: 'אתר לחברת בדק בית והנדסה. הדגש: אמון מקצועי, הצגה מסודרת של סוגי הבדיקות ודרך קצרה להשאיר פרטים.',
      built: ['עיצוב ממשק', 'פיתוח אתר', 'טופס פניות'],
      gallery: [],
      video: '',
      url: 'https://tkhelet-engineering.com/',
    },
  },
  { type: 'service', live: true, sort: 0, featured: false, data: { title: 'בניית אתרים', slug: 'websites', summary: 'אתרי תדמית, דפי נחיתה ואתרי שירותים שמעוצבים סביב המותג שלכם.', body: '', image: '', demoTemplate: '', ctaLabel: 'בואו נדבר' } },
  { type: 'service', live: true, sort: 1, featured: false, data: { title: 'חנויות אונליין', slug: 'ecommerce', summary: 'חנויות שנעים לגלוש בהן ופשוט לקנות בהן, עם ממשק ניהול.', body: '', image: '', demoTemplate: '', ctaLabel: 'בואו נדבר' } },
  { type: 'service', live: true, sort: 2, featured: false, data: { title: 'מערכות CRM', slug: 'crm', summary: 'לידים, תיקי לקוח, משימות ומעקב אחרי הצעות.', body: '', image: '', demoTemplate: 'services', ctaLabel: 'לקביעת שיחת אפיון' } },
  { type: 'service', live: false, sort: 3, featured: false, data: { title: 'אפליקציות תורים', slug: 'appointments', summary: 'קביעת תורים, תזכורות וביטולים בלי טלפונים.', body: '', image: '', demoTemplate: 'clinic', ctaLabel: 'לקביעת שיחת אפיון' } },
  { type: 'service', live: false, sort: 4, featured: false, data: { title: 'מערכות לניהול העסק', slug: 'business', summary: 'מסמכים, גבייה, צוות ודוחות במקום אחד.', body: '', image: '', demoTemplate: 'accounting', ctaLabel: 'לקביעת שיחת אפיון' } },
];

export function itemTitle(type: ItemType, data: Data) {
  const v = data[COLLECTIONS[type].titleKey];
  return typeof v === 'string' && v.trim() ? v : `${COLLECTIONS[type].single} ללא שם`;
}
