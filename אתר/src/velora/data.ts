/** Invented demo data. One source for every screen, so the same number never appears in two versions. Amounts in ₪ thousands. */
const pic = (n: string) => `${import.meta.env.BASE_URL}media/demo/${n}.webp`

export const TODAY = { long: 'יום רביעי, 16 בדצמבר', daysLeft: 15 }

export const ME = { name: 'נועה ברק', first: 'נועה', role: 'סמנכ״לית מכירות', pic: pic('noa') }

export const TEAM = [
  { id: 'yuval', name: 'יובל שדה', pic: pic('yuval'), won: 412, quota: 380 },
  { id: 'maayan', name: 'מעיין רוזן', pic: pic('maayan'), won: 368, quota: 370 },
  { id: 'dani', name: 'דני אלמוג', pic: pic('dani'), won: 304, quota: 360 },
  { id: 'hila', name: 'הילה גבאי', pic: pic('hila'), won: 261, quota: 370 },
  { id: 'oren', name: 'אורן כץ', pic: pic('oren'), won: 197, quota: 370 },
]

export const MONTHS = [
  { m: 'ינו׳', full: 'ינואר', won: 412, target: 400, deals: 11 },
  { m: 'פבר׳', full: 'פברואר', won: 438, target: 420, deals: 12 },
  { m: 'מרץ', full: 'מרץ', won: 397, target: 430, deals: 10 },
  { m: 'אפר׳', full: 'אפריל', won: 476, target: 450, deals: 12 },
  { m: 'מאי', full: 'מאי', won: 461, target: 470, deals: 11 },
  { m: 'יוני', full: 'יוני', won: 528, target: 500, deals: 13 },
  { m: 'יולי', full: 'יולי', won: 489, target: 500, deals: 12 },
  { m: 'אוג׳', full: 'אוגוסט', won: 452, target: 480, deals: 11 },
  { m: 'ספט׳', full: 'ספטמבר', won: 547, target: 520, deals: 14 },
  { m: 'אוק׳', full: 'אוקטובר', won: 583, target: 560, deals: 14 },
  { m: 'נוב׳', full: 'נובמבר', won: 641, target: 600, deals: 16 },
  { m: 'דצמ׳', full: 'דצמבר', won: 318, target: 690, deals: 8 },
]
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
export const YTD = sum(MONTHS.map((m) => m.won))
export const ON_TARGET = MONTHS.slice(0, 11).filter((m) => m.won >= m.target).length

/** Fourth quarter: running total by day of the quarter (1–92). Today is day 77. */
export const QUARTER = {
  won: sum(MONTHS.slice(9).map((m) => m.won)),
  target: sum(MONTHS.slice(9).map((m) => m.target)),
  forecast: 1905,
  today: 77,
  days: 92,
  actual: [[1, 0], [5, 62], [9, 118], [14, 236], [18, 291], [23, 402], [27, 511], [31, 583], [36, 690], [40, 742], [45, 903], [50, 978], [54, 1096], [58, 1170], [61, 1224], [65, 1301], [69, 1388], [73, 1466], [77, 1542]],
  previous: [[1, 0], [10, 142], [20, 318], [31, 489], [42, 640], [52, 802], [62, 941], [70, 1168], [77, 1310], [85, 1404], [92, 1488]],
}

export const STAGES = [
  { name: 'ליד חדש', deals: 46, value: 1180 },
  { name: 'אפיון', deals: 31, value: 920 },
  { name: 'הצעת מחיר', deals: 19, value: 684 },
  { name: 'משא ומתן', deals: 11, value: 436 },
  { name: 'נסגרו החודש', deals: 8, value: 318 },
]
export const OPEN = { deals: sum(STAGES.slice(0, 4).map((s) => s.deals)), value: sum(STAGES.slice(0, 4).map((s) => s.value)) }

export const AGENDA = [
  { at: '09:30', title: 'ישיבת צוות מכירות', sub: 'חדר ישיבות · 45 דק׳', who: ['yuval', 'hila'], state: 'done' },
  { at: '10:30', title: 'הדגמה · ארבל', sub: 'בעוד 6 דקות', who: ['maayan'], state: 'now' },
  { at: '12:00', title: 'סקירת הצעה · קבוצת נורדן', sub: 'שיחת וידאו · 30 דק׳', who: ['dani'], state: '' },
  { at: '14:30', title: 'המשך אפיון · מדיטון', sub: 'טלפון · 20 דק׳', who: ['oren', 'maayan'], state: '' },
  { at: '16:00', title: 'חתימה · סאנליין אנרגיה', sub: 'משרדי הלקוח · שעה', who: ['yuval'], state: '' },
] as const

