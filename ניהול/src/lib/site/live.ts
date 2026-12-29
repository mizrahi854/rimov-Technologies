import type { Data, Field } from './content';
import { REVIEWS_DEFAULT, REVIEWS_KEY } from './reviews';
import defaults from './live-defaults.json';

/**
 * The texts that are really connected to rimov-technologies.com. The public site reads the published version through
 * /api/site/work (see אתר/src/data/live-copy.ts); an empty field there falls back to the site's own text.
 */
export type LiveKey = 'home' | 'plans' | 'faq' | 'form' | 'contact' | 'work';
/** One part of a document, picked from the side list. `path` = where its fields live inside the document. */
export interface LivePart { id: string; group?: string; label: string; path: string[]; fields: Field[] }
export interface LiveDef { title: string; sub: string; view: string; parts: LivePart[] }

const service: Field[] = [
  { key: 'title', label: 'שם השירות', kind: 'text', max: 60 },
  { key: 'text', label: 'הסבר', kind: 'textarea', max: 260 },
  { key: 'areas', label: 'מה כלול', kind: 'tags', max: 16 },
];
const step: Field[] = [
  { key: 'title', label: 'שם השלב', kind: 'text', max: 40 },
  { key: 'text', label: 'הסבר', kind: 'textarea', max: 160 },
];
const tier: Field[] = [
  { key: 'name', label: 'שם החבילה', kind: 'text', max: 14, help: 'מופיע אחרי הלוגו RIMOV, באנגלית.' },
  ...(['site', 'system'] as const).flatMap((k): Field[] => {
    const of = k === 'site' ? 'אתר' : 'מערכת';
    return [
      { key: `${k}Title`, label: `${of}: כותרת`, kind: 'text', max: 40 },
      { key: `${k}Text`, label: `${of}: משפט הסבר`, kind: 'textarea', max: 200 },
      { key: k, label: `${of}: מה כלול`, kind: 'tags', max: 20 },
      { key: `${k}Note`, label: `${of}: הערה קטנה`, kind: 'text', max: 160, help: 'אפשר להשאיר ריק.' },
      { key: `${k}Cta`, label: `${of}: טקסט הכפתור`, kind: 'text', max: 34 },
    ];
  }),
];
const headFields: Field[] = [
  { key: 'title', label: 'כותרת', kind: 'text', max: 40 }, { key: 'strong', label: 'המשך הכותרת, מודגש', kind: 'text', max: 40 }, { key: 'text', label: 'פתיח', kind: 'textarea', max: 260 },
];
const model: Field[] = [{ key: 'title', label: 'שם המסלול', kind: 'text', max: 40 }, { key: 'text', label: 'הסבר', kind: 'textarea', max: 180 }];
const names = (doc: 'live:home', at: 'services' | 'steps') => Object.entries(defaults[doc][at]) as [string, { title: string }][];

