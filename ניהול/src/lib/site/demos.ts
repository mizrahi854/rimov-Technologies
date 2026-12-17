/**
 * Demo templates: what a prospect sees after the questionnaire. A template picks
 * screens (one per capability) and fills them with sample data. The demo uses the
 * prospect's business name and shows only the capabilities their answers chose.
 * Everything here is editable in the admin (doc "demos").
 */

export type ScreenKind = 'table' | 'board' | 'calendar' | 'messages';

export interface DemoScreen {
  title: string;
  kind: ScreenKind;
  /** table: column headers. board: stage names. calendar/messages: ignored. */
  columns: string[];
  /**
   * table: cells per column.
   * board: [title, subtitle, stage index].
   * calendar: [day 0–4 (Sun–Thu), "HH:MM", title, subtitle].
   * messages: [to, text, when].
   */
  rows: string[][];
}

export interface DemoKpi {
  label: string;
  value: string;
  delta: string;
}

export interface DemoTemplate {
  id: string;
  name: string;
  enabled: boolean;
  /** Accent for the demo; RIMOV lime by default. */
  accent: string;
  greeting: string;
  kpis: DemoKpi[];
  /** Weekly bars on the home screen (7 values). */
  chart: number[];
  chartLabel: string;
  /** The action a prospect can try (adds a row to this capability's screen). */
  tryAction: { capability: string; label: string; rowTemplate: string[] };
  screens: Record<string, DemoScreen>;
}

export interface Demos {
  templates: DemoTemplate[];
  /** Text on the demo page. */
  copy: { badge: string; callTitle: string; callBody: string; callButton: string; doneTitle: string; doneBody: string };
}

export const ACCENTS = ['#D5FF3F', '#9EE6B8', '#FFB86B', '#8FD3FF', '#F2A7C3', '#C9B6FF'];