export const INSIGHTS = [
  { title: 'שלוש עסקאות מחכות לתשובה', sub: 'במשא ומתן, מעל 7 ימים ללא מענה', value: 128 },
  { title: 'קבוצת נורדן פתחה את ההצעה', sub: 'ארבע צפיות מאתמול, רובן בעמוד המחיר', value: 86 },
  { title: 'חידוש שנתי של מדיטון', sub: 'ההסכם מסתיים ב-31 בדצמבר', value: 64 },
]

export const DEALS: { title: string; org: string; value: number; who: string; note: string; hot?: boolean }[][] = [
  [
    { title: 'ייעוץ תפעולי', org: 'אורבניקס', value: 42, who: 'hila', note: 'פנייה מהאתר' },
    { title: 'ליווי רבעוני', org: 'גל ושות׳', value: 28, who: 'oren', note: 'הפניה של לקוח' },
    { title: 'אפיון תהליכים', org: 'פרימה סטודיו', value: 36, who: 'maayan', note: 'כנס דצמבר' },
  ],
  [
    { title: 'הקמת מוקד שירות', org: 'מדיטון', value: 64, who: 'oren', note: 'פגישה היום, 14:30' },
    { title: 'הדרכת מנהלים', org: 'לוטם יזמות', value: 31, who: 'dani', note: 'ממתין לנתונים' },
    { title: 'תכנית צמיחה', org: 'נובל קפיטל', value: 58, who: 'yuval', note: 'פגישה ביום ראשון' },
  ],
  [
    { title: 'ייעוץ אסטרטגי', org: 'קבוצת נורדן', value: 86, who: 'dani', note: 'ההצעה נפתחה 4 פעמים', hot: true },
    { title: 'ניהול ספקים', org: 'ארבל לוגיסטיקה', value: 74, who: 'maayan', note: 'הדגמה היום, 10:30' },
    { title: 'בקרת תקציב', org: 'טריו נכסים', value: 39, who: 'hila', note: 'נשלחה אתמול' },
  ],
  [
    { title: 'הסכם שנתי', org: 'סאנליין אנרגיה', value: 92, who: 'yuval', note: 'חתימה היום, 16:00' },
    { title: 'ליווי מיזוג', org: 'אופקים הולדינגס', value: 68, who: 'dani', note: 'אצל היועץ המשפטי' },
    { title: 'שירות מנוהל', org: 'בית קמה', value: 45, who: 'maayan', note: '8 ימים ללא מענה' },
  ],
]

export const CUSTOMERS = [
  { org: 'סאנליין אנרגיה', field: 'אנרגיה מתחדשת', contact: 'רוני לביא', state: 'לפני חתימה', tone: 'v', year: 268, next: 'היום, 16:00', who: 'yuval', since: '2023', deals: 4 },
  { org: 'קבוצת נורדן', field: 'השקעות', contact: 'נעמה שחר', state: 'הצעה פתוחה', tone: 'v', year: 214, next: 'היום, 12:00', who: 'dani', since: '2024', deals: 3 },
  { org: 'מדיטון', field: 'ציוד רפואי', contact: 'איתי ברנר', state: 'חידוש קרוב', tone: 'r', year: 186, next: 'היום, 14:30', who: 'oren', since: '2022', deals: 5 },
  { org: 'ארבל לוגיסטיקה', field: 'הובלה ושינוע', contact: 'שירה טל', state: 'פעיל', tone: 'k', year: 152, next: 'היום, 10:30', who: 'maayan', since: '2025', deals: 2 },
  { org: 'אופקים הולדינגס', field: 'אחזקות', contact: 'עומר דגן', state: 'פעיל', tone: 'k', year: 141, next: '20 בדצמבר', who: 'dani', since: '2023', deals: 3 },
  { org: 'נובל קפיטל', field: 'שירותים פיננסיים', contact: 'טליה רם', state: 'פעיל', tone: 'k', year: 118, next: '20 בדצמבר', who: 'yuval', since: '2024', deals: 2 },
  { org: 'בית קמה', field: 'אירוח ותיירות', contact: 'גיל אשר', state: 'ממתין למענה', tone: 'r', year: 96, next: 'לא נקבע', who: 'maayan', since: '2024', deals: 1 },
]

