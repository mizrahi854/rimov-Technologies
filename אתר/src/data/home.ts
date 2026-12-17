/**
 * Home page copy and data, kept apart from the components so wording can change without touching layout.
 * Nothing here is a claim about clients, numbers or results: interface figures are labelled as illustrations
 * where they appear.
 */

/* ───────── Selected work ───────── */
export type WorkItem = {
  id: string
  name: string
  blurb: string
  kind: string
  year?: string
  /** three images, back to front: left, right, centre (the centre one rises first on hover) */
  shots: [string, string, string]
  shotsAlt: string
  href: string
  external?: boolean
  concept?: boolean
  /** images are full landscape mockups (from the admin): show them whole, not cropped */
  wide?: boolean
  tint: string
}

export const WORK: WorkItem[] = [
  {
    id: 'malachim',
    name: 'מלאכים בדרכים',
    blurb: 'אתר לארגון מתנדבים שמגיע לנהגים שנתקעו בדרך.',
    kind: 'אתר תדמית · ארגון סיוע',
    shots: ['/media/work/malachim-2-sm.webp', '/media/work/malachim-m.webp', '/media/work/malachim-1-sm.webp'],
    shotsAlt: 'מסכים מתוך האתר של מלאכים בדרכים',
    href: '/work#wk-malachim',
    tint: 'rgba(255, 196, 120, .5)',
  },
  {
    id: 'tkhelet',
    name: 'תכלת הנדסה',
    blurb: 'אתר לחברת בדק בית והנדסה, שבנוי סביב אמון מקצועי.',
    kind: 'אתר תדמית · הנדסה',
    shots: ['/media/work/tkhelet-2-sm.webp', '/media/work/tkhelet-m.webp', '/media/work/tkhelet-1-sm.webp'],
    shotsAlt: 'מסכים מתוך האתר של תכלת הנדסה',
    href: '/work#wk-tkhelet',
    tint: 'rgba(120, 190, 255, .5)',
  },
  {
    id: 'office',
    name: 'מערכת למשרד הנהלת חשבונות',
    blurb: 'לקוחות, משימות, מסמכים ויומן במקום אחד. נבנתה כהדגמה עם נתוני דמה.',
    kind: 'מערכת ניהול · פרויקט קונספט',
    shots: ['/media/systems/video/data-poster.jpg', '/media/systems/video/ops-poster.jpg', '/media/systems/lotem-office.webp'],
    shotsAlt: 'מסכים מתוך מערכת הדמו לניהול משרד',
    href: '/demo',
    concept: true,
    tint: 'rgba(255, 140, 70, .42)',
  },
]

/* ───────── Services ───────── */
export type ServiceKey = 'site' | 'landing' | 'store' | 'crm' | 'app' | 'care'
export const SERVICES: { key: ServiceKey; n: string; title: string; text: string; ask: string }[] = [
  { key: 'site', n: '01', title: 'עיצוב ופיתוח אתרים', text: 'אתר שנבנה מאפס סביב המותג, התוכן והקהל שלכם. עם תנועה, עומק ותשומת לב לכל מסך.', ask: 'אתר תדמית' },
  { key: 'landing', n: '02', title: 'דפי נחיתה ואתרים מכירתיים', text: 'עמוד אחד עם מטרה אחת: מסר חד, מבנה שמוביל לפעולה וטופס שמגיע ישר אליכם.', ask: 'דף נחיתה' },
  { key: 'store', n: '03', title: 'חנויות אונליין', text: 'חנות שקל לקנות בה ונוח לנהל אותה: מוצרים, מלאי, הזמנות ותשלום מאובטח.', ask: 'חנות אונליין' },
  { key: 'crm', n: '04', title: 'מערכות CRM ו־SaaS', text: 'מערכת ניהול שנבנית לפי התהליכים שלכם, לא תבנית שצריך להתאים אליה את העסק.', ask: 'מערכת CRM' },
  { key: 'app', n: '05', title: 'אפליקציות ואוטומציות', text: 'כלים שחוסכים עבודה ידנית: אפליקציה לצוות, חיבור בין מערכות ותהליכים שרצים לבד.', ask: 'אפליקציה או אוטומציה' },
  { key: 'care', n: '06', title: 'תחזוקה ופיתוח שוטף', text: 'עדכונים, שיפורים ופיתוח של יכולות חדשות, כדי שהאתר והמערכת יגדלו יחד עם העסק.', ask: 'תחזוקה ופיתוח שוטף' },
]