const base: Record<string, DemoScreen> = {
  clients: {
    title: 'לקוחות',
    kind: 'table',
    columns: ['שם', 'טלפון', 'סטטוס', 'פעילות אחרונה'],
    rows: [
      ['דנה לוי', '050-1234567', 'פעיל', 'היום'],
      ['יוסי כהן', '052-7654321', 'חדש', 'אתמול'],
      ['מיכל אברהם', '054-1112233', 'פעיל', 'לפני 3 ימים'],
      ['אורי שגיא', '053-9988776', 'ממתין לתשובה', 'לפני שבוע'],
    ],
  },
  leads: {
    title: 'פניות',
    kind: 'board',
    columns: ['חדש', 'נוצר קשר', 'הצעה', 'נסגר'],
    rows: [
      ['רון אלון', 'טופס באתר', '0'],
      ['נועה ברק', 'אינסטגרם', '0'],
      ['שי מזרחי', 'טלפון', '1'],
      ['תמר גל', 'המלצה', '2'],
      ['עידו פרץ', 'טופס באתר', '3'],
    ],
  },
  followups: {
    title: 'משימות המשך',
    kind: 'table',
    columns: ['משימה', 'לקוח', 'מתי', 'אחראי'],
    rows: [
      ['לחזור עם הצעת מחיר', 'רון אלון', 'היום 12:00', 'מאיה'],
      ['לשלוח סיכום פגישה', 'נועה ברק', 'היום 16:30', 'אני'],
      ['לבדוק אם קיבל את המסמכים', 'שי מזרחי', 'מחר', 'מאיה'],
    ],
  },
  appointments: {
    title: 'יומן',
    kind: 'calendar',
    columns: [],
    rows: [
      ['0', '09:00', 'דנה לוי', 'פגישה ראשונה'],
      ['0', '11:30', 'יוסי כהן', 'מעקב'],
      ['1', '10:00', 'מיכל אברהם', 'טיפול'],
      ['2', '14:00', 'אורי שגיא', 'ייעוץ'],
      ['3', '09:30', 'נועה ברק', 'פגישה ראשונה'],
      ['4', '12:00', 'שי מזרחי', 'מעקב'],
    ],
  },
  reminders: {
    title: 'תזכורות שנשלחו',
    kind: 'messages',
    columns: [],
    rows: [
      ['דנה לוי', 'היי דנה, מזכירים שנפגשים מחר ב־09:00. לאישור השיבי 1', 'לפני שעה'],
      ['יוסי כהן', 'יוסי, חסר לנו טופס אחד כדי להתקדם. אפשר לצלם ולשלוח כאן', 'אתמול'],
      ['מיכל אברהם', 'תודה שבאת היום! נשמח לשמוע איך היה', 'אתמול'],
    ],
  },
  field: {
    title: 'קריאות שירות',
    kind: 'board',
    columns: ['פתוחה', 'שובץ טכנאי', 'בדרך', 'הושלמה'],
    rows: [
      ['תיקון מזגן · רמת גן', 'משפחת לוי', '0'],
      ['החלפת ברז · חולון', 'אבי טל', '1'],
      ['בדיקת לוח חשמל · ת״א', 'משרדי גל', '2'],
      ['התקנת דוד · בת ים', 'רונית ש.', '3'],
    ],
  },
  properties: {
    title: 'נכסים',
    kind: 'table',
    columns: ['נכס', 'מחיר', 'סטטוס', 'מתעניינים'],
    rows: [
      ['4 חד׳ · הרצל 12, רמת גן', '₪2,450,000', 'למכירה', '6'],
      ['3 חד׳ · ביאליק 8, גבעתיים', '₪7,200 לחודש', 'להשכרה', '11'],
      ['פנטהאוז · הים 3, בת ים', '₪3,900,000', 'במשא ומתן', '2'],
    ],
  },
  documents: {
    title: 'מסמכים חסרים',
    kind: 'table',
    columns: ['לקוח', 'מסמך', 'נשלחה תזכורת', 'מצב'],
    rows: [
      ['שגיא בע״מ', 'דוח בנק מרץ', 'לפני יומיים', 'חסר'],
      ['דנה לוי', 'טופס 106', 'היום', 'חסר'],
      ['יוסי כהן', 'קבלות רכב', 'לפני שבוע', 'התקבל'],
    ],
  },
  invoices: {
    title: 'חשבוניות וגבייה',
    kind: 'table',
    columns: ['לקוח', 'סכום', 'תאריך', 'מצב'],
    rows: [
      ['דנה לוי', '₪1,200', '01.11', 'שולם'],
      ['יוסי כהן', '₪3,450', '04.11', 'ממתין'],
      ['מיכל אברהם', '₪780', '09.11', 'באיחור'],
    ],
  },
  reports: {
    title: 'דוח חודשי',
    kind: 'table',
    columns: ['מדד', 'החודש', 'חודש קודם'],
    rows: [
      ['פניות חדשות', '48', '39'],
      ['עסקאות שנסגרו', '12', '9'],
      ['הכנסות', '₪46,300', '₪38,900'],
    ],
  },
  team: {
    title: 'צוות',
    kind: 'table',
    columns: ['שם', 'תפקיד', 'רואה', 'משימות פתוחות'],
    rows: [
      ['מאיה', 'מכירות', 'פניות ולקוחות', '5'],
      ['אבי', 'שטח', 'הקריאות שלו', '3'],
      ['אני', 'מנהל', 'הכול', '2'],
    ],
  },
};

function tpl(t: Omit<DemoTemplate, 'screens'> & { screens?: Record<string, Partial<DemoScreen>> }): DemoTemplate {
  const screens: Record<string, DemoScreen> = {};
  for (const [id, s] of Object.entries(base)) screens[id] = { ...s, ...(t.screens?.[id] ?? {}) } as DemoScreen;
  return { ...t, screens };
}

