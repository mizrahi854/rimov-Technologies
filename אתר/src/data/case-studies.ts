/**
 * What the project pages (/work/<slug>) say beyond the admin's own fields: a stable address, a longer explanation and
 * screens captured from the site itself. Name, type, year, scope and the main images always come from the admin.
 * A project without an entry here still gets a full page, built from its admin text and images.
 */
export type Screen = { base: string; caption: string; phone?: boolean }
export type CaseStudy = {
  slug: string
  /** the day this text or its screens last changed (sitemap lastmod) */
  updated?: string
  /** as written in the admin; matched without spaces */
  name: string
  kind: string
  concept?: boolean
  lead: string
  about: string[]
  made: string[]
  screens: Screen[]
  /** colours taken from the site itself, for the plates behind its pictures: the hand, the browser, the phone */
  plates?: [string, string, string]
}

const P = '/media/projects/'
const W = '/media/work/'

export const CASE_STUDIES: CaseStudy[] = [
  {
    slug: 'yoska-klain',
    updated: '2026-12-19',
    name: 'יוסק׳ה קליין',
    kind: 'אתר תדמית',
    lead: 'אתר לסיורים בחיפה ולימי גיבוש, שעוזר לכל קבוצה למצוא את היום שמתאים לה.',
    about: [
      'יוסק׳ה קליין מדריך ומפיק סיורים בחיפה וימי גיבוש לארגונים, לצוותים, למשפחות ולקבוצות.',
      'מי שנכנס לאתר לא תמיד יודע איזה סיור הוא מחפש. הוא יודע מי מגיע, כמה זמן יש ומה חוגגים. משם האתר מתחיל.',
    ],
    made: [
      'בנינו מסלול נפרד לכל סוג קבוצה, וכרטיס לכל סיור שמוביל להרשמה או לשאלה בוואטסאפ.',
      'העיצוב מדבר חיפאית: קשתות, רכבל שחוצה את המסך, וצבעים של ים, אבן ושקיעה.',
    ],
    screens: [
      { base: `${P}yoska-1`, caption: 'עמוד הבית' },
      { base: `${P}yoska-m1`, caption: 'עמוד הבית בנייד', phone: true },
      { base: `${P}yoska-m2`, caption: 'היכרות עם המדריך', phone: true },
      { base: `${P}yoska-2`, caption: 'בחירת סיור' },
      { base: `${P}yoska-3`, caption: 'הסיורים הקרובים' },
      { base: `${P}yoska-4`, caption: 'מסלול לכל סוג קבוצה' },
      { base: `${P}yoska-5`, caption: 'גלריה מהשטח' },
      { base: `${P}yoska-m3`, caption: 'תכנון יום פרטי', phone: true },
    ],
    plates: ['#f5b83d', '#bfe3ea', '#24345f'],
  },
  {
    slug: 'eshkar',
    updated: '2026-12-19',
    name: 'אשכר נדל״ן',
    kind: 'אתר לחברת הנדסה ובנייה',
    concept: true,
    lead: 'אתר לחברת יזמות ובנייה, שבו הבניינים מובילים והטקסט רק מלווה.',
    about: [
      'אשכר נדל״ן הוא פרויקט קונספט שבנינו לתיק העבודות: אתר לחברת יזמות ובנייה שעוסקת במגורים, בהתחדשות עירונית ובמבני ציבור.',
      'באתר נדל״ן קודם מסתכלים ורק אחר כך קוראים. לכן ההדמיות מקבלות את רוב המסך, וכל פרטי הפרויקט מחכים במרחק לחיצה.',
    ],
    made: [
      'בנינו קטלוג פרויקטים, שלושה תחומי פעילות וסיפור של בניין שמתקדם משלד לבית תוך כדי גלילה.',
      'הפלטה כהה וחמה, כמו חזית מוארת בערב, עם אותיות עבריות צרות וגבוהות.',
    ],
    screens: [
      { base: `${P}eshkar-5`, caption: 'אודות החברה' },
      { base: `${P}eshkar-m1`, caption: 'עמוד הבית בנייד', phone: true },
      { base: `${P}eshkar-m2`, caption: 'קטלוג הפרויקטים', phone: true },
      { base: `${P}eshkar-2`, caption: 'פרויקטים בשיווק' },
      { base: `${P}eshkar-3`, caption: 'תחומי הפעילות' },
      { base: `${P}eshkar-4`, caption: 'הסיפור של החברה' },
      { base: `${P}eshkar-m3`, caption: 'אודות בנייד', phone: true },
    ],
    plates: ['#d8c3a5', '#e9e2d8', '#2b2e34'],
  },
  {
    slug: 'velora',
    updated: '2026-12-27',
    name: 'Velora Group',
    kind: 'מערכת CRM וניהול עסקי',
    lead: 'מערכת ניהול לחברת ייעוץ, שבה הלקוחות, העסקאות והיומן נמצאים במקום אחד.',
    about: [
      'בנינו את Velora כדי להראות איך נראית מערכת ניהול שלמה לחברת ייעוץ, מהכניסה ועד הצעת המחיר. הדמו פתוח לכולם, והחברה והנתונים בו הם לדוגמה.',
      'מי שפותח מערכת ניהול בבוקר רוצה לדעת שני דברים: איפה עומדים מול היעד, ועם מי צריך לדבר היום. המסך הראשון עונה על שניהם.',
    ],
    made: [
      'עיצבנו 16 מסכים שממשיכים זה את זה: מלוח העסקאות נכנסים לעסקה, ממנה ללקוח, ומשם להצעת המחיר.',
      'הממשק שחור, לבן ושקוף. הסגול מסמן רק את מה שחשוב עכשיו. בטלפון כל מסך נבנה מחדש, עם תפריט שנוח לאגודל.',
    ],
    screens: [
      { base: `${P}velora-1`, caption: 'המסך הראשי' },
      { base: `${P}velora-2`, caption: 'לוח העסקאות' },
      { base: `${P}velora-3`, caption: 'כרטיס לקוח' },
      { base: `${P}velora-m1`, caption: 'המסך הראשי בנייד', phone: true },
    ],
    plates: ['#cdc1ff', '#dcdee9', '#0d0c11'],
  },
  {
    slug: 'malachim',
    name: 'מלאכים בדרכים',
    kind: 'אתר לארגון סיוע בדרכים',
    lead: 'אתר לארגון מתנדבים שמגיע לנהגים שנתקעו בדרך.',
    about: ['מי שנתקע בדרך לא גולש באתר, הוא מחפש עזרה. לכן הגישה לבקשת עזרה היא הדבר הראשון שרואים.'],
    made: ['בנינו גישה מהירה לבקשת עזרה, מפת סניפים ומסלול ברור לתרומה ולהתנדבות.'],
    screens: [
      { base: `${W}malachim-1`, caption: 'עמוד הבית' },
      { base: `${W}malachim-m`, caption: 'עמוד הבית בנייד', phone: true },
      { base: `${W}malachim-2`, caption: 'מפת הסניפים' },
    ],
  },
  {
    slug: 'tkhelet',
    name: 'תכלת הנדסה',
    kind: 'אתר לחברת בדק בית והנדסה',
    lead: 'אתר לחברת בדק בית והנדסה, שבנוי סביב אמון מקצועי.',
    about: ['לפני שמזמינים בדק בית רוצים לדעת מי בא לבדוק ומה בדיוק נבדק. האתר עונה על שתי השאלות.'],
    made: ['סידרנו את סוגי הבדיקות במבנה ברור ובנינו דרך קצרה להשאיר פרטים.'],
    screens: [
      { base: `${W}tkhelet-1`, caption: 'עמוד הבית' },
      { base: `${W}tkhelet-m`, caption: 'עמוד הבית בנייד', phone: true },
      { base: `${W}tkhelet-2`, caption: 'השירותים' },
    ],
  },
]

const flat = (s: string) => s.replace(/[\s"'׳״]+/g, '').toLowerCase()
export const caseOf = (name: string) => CASE_STUDIES.find((c) => flat(c.name) === flat(name))
/** The address of a project's page. Projects added in the admin work at once, under the start of their id. */
export const slugOf = (p: { id: string; name: string }) => caseOf(p.name)?.slug ?? p.id.slice(0, 8)