/* ───────── Connected systems (robot) ───────── */
export type NodeKey = 'leads' | 'crm' | 'tasks' | 'auto' | 'data' | 'custom' | 'sync'
export const NODES: { key: NodeKey; title: string; line: string; meta: string }[] = [
  { key: 'leads', title: 'לקוחות ולידים', line: 'פנייה חדשה מהאתר', meta: 'נכנסה לרשימה · עכשיו' },
  { key: 'crm', title: 'CRM', line: 'תיק לקוח עודכן', meta: 'הצעת מחיר נשלחה' },
  { key: 'tasks', title: 'משימות ותהליכים', line: 'משימה שובצה לצוות', meta: 'לטיפול עד מחר' },
  { key: 'auto', title: 'אוטומציות', line: 'תזכורת נשלחה ללקוח', meta: 'בלי שאף אחד לחץ' },
  { key: 'data', title: 'נתונים ודוחות', line: 'דוח שבועי מוכן', meta: 'מתעדכן מכל המערכות' },
  { key: 'custom', title: 'מערכת בהתאמה אישית', line: 'מסך שנבנה לתהליך שלכם', meta: 'שדות, שלבים והרשאות' },
  { key: 'sync', title: 'אינטגרציות', line: 'יומן, מייל ותשלומים', meta: 'מחוברים למקום אחד' },
]

/* ───────── Process ───────── */
export type StepKey = 'research' | 'spec' | 'design' | 'dev' | 'qa' | 'launch'
export const STEPS: { key: StepKey; n: string; title: string; text: string }[] = [
  { key: 'research', n: '01', title: 'מחקר והיכרות', text: 'הבנת העסק, קהל היעד, המתחרים והיעדים.' },
  { key: 'spec', n: '02', title: 'אסטרטגיה ואפיון', text: 'בניית מבנה המוצר, חוויית המשתמש והתהליך העסקי.' },
  { key: 'design', n: '03', title: 'עיצוב', text: 'שפה ויזואלית, ממשקים ואנימציות שמתאימים לזהות העסק.' },
  { key: 'dev', n: '04', title: 'פיתוח', text: 'הפיכת העיצוב למוצר מהיר, אינטראקטיבי ופונקציונלי.' },
  { key: 'qa', n: '05', title: 'בדיקות ושיפורים', text: 'ביצועים, התאמה למסכים, נגישות ותפקוד.' },
  { key: 'launch', n: '06', title: 'השקה והמשך הדרך', text: 'העלאה לאוויר, מסירה ואפשרות לליווי ופיתוח בהמשך.' },
]

/* ───────── About · folders on the desk ───────── */
export type FolderKey = 'design' | 'dev' | 'strategy' | 'tech'
export const FOLDERS: { key: FolderKey; label: string; he: string; text: string; points: string[] }[] = [
  { key: 'strategy', label: 'Strategy', he: 'אסטרטגיה', text: 'לפני שמעצבים משהו, מבינים מה העסק צריך שיקרה: מי הקהל, מה הוא מחפש ומה יגרום לו לפעול.', points: ['מחקר קהל ומתחרים', 'מבנה תוכן ומסלולי משתמש', 'אפיון תהליכים עסקיים'] },
  { key: 'design', label: 'Design', he: 'עיצוב', text: 'שפה ויזואלית שנבנית סביב המותג: טיפוגרפיה, צבע, תנועה ועומק, ממסך הבית ועד הודעת השגיאה.', points: ['UI/UX', 'אנימציות גלילה ומיקרו־אינטראקציות', 'עיצוב תלת־ממדי ותנועה'] },
  { key: 'dev', label: 'Development', he: 'פיתוח', text: 'קוד נקי שמתורגם מהעיצוב בדיוק, נטען מהר ועובד טוב בכל מסך ובכל דפדפן.', points: ['אתרים וחנויות', 'מערכות ניהול ו־SaaS', 'נגישות וביצועים'] },
  { key: 'tech', label: 'Technology', he: 'טכנולוגיה', text: 'מערכות שמחברות בין האתר, הצוות והלקוחות, כך שהמידע זורם למקום אחד והעבודה הידנית מצטמצמת.', points: ['CRM ואוטומציות', 'אינטגרציות בין כלים', 'תשתית שאפשר להרחיב'] },
]