/** Today by person. Hours are decimal: 9.5 = 09:30. */
export const DAY: Record<string, { from: number; to: number; title: string; kind: 'ink' | 'white' | 'done' | 'deep' }[]> = {
  yuval: [{ from: 9.5, to: 10.25, title: 'ישיבת צוות', kind: 'done' }, { from: 11, to: 12.5, title: 'הכנת חוזה סאנליין', kind: 'ink' }, { from: 16, to: 17, title: 'חתימה', kind: 'deep' }],
  maayan: [{ from: 10.5, to: 12, title: 'הדגמה · ארבל', kind: 'deep' }, { from: 14.5, to: 15.5, title: 'אפיון · מדיטון', kind: 'white' }],
  dani: [{ from: 9, to: 10, title: 'שיחות בוקר', kind: 'done' }, { from: 12, to: 13, title: 'סקירת הצעה', kind: 'ink' }, { from: 15, to: 16.5, title: 'ליווי מיזוג', kind: 'white' }],
  hila: [{ from: 9.5, to: 10.25, title: 'ישיבת צוות', kind: 'done' }, { from: 13, to: 15, title: 'בקרת תקציב · טריו', kind: 'ink' }],
  oren: [{ from: 10, to: 11.5, title: 'מענה ללידים', kind: 'ink' }, { from: 14.5, to: 15.5, title: 'אפיון · מדיטון', kind: 'white' }, { from: 16, to: 17.5, title: 'סיכום שבועי', kind: 'white' }],
}
export const NOW = 10.4

export type Deal = (typeof DEALS)[number][number]
/** Who we talk to in companies that are not customers yet. */
const LEADS: Record<string, string> = { 'אורבניקס': 'ליאור פז', 'גל ושות׳': 'מיכל גל', 'פרימה סטודיו': 'עדן שרון', 'לוטם יזמות': 'רן אלון', 'טריו נכסים': 'יעל נוי' }
export const contactOf = (org: string) => CUSTOMERS.find((c) => c.org === org)?.contact ?? LEADS[org] ?? 'איש קשר חדש'
/** What the detail pages show; the pages that lead to them set it. */
export const pick = { deal: DEALS[2][0], customer: 1 }
export const stageOf = (d: Deal) => Math.max(0, DEALS.findIndex((s) => s.includes(d)))
export const CHANCE = [15, 35, 60, 80]

const STEPS: [string, string][] = [
  ['פנייה התקבלה', 'נפתח תיק ושויך אחראי'], ['שיחת היכרות', '18 דקות, סוכמה פגישת אפיון'],
  ['פגישת אפיון', 'הוגדרו שלושה יעדים לפרויקט'], ['מסמך צרכים נשלח', 'אושר על ידי הלקוח'],
  ['הצעת מחיר נשלחה', 'בתוקף ל־30 יום'], ['ההצעה נפתחה', 'העמוד שנקרא הכי הרבה: היקף העבודה'],
  ['סוכמו תנאי התשלום', 'שלושה תשלומים שווים'], ['טיוטת הסכם נשלחה', 'ממתינה לחתימת הלקוח'],
]
const WHEN = ['היום, 09:12', 'אתמול, 16:40', '14 בדצמבר', '10 בדצמבר', '3 בדצמבר', '26 בנובמבר', '18 בנובמבר', '11 בנובמבר']
export const historyOf = (stage: number) => STEPS.slice(0, stage * 2 + 2).reverse().map(([title, sub], i) => ({ title, sub, at: WHEN[i] }))