export const LIVE: Record<LiveKey, LiveDef> = {
  home: {
    title: 'דף הבית', sub: 'הטקסטים שרואים בדף הבית.', view: 'https://rimov-technologies.com/',
    parts: [
      { id: 'hero', label: 'פתיחה', path: ['hero'], fields: [
        { key: 'line1', label: 'כותרת, שורה ראשונה', kind: 'text', max: 26 },
        { key: 'line2', label: 'כותרת, שורה שנייה', kind: 'text', max: 26 },
        { key: 'sub', label: 'משפט מתחת לכותרת', kind: 'textarea', max: 200 },
        { key: 'cta', label: 'טקסט הכפתור', kind: 'text', max: 28 },
      ] },
      ...names('live:home', 'services').map(([k, v]) => ({ id: `service-${k}`, group: 'שירותים', label: v.title, path: ['services', k], fields: service })),
      ...names('live:home', 'steps').map(([k, v]) => ({ id: `step-${k}`, group: 'תהליך העבודה', label: v.title, path: ['steps', k], fields: step })),
    ],
  },
  plans: {
    title: 'חבילות', sub: 'שלוש החבילות, מסלולי התשלום ושירות הניהול השוטף. אין כאן מחירים.', view: 'https://rimov-technologies.com/#plans',
    parts: [
      ...(['essential', 'advanced', 'full'] as const).map((k) => ({ id: k, group: 'חבילות', label: defaults['live:plans'][k].name, path: [k], fields: tier })),
      { id: 'tiersHead', group: 'חבילות', label: 'כותרת ופתיח', path: ['tiersHead'], fields: headFields },
      { id: 'fine', group: 'חבילות', label: 'המשפט שמתחת', path: [], fields: [{ key: 'fine', label: 'משפט', kind: 'textarea', max: 220 }] },
      { id: 'modelsHead', group: 'מסלולי התקשרות', label: 'כותרת ופתיח', path: ['modelsHead'], fields: headFields },
      ...([1, 2, 3] as const).map((n) => ({ id: `model${n}`, group: 'מסלולי התקשרות', label: defaults['live:plans'][`model${n}`].title, path: [`model${n}`], fields: model })),
      { id: 'care', label: 'ניהול ותחזוקה', path: ['care'], fields: [
        ...headFields, { key: 'keep', label: 'שומרים', kind: 'tags', max: 12 }, { key: 'grow', label: 'מקדמים', kind: 'tags', max: 12 },
        { key: 'note', label: 'הערה קטנה', kind: 'text', max: 160 }, { key: 'cta', label: 'טקסט הכפתור', kind: 'text', max: 34 },
      ] },
    ],
  },
  faq: {
    title: 'שאלות ותשובות', sub: 'השאלות שבתחתית דף הבית. הן גם מה שגוגל קורא.', view: 'https://rimov-technologies.com/#faq',
    parts: [
      { id: 'items', label: 'השאלות', path: [], fields: [{ key: 'items', label: 'שאלות', kind: 'list', itemLabel: 'שאלה', max: 20, of: [
        { key: 'q', label: 'שאלה', kind: 'text', max: 120 }, { key: 'a', label: 'תשובה', kind: 'textarea', max: 700 },
      ] }] },
      { id: 'head', label: 'משפט ליד הכותרת', path: ['head'], fields: [{ key: 'lead', label: 'משפט', kind: 'textarea', max: 160 }] },
    ],
  },
  contact: {
    title: 'פרטי קשר', sub: 'מתעדכן בכל מקום באתר: תפריט, תחתית, כפתורי וואטסאפ ומדיניות.', view: 'https://rimov-technologies.com/#contact',
    parts: [
      { id: 'main', label: 'טלפון ומייל', path: [], fields: [
        { key: 'phone', label: 'טלפון', kind: 'text', max: 20 },
        { key: 'whatsapp', label: 'מספר וואטסאפ', kind: 'text', max: 20 },
        { key: 'email', label: 'מייל לפניות', kind: 'text', max: 100, help: 'יופיע באתר רק אם תמלאו.' },
      ] },
      { id: 'social', label: 'רשתות וגוגל', path: [], fields: [
        { key: 'instagram', label: 'אינסטגרם', kind: 'url' }, { key: 'tiktok', label: 'טיקטוק', kind: 'url' },
        { key: 'facebook', label: 'פייסבוק', kind: 'url', help: 'ריק: לא מופיע.' }, { key: 'linkedin', label: 'לינקדאין', kind: 'url', help: 'ריק: לא מופיע.' },
        { key: 'googleReview', label: 'קישור לכתיבת ביקורת בגוגל', kind: 'url' },
      ] },
    ],
  },
  work: {
    title: 'עמוד העבודות', sub: 'שלוש התמונות שבכותרת העמוד. תמונה שלא בחרתם נלקחת אוטומטית מהפרויקטים.', view: 'https://rimov-technologies.com/work',
    parts: [
      { id: 'pile', label: 'התמונות בכותרת', path: [], fields: [
        { key: 'image1', label: 'תמונה ימנית', kind: 'media', accept: 'image' },
        { key: 'image2', label: 'תמונה אמצעית', kind: 'media', accept: 'image' },
        { key: 'image3', label: 'תמונה שמאלית', kind: 'media', accept: 'image', help: 'הכי טוב תמונה רוחבית של מסך.' },
      ] },
    ],
  },
  form: {
    title: 'הטופס באתר', sub: 'הטופס שבתחתית כל עמוד. כל מי ששולח אותו נפתח כליד ב־CRM.', view: 'https://rimov-technologies.com/#contact',
    parts: [
      { id: 'head', label: 'הטקסט ליד הטופס', path: ['head'], fields: [
        { key: 'line1', label: 'כותרת, שורה ראשונה', kind: 'text', max: 26 }, { key: 'line2', label: 'כותרת, שורה שנייה', kind: 'text', max: 26 },
        { key: 'title', label: 'שאלה פותחת', kind: 'text', max: 50 }, { key: 'text', label: 'הסבר', kind: 'textarea', max: 220 },
      ] },
      { id: 'fields', label: 'השדות', path: ['fields'], fields: [
        { key: 'name', label: 'שדה שם', kind: 'text', max: 30 }, { key: 'phone', label: 'שדה טלפון', kind: 'text', max: 30 }, { key: 'what', label: 'שדה חופשי', kind: 'text', max: 40 },
        { key: 'askEmail', label: 'לבקש גם מייל', kind: 'toggle', help: 'שדה רשות. המייל יופיע בליד.' }, { key: 'email', label: 'טקסט בשדה המייל', kind: 'text', max: 30 },
        { key: 'success', label: 'ההודעה אחרי שליחה', kind: 'text', max: 80 },
      ] },
    ],
  },
};
export const LIVE_KEYS = Object.keys(LIVE) as LiveKey[];
export const LIVE_DEFAULTS = { ...defaults, [REVIEWS_KEY]: REVIEWS_DEFAULT } as unknown as Record<string, Data>;