/* ───────── RIMOV Care ───────── */
export const CARE: { title: string; text: string }[] = [
  { title: 'תחזוקה ועדכונים', text: 'עדכוני גרסאות, תיקונים ובדיקות שוטפות כדי שהכול ימשיך לעבוד כמו ביום ההשקה.' },
  { title: 'אבטחה וגיבויים', text: 'שכבות הגנה וגיבויים, בהיקף שמוגדר בחבילת השירות שבחרתם.' },
  { title: 'שיפורים עיצוביים ופונקציונליים', text: 'עמודים חדשים, שינויים במבנה ושיפורים שנולדים ממה שלמדנו מהמשתמשים.' },
  { title: 'תמיכה ופיתוח שוטף', text: 'כתובת אחת לשאלות, לבקשות וליכולות חדשות שהעסק צריך בדרך.' },
]

/* ───────── FAQ ───────── */
export const FAQ: { q: string; a: string }[] = [
  { q: 'מה ההבדל בין אתר בהתאמה אישית לאתר מתבנית?', a: 'אתר מתבנית מתחיל ממבנה שמישהו אחר החליט עליו, והתוכן שלכם מותאם אליו. אתר בהתאמה אישית מתחיל מהעסק: מהקהל, מהמסר ומהפעולה שאתם רוצים שהגולש יעשה. העיצוב, המבנה והקוד נבנים סביב זה, ולכן קל יותר לבדל אתכם ולהוסיף בהמשך יכולות שתבנית לא תמיד מאפשרת.' },
  { q: 'כמה זמן לוקח לבנות אתר או מערכת?', a: 'זה תלוי בהיקף: מספר העמודים, כמה תוכן כבר מוכן, אילו חיבורים נדרשים והאם יש מערכת מאחורי האתר. אחרי שיחת ההיכרות והאפיון נבנה לוח זמנים מסודר לפרויקט שלכם, כך שתדעו מראש מה קורה בכל שלב.' },
  { q: 'האם האתר מותאם למובייל?', a: 'כן. כל מסך מעוצב ונבדק בנייד, בטאבלט ובמחשב. הקומפוזיציה מותאמת לכל גודל, כך שהאתר נוח לקריאה ולשימוש גם באצבע ולא רק מתכווץ למסך קטן.' },
  { q: 'האם ניתן להוסיף יכולות חדשות לאחר ההשקה?', a: 'כן. אנחנו בונים את הקוד כך שאפשר להרחיב אותו: עמודים, אזור אישי, חנות, חיבור למערכת או אוטומציה חדשה. מה בדיוק ואיך, נבדוק יחד לפי מה שהעסק צריך.' },
  { q: 'האם אפשר לחבר את האתר למערכת CRM?', a: 'כן. אפשר לחבר טפסים ופעולות באתר כך שכל פנייה תיכנס כליד למערכת. איך החיבור עובד תלוי במערכת שבה אתם משתמשים או במערכת שנבנה עבורכם, ואת זה בודקים כבר בשלב האפיון.' },
  { q: 'האם אתם מציעים תחזוקה וניהול שוטף?', a: 'כן, דרך RIMOV Care: ליווי מתמשך שכולל תחזוקה, עדכונים, שיפורים ופיתוח שוטף. ההיקף נקבע לפי החבילה שתבחרו ולפי מה שהעסק צריך.' },
  { q: 'איך מתחילים פרויקט?', a: 'משאירים פרטים בטופס בתחתית העמוד או מתקשרים. נקבע שיחת היכרות קצרה, נבין מה אתם צריכים, ומשם נציע דרך עבודה ולוח זמנים.' },
]