export const CHATS: { who: string; org: string; pic?: string; via: string; at: string; fresh?: number; lines: [me: boolean, text: string, at: string][] }[] = [
  { who: 'נעמה שחר', org: 'קבוצת נורדן', pic: pic('naama'), via: 'וואטסאפ', at: '10:18', fresh: 2, lines: [[true, 'בוקר טוב נעמה, ההצעה המעודכנת אצלך. הוספתי את שלב ההטמעה כמו שביקשת.', '09:04'], [false, 'תודה, עברתי עליה עם ההנהלה. נראה טוב מאוד.', '09:41'], [false, 'אפשר לחלק את התשלום לשלושה?', '10:16'], [false, 'ואם כן, נוכל להתחיל כבר בינואר.', '10:18']] },
  { who: 'רוני לביא', org: 'סאנליין אנרגיה', pic: pic('roni'), via: 'אימייל', at: '09:52', lines: [[false, 'היועץ המשפטי אישר את הנוסח. נתראה היום ב־16:00 לחתימה.', '09:36'], [true, 'מצוין, החוזה מוכן ומחכה לכם.', '09:52']] },
  { who: 'איתי ברנר', org: 'מדיטון', via: 'וואטסאפ', at: '09:20', fresh: 1, lines: [[true, 'היי איתי, לקראת הפגישה ב־14:30: יש רשימת עמדות מעודכנת?', 'אתמול'], [false, 'כן, אשלח לפני הפגישה. נוספו שתי עמדות.', '09:20']] },
  { who: 'שירה טל', org: 'ארבל לוגיסטיקה', via: 'שיחה', at: 'אתמול', lines: [[false, 'נשמח לראות בהדגמה גם את מסך הספקים.', 'אתמול'], [true, 'בטח, הכנתי דוגמה עם נתונים של שלושה ספקים.', 'אתמול']] },
  { who: 'גיל אשר', org: 'בית קמה', via: 'אימייל', at: '8 בדצמבר', lines: [[true, 'שלום גיל, רציתי לוודא שההצעה הגיעה ולענות על שאלות.', '8 בדצמבר']] },
]
export const CALLS = [
  { who: 'רוני לביא', note: 'סיכום לפני חתימה', at: '09:30', len: '06:12', out: true },
  { who: 'מיכל גל', note: 'שיחת היכרות', at: '09:05', len: '18:40', out: false },
  { who: 'גיל אשר', note: 'לא נענתה', at: '08:50', len: '', out: true },
]
/** What can still close this quarter. Together with "the rest" it makes the forecast: 1542 + 363 = 1905. */
export const CLOSING = [['סאנליין אנרגיה', 92, 90], ['קבוצת נורדן', 86, 60], ['אופקים הולדינגס', 68, 70], ['ארבל לוגיסטיקה', 74, 50], ['בית קמה', 45, 40]] as const
export const NEXT = [['ינו׳', 520, 470, 575], ['פבר׳', 545, 480, 610], ['מרץ', 610, 525, 690], ['אפר׳', 590, 495, 685], ['מאי', 645, 530, 755], ['יוני', 690, 555, 820]] as const
export const FLOWS = [
  { name: 'מעקב אחרי הצעת מחיר', when: 'הצעה נשלחה', runs: 64, on: true, steps: [['הצעה נשלחה', 'נקודת ההתחלה'], ['המתנה', 'יומיים'], ['ההצעה נפתחה?', 'בדיקה אוטומטית'], ['משימה לאחראי', 'להתקשר ללקוח היום'], ['תזכורת ללקוח', 'הודעה אישית בוואטסאפ']] },
  { name: 'ליד חדש מהאתר', when: 'טופס נשלח', runs: 112, on: true, steps: [['טופס נשלח', 'נקודת ההתחלה'], ['שיוך אחראי', 'לפי תחום ועומס'], ['הלקוח ענה?', 'בתוך שעה'], ['קביעת פגישה', 'קישור ליומן הצוות'], ['שיחת טלפון', 'משימה לאותו היום']] },
  { name: 'חידוש הסכם', when: '45 ימים לפני סיום', runs: 23, on: true, steps: [['45 ימים לסיום', 'נקודת ההתחלה'], ['סיכום שנה', 'נשלח ללקוח'], ['נקבעה פגישה?', 'בתוך שבוע'], ['הצעה לחידוש', 'טיוטה מוכנה לאחראי'], ['תזכורת למנהל', 'להתערבות אישית']] },
  { name: 'קליטת לקוח', when: 'הסכם נחתם', runs: 31, on: true, steps: [['הסכם נחתם', 'נקודת ההתחלה'], ['פתיחת תיק', 'מסמכים ומשימות'], ['הטפסים מולאו?', 'בתוך 3 ימים'], ['פגישת פתיחה', 'עם כל הצוות'], ['תזכורת ללקוח', 'קישור לטפסים']] },
  { name: 'עסקה ללא פעילות', when: '7 ימים ללא מענה', runs: 18, on: false, steps: [['7 ימים בלי מענה', 'נקודת ההתחלה'], ['התראה לאחראי', 'בתוך המערכת'], ['נוצר קשר?', 'בתוך יומיים'], ['המשך כרגיל', 'העסקה חוזרת למסלול'], ['העברה למנהל', 'עם סיכום העסקה']] },
]
/** One chance per deal, the same on every page. */
export const chanceOf = (d: Deal) => CLOSING.find(([o]) => o === d.org)?.[2] ?? CHANCE[stageOf(d)]
export const picOf = (org: string) => CHATS.find((c) => c.org === org)?.pic