export const DEFAULT_DEMOS: Demos = {
  copy: {
    badge: 'הדמיה עם נתוני דוגמה',
    callTitle: 'רוצים מערכת כזאת?',
    callBody: 'השאירו טלפון ונחזור אליכם לשיחת אפיון קצרה. נדבר בדיוק על המסכים שראיתם כאן.',
    callButton: 'בקשו שיחה',
    doneTitle: 'קיבלנו, נחזור אליכם',
    doneBody: 'נחזור אליכם בהקדם. בשיחה נעבור יחד על ההדמיה ונראה מה מתאים לעסק שלכם.',
  },
  templates: [
    tpl({
      id: 'clinic',
      name: 'קליניקה',
      enabled: true,
      accent: '#D5FF3F',
      greeting: 'בוקר טוב',
      kpis: [
        { label: 'תורים היום', value: '14', delta: '+3 מאתמול' },
        { label: 'ביטולים השבוע', value: '2', delta: '−4 מהשבוע שעבר' },
        { label: 'מטופלים חדשים', value: '9', delta: 'החודש' },
      ],
      chart: [9, 12, 11, 14, 10, 6, 0],
      chartLabel: 'תורים בשבוע',
      tryAction: { capability: 'appointments', label: 'קבעו תור לדוגמה', rowTemplate: ['2', '16:00', 'תור חדש', 'נקבע עכשיו בהדמיה'] },
      screens: {
        clients: { title: 'מטופלים' },
        appointments: { title: 'יומן תורים' },
      },
    }),
    tpl({
      id: 'realty',
      name: 'תיווך נדל״ן',
      enabled: true,
      accent: '#D5FF3F',
      greeting: 'בוקר טוב',
      kpis: [
        { label: 'נכסים פעילים', value: '23', delta: '+2 השבוע' },
        { label: 'מתעניינים חדשים', value: '17', delta: 'השבוע' },
        { label: 'עסקאות בתהליך', value: '4', delta: '₪9.1M' },
      ],
      chart: [3, 5, 4, 7, 6, 2, 1],
      chartLabel: 'פניות על נכסים',
      tryAction: { capability: 'properties', label: 'הוסיפו נכס לדוגמה', rowTemplate: ['נכס חדש · נוסף בהדמיה', '₪1,990,000', 'למכירה', '0'] },
      screens: { clients: { title: 'קונים ושוכרים' }, leads: { title: 'מתעניינים' } },
    }),
    tpl({
      id: 'accounting',
      name: 'משרד רואי חשבון',
      enabled: true,
      accent: '#D5FF3F',
      greeting: 'בוקר טוב',
      kpis: [
        { label: 'מסמכים חסרים', value: '31', delta: '−8 השבוע' },
        { label: 'דוחות להגשה', value: '12', delta: 'עד סוף החודש' },
        { label: 'לקוחות פעילים', value: '146', delta: '+3 החודש' },
      ],
      chart: [18, 22, 15, 19, 24, 4, 0],
      chartLabel: 'מסמכים שהתקבלו',
      tryAction: { capability: 'documents', label: 'בקשו מסמך לדוגמה', rowTemplate: ['לקוח חדש', 'אישור ניכוי מס', 'עכשיו', 'חסר'] },
      screens: {},
    }),
    tpl({
      id: 'field',
      name: 'שירותי שטח',
      enabled: true,
      accent: '#D5FF3F',
      greeting: 'בוקר טוב',
      kpis: [
        { label: 'קריאות פתוחות', value: '18', delta: '5 דחופות' },
        { label: 'טכנאים בשטח', value: '6', delta: 'מתוך 7' },
        { label: 'זמן טיפול ממוצע', value: '3.2 ש׳', delta: '−0.4 מהחודש שעבר' },
      ],
      chart: [21, 25, 19, 27, 23, 11, 4],
      chartLabel: 'קריאות בשבוע',
      tryAction: { capability: 'field', label: 'פתחו קריאה לדוגמה', rowTemplate: ['קריאה חדשה · נפתחה בהדמיה', 'לקוח לדוגמה', '0'] },
      screens: { clients: { title: 'לקוחות ואתרים' } },
    }),
    tpl({
      id: 'services',
      name: 'עסק שירות',
      enabled: true,
      accent: '#D5FF3F',
      greeting: 'בוקר טוב',
      kpis: [
        { label: 'פניות חדשות', value: '12', delta: '+4 מהשבוע שעבר' },
        { label: 'לחזור היום', value: '5', delta: '2 באיחור' },
        { label: 'נסגרו החודש', value: '8', delta: '₪42,000' },
      ],
      chart: [6, 9, 7, 11, 8, 3, 1],
      chartLabel: 'פניות בשבוע',
      tryAction: { capability: 'leads', label: 'הוסיפו פנייה לדוגמה', rowTemplate: ['פנייה חדשה', 'נוספה בהדמיה', '0'] },
      screens: {},
    }),
  ],
};

export function findTemplate(demos: Demos | null | undefined, id: string): DemoTemplate | null {
  const list = demos?.templates ?? [];
  return list.find((t) => t.id === id && t.enabled) ?? list.find((t) => t.enabled) ?? null;
}
