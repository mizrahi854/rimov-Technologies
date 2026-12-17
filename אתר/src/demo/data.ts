import { useSyncExternalStore } from 'react'

/*
  Demo data for the accounting-office system. Everything lives in memory on this page:
  nothing is sent anywhere, and a reload restores the seed. Every count on every screen
  is derived from these arrays, so a change in one screen shows up everywhere.
*/

export const OFFICE = { name: 'לוטם', sub: 'משרד רואי חשבון' }
export const TODAY = '2026-10-18'
export const PERIOD = 'אוקטובר 2026'

/* ───────── types ───────── */
export type StaffId = 'noa' | 'dani' | 'maayan' | 'roni' | 'hila' | 'oren' | 'naama' | 'yuval'
export type Staff = { id: StaffId; name: string; role: string; img: string; team: boolean }
export type FileType = 'עוסק מורשה' | 'חברה בע"מ' | 'עוסק פטור'
export type ClientStatus = 'בטיפול' | 'תקין' | 'ממתין ללקוח'
export type Logo = { kind: 'letter'; ch: string; bg: string; fg: string; serif?: boolean } | { kind: 'icon'; icon: 'leaf' | 'gear' | 'wave' | 'people' | 'tree' | 'bread' | 'building'; bg: string; fg: string }
export type Client = {
  id: string; num: number; name: string; field: string; type: FileType; manager: StaffId; accountant: StaffId
  lastContact: string; status: ClientStatus; logo: Logo; contact: string; email: string; phone: string
  city: string; since: string; notes: string; billing: 'pending' | 'ok'
}
export type DocStatus = 'missing' | 'review' | 'received'
export type Doc = {
  id: string; clientId: string; type: string; period: string; staff: StaffId; requested: string; due?: string
  status: DocStatus; file: 'pdf' | 'xls' | 'img'; size: string; history: { at: string; text: string; by: StaffId }[]
  localFile?: string
}
export type TaskStatus = 'urgent' | 'in_progress' | 'waiting' | 'not_started' | 'done'
export type Task = { id: string; clientId: string; title: string; staff: StaffId; due: string; status: TaskStatus; note?: string; docId?: string }
export type ActKind = 'doc' | 'task' | 'comment' | 'mail' | 'call' | 'request'
export type Activity = { id: string; at: string; clientId: string; kind: ActKind; title: string; detail?: string; by: string; img?: string }

/* ───────── seed ───────── */
export const STAFF: Record<StaffId, Staff> = {
  noa: { id: 'noa', name: 'נועה לוי', role: 'שותפה, רואת חשבון', img: '/media/demo/noa.webp', team: false },
  dani: { id: 'dani', name: 'דני כהן', role: 'מנהל תיקים', img: '/media/demo/dani.webp', team: false },
  maayan: { id: 'maayan', name: 'מעיין לוי', role: 'מנהלת חשבונות', img: '/media/demo/maayan.webp', team: true },
  roni: { id: 'roni', name: 'רוני כהן', role: 'מנהל חשבונות', img: '/media/demo/roni.webp', team: true },
  hila: { id: 'hila', name: 'הילה גבאי', role: 'מנהלת חשבונות', img: '/media/demo/hila.webp', team: true },
  oren: { id: 'oren', name: 'אורן מזרחי', role: 'רואה חשבון', img: '/media/demo/oren.webp', team: true },
  naama: { id: 'naama', name: 'נעמה דיין', role: 'מנהלת חשבונות', img: '/media/demo/naama.webp', team: true },
  yuval: { id: 'yuval', name: 'יובל סלע', role: 'מנהל חשבונות', img: '/media/demo/yuval.webp', team: true },
}

const L = (ch: string, bg: string, fg = '#1b1b1b', serif = false): Logo => ({ kind: 'letter', ch, bg, fg, serif })
const IC = (icon: Extract<Logo, { kind: 'icon' }>['icon'], bg: string, fg: string): Logo => ({ kind: 'icon', icon, bg, fg })

type Seed = [name: string, field: string, type: FileType, manager: StaffId, last: string, status: ClientStatus, logo: Logo, contact: string, city: string]
const FEATURED: Seed[] = [
  ['סטודיו אלון', 'עיצוב גרפי ומיתוג', 'עוסק מורשה', 'dani', '2026-10-09', 'בטיפול', L('A', '#fde3e3', '#1b1b1b', true), 'אלון פרידמן', 'תל אביב'],
  ['נוף הגליל לסחר', 'סחר סיטונאי', 'חברה בע"מ', 'noa', '2026-10-08', 'תקין', L('A', '#eceeef', '#2a2a2a', true), 'שירן נוף', 'כרמיאל'],
  ['מיה כהן עיצוב', 'עיצוב פנים', 'עוסק פטור', 'roni', '2026-10-06', 'תקין', L('מכ', '#f3e6dc', '#6b4a33'), 'מיה כהן', 'רמת גן'],
  ['אורן ייעוץ', 'ייעוץ עסקי', 'חברה בע"מ', 'maayan', '2026-10-05', 'בטיפול', IC('tree', '#1f2a3a', '#c9d6e6'), 'אורן שגיא', 'הרצליה'],
  ['דליה מזון וטעם', 'קייטרינג', 'עוסק מורשה', 'dani', '2026-10-03', 'ממתין ללקוח', IC('leaf', '#efdad1', '#944b2b'), 'דליה אזולאי', 'חיפה'],
  ['רונן טכנולוגיות', 'פיתוח תוכנה', 'חברה בע"מ', 'noa', '2026-10-01', 'תקין', IC('gear', '#1d2733', '#9fb3c8'), 'רונן בר', 'פתח תקווה'],
  ['גל ים יבוא ושיווק', 'יבוא ושיווק', 'עוסק מורשה', 'oren', '2026-09-29', 'בטיפול', IC('wave', '#e3f0fb', '#2f7fc4'), 'גל ימיני', 'אשדוד'],
  ['תמר פתרונות כח אדם', 'השמה וכח אדם', 'חברה בע"מ', 'naama', '2026-09-27', 'תקין', IC('people', '#e9ebf3', '#3b4664'), 'תמר רוזן', 'ירושלים'],
  ['ש.ר. בנייה מתקדמת בע"מ', 'קבלנות בנייה', 'חברה בע"מ', 'maayan', '2026-10-14', 'בטיפול', IC('building', '#eef0f2', '#4a5563'), 'שמעון רז', 'באר שבע'],
  ['קבוצת נוי השקעות', 'השקעות נדל"ן', 'חברה בע"מ', 'roni', '2026-10-15', 'בטיפול', L('נ', '#efe3de', '#754733'), 'עדי נוי', 'רעננה'],
  ['סלע מערכות בע"מ', 'מערכות מידע', 'חברה בע"מ', 'hila', '2026-10-16', 'בטיפול', L('ס', '#e6edf7', '#2e4f80'), 'אבי סלע', 'נתניה'],
  ['גבי פתרונות מימון', 'ייעוץ פיננסי', 'עוסק מורשה', 'oren', '2026-10-12', 'בטיפול', L('ג', '#f6efe0', '#7a5a1c'), 'גבי לוינסון', 'מודיעין'],
  ['דין טכנולוגיות', 'אבטחת מידע', 'חברה בע"מ', 'naama', '2026-10-11', 'ממתין ללקוח', L('ד', '#ece8f4', '#4b3b78'), 'דין אברהם', 'הוד השרון'],
  ['מעיין מזון בע"מ', 'ייצור מזון', 'חברה בע"מ', 'yuval', '2026-10-10', 'תקין', IC('leaf', '#f2e0d9', '#8d4526'), 'רחל מעיין', 'קיסריה'],
  ['רום נדל"ן', 'תיווך נדל"ן', 'עוסק מורשה', 'maayan', '2026-10-13', 'תקין', L('ר', '#f1ecea', '#5b3d33'), 'רום חדד', 'נס ציונה'],
  ['מאפיות ברכה', 'מאפייה', 'עוסק מורשה', 'roni', '2026-10-07', 'בטיפול', IC('bread', '#f8eedd', '#9a6a1f'), 'ברכה עמר', 'עפולה'],
  ['טכנולוגיות ארבל', 'שירותי ענן', 'חברה בע"מ', 'hila', '2026-10-04', 'בטיפול', L('א', '#e4eef0', '#2b5d66'), 'יואב ארבל', 'יקנעם'],
]
const MORE = ['אופק שיווק דיגיטלי', 'בית קפה הנמל', 'יעקובי הובלות', 'קליניקה שקד', 'אדריכלות קו', 'מוסך הצפון', 'פרחי השרון', 'גלעד ייעוץ מס', 'אורות חשמל', 'סטודיו נגה', 'מרפאת שיניים לב', 'תבור הנדסה', 'חן אופטיקה', 'רימון הפקות', 'ספרים ועוד', 'כרמל לוגיסטיקה', 'יוגה בשדה', 'שחר אינסטלציה', 'נגרות עץ חי', 'מעבדות טל', 'זיו צילום', 'הדר קוסמטיקה', 'אלמוג תיירות', 'גפן יינות', 'מגדל אבטחה', 'שגיא משפטים', 'עמית מחשבים', 'לילך אופנה', 'בר טכנולוגיות', 'צור ניקיון', 'פלג תרגומים']
const FIELDS = ['שיווק', 'מסעדנות', 'הובלות', 'בריאות', 'אדריכלות', 'רכב', 'פרחים', 'ייעוץ', 'חשמל', 'עיצוב', 'רפואה', 'הנדסה', 'אופטיקה', 'הפקות', 'קמעונאות', 'לוגיסטיקה', 'ספורט', 'אינסטלציה', 'נגרות', 'מעבדה', 'צילום', 'קוסמטיקה', 'תיירות', 'יין', 'אבטחה', 'משפטים', 'מחשבים', 'אופנה', 'טכנולוגיה', 'ניקיון', 'תרגום']
const ROT: StaffId[] = ['maayan', 'roni', 'hila', 'oren', 'naama', 'yuval', 'dani', 'noa']
const TYPES: FileType[] = ['עוסק מורשה', 'חברה בע"מ', 'עוסק פטור']
const TINTS = [['#efe3de', '#754733'], ['#e6edf7', '#2e4f80'], ['#f6efe0', '#7a5a1c'], ['#ece8f4', '#4b3b78'], ['#f1ecea', '#5b3d33'], ['#e4eef0', '#2b5d66']]

const pad = (n: number) => String(n).padStart(2, '0')
function shift(iso: string, days: number) {
  const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function seedClients(): Client[] {
  const out: Client[] = FEATURED.map(([name, field, type, manager, last, status, logo, contact, city], i) => ({
    id: `c${i + 1}`, num: 1008 + i, name, field, type, manager, accountant: i === 0 ? 'noa' : manager, lastContact: last, status, logo, contact,
    email: i === 0 ? 'alon@studio-alon.co.il' : `office@client${i + 1}.example`, phone: i === 0 ? '050-5558899' : `05${i % 9}-555${pad(i)}${pad(i + 3)}`,
    city, since: i === 0 ? '2025-01' : `202${3 + (i % 3)}-${pad((i % 12) + 1)}`, billing: i % 3 === 1 ? 'pending' : 'ok',
    notes: i === 0 ? 'לקוח מסודר, מעביר מסמכים באופן שוטף. יש לעקוב אחר מסמכים חסרים בתחילת כל חודש.' : '',
  }))
  MORE.forEach((name, k) => {
    const i = out.length
    const [bg, fg] = TINTS[k % TINTS.length]
    out.push({
      id: `c${i + 1}`, num: 1008 + i, name, field: FIELDS[k], type: TYPES[k % 3], manager: ROT[k % ROT.length], accountant: ROT[k % ROT.length],
      lastContact: shift(TODAY, -((k * 3) % 40) - 1), status: k % 4 === 0 ? 'בטיפול' : 'תקין', logo: L(name[0], bg, fg), contact: '—',
      email: `office@client${i + 1}.example`, phone: `05${k % 9}-555${pad(k)}${pad(k + 7)}`, city: '—', since: `202${2 + (k % 4)}-${pad((k % 12) + 1)}`,
      notes: '', billing: k % 9 === 2 ? 'pending' : 'ok',
    })
  })
  return out
}

let did = 0
const D = (clientId: string, type: string, status: DocStatus, staff: StaffId, requested: string, file: Doc['file'] = 'pdf', period = PERIOD, due?: string): Doc => {
  const id = `d${++did}`
  const h: Doc['history'] = [
    { at: `${requested} 09:11`, text: 'הוקמה משימה', by: staff },
    { at: `${requested} 09:12`, text: 'נשלחה בקשה ללקוח', by: staff },
  ]
  if (status !== 'missing') h.push({ at: `${requested} 14:18`, text: status === 'review' ? 'המסמך התקבל וממתין לבדיקה' : 'המסמך התקבל במערכת', by: staff })
  return { id, clientId, type, period, staff, requested, due, status, file, size: `${(0.4 + ((did * 37) % 23) / 10).toFixed(1)} MB`, history: h.reverse() }
}

function seedDocs(): Doc[] {
  const S = 'ספטמבר 2026'
  return [
    // סטודיו אלון: 6 documents for October, 3 still missing
    D('c1', 'דפי בנק', 'received', 'dani', '2026-10-03'),
    D('c1', 'חשבוניות ספקים', 'missing', 'maayan', '2026-10-02'),
    D('c1', 'דוח מע"מ', 'review', 'dani', '2026-10-01', 'xls', S),
    D('c1', 'תלושי שכר', 'received', 'noa', '2026-09-29'),
    D('c1', 'חשבוניות הוצאות', 'missing', 'dani', '2026-10-04'),
    D('c1', 'אישורי יתרות', 'missing', 'noa', '2026-10-05', 'pdf', PERIOD, '2026-10-31'),
    D('c2', 'דוח מע"מ', 'missing', 'noa', '2026-10-06'), D('c2', 'דפי בנק', 'received', 'noa', '2026-10-02'), D('c2', 'חשבוניות לקוחות', 'received', 'noa', '2026-10-02', 'xls'),
    D('c3', 'חשבוניות הכנסות', 'received', 'roni', '2026-10-03'), D('c3', 'קבלות', 'received', 'roni', '2026-10-03', 'img'),
    D('c4', 'דפי בנק', 'missing', 'maayan', '2026-10-05'), D('c4', 'תלושי שכר', 'missing', 'maayan', '2026-10-05'), D('c4', 'חשבוניות ספקים', 'received', 'maayan', '2026-10-02'), D('c4', 'דוח רווח והפסד', 'review', 'oren', '2026-10-04', 'xls', S),
    D('c5', 'חשבוניות הוצאות', 'missing', 'dani', '2026-10-01'), D('c5', 'דפי בנק', 'received', 'dani', '2026-10-01'),
    D('c6', 'דפי בנק', 'received', 'noa', '2026-10-02'), D('c6', 'דוח מע"מ', 'received', 'noa', '2026-10-02', 'xls'), D('c6', 'תלושי שכר', 'received', 'noa', '2026-10-02'),
    D('c7', 'דפי בנק', 'missing', 'oren', '2026-09-30'), D('c7', 'חשבוניות יבוא', 'missing', 'oren', '2026-09-30'), D('c7', 'רשימוני מכס', 'missing', 'oren', '2026-10-01'), D('c7', 'חשבוניות ספקים', 'missing', 'oren', '2026-10-01'), D('c7', 'דוח מע"מ', 'received', 'oren', '2026-09-28', 'xls', S),
    D('c8', 'תלושי שכר', 'received', 'naama', '2026-10-01'), D('c8', 'דוח 102', 'received', 'naama', '2026-10-01'),
    D('c9', 'דפי בנק', 'received', 'maayan', '2026-10-03'), D('c9', 'חשבוניות ספקים', 'received', 'maayan', '2026-10-03', 'xls'), D('c9', 'אישורי ניכוי', 'missing', 'maayan', '2026-10-08'),
    D('c10', 'דפי בנק', 'received', 'roni', '2026-10-02'), D('c10', 'דוח רווח והפסד', 'received', 'roni', '2026-10-02', 'xls'),
    D('c11', 'דפי בנק', 'received', 'hila', '2026-10-03'), D('c11', 'חשבוניות לקוחות', 'received', 'hila', '2026-10-03', 'xls'),
    D('c12', 'דוח רבעוני', 'review', 'oren', '2026-10-09', 'xls'), D('c12', 'דפי בנק', 'received', 'oren', '2026-10-02'),
    D('c13', 'כרטסת ספקים', 'missing', 'naama', '2026-10-10', 'xls'), D('c13', 'דפי בנק', 'received', 'naama', '2026-10-02'),
    D('c14', 'מאזן בוחן', 'received', 'yuval', '2026-10-05', 'xls'), D('c14', 'תלושי שכר', 'received', 'yuval', '2026-10-05'),
    D('c15', 'אישורי ניכוי במקור', 'received', 'maayan', '2026-10-06'), D('c15', 'דפי בנק', 'received', 'maayan', '2026-10-06'),
    D('c16', 'דוחות בנקאיים', 'received', 'noa', '2026-10-03'), D('c16', 'חשבוניות לקוחות', 'missing', 'maayan', '2026-10-01', 'xls'), D('c16', 'התאמת כרטיס אשראי', 'review', 'yuval', '2026-09-28', 'pdf', S),
    D('c17', 'דוח רווח והפסד', 'received', 'maayan', '2026-10-03', 'xls'), D('c17', 'אסמכתאות הוצאות', 'review', 'yuval', '2026-10-02', 'img'), D('c17', 'דוח מע"מ', 'missing', 'dani', '2026-09-30', 'pdf', S),
  ]
}

let tid = 0
const T = (clientId: string, title: string, staff: StaffId, due: string, status: TaskStatus, docId?: string): Task => ({ id: `t${++tid}`, clientId, title, staff, due, status, docId })

function seedTasks(clients: Client[]): Task[] {
  const list: Task[] = [
    T('c9', 'השלמת מסמכי חודש', 'maayan', '2026-10-18', 'urgent'),
    T('c10', 'בדיקת התאמת בנק', 'roni', '2026-10-18', 'urgent'),
    T('c11', 'מענה לשאלת לקוח', 'hila', '2026-10-19', 'in_progress'),
    T('c12', 'הכנת דוח רבעוני', 'oren', '2026-10-19', 'in_progress'),
    T('c13', 'בדיקת כרטסת ספקים', 'naama', '2026-10-20', 'waiting'),
    T('c14', 'אישור מאזנים להפצה', 'yuval', '2026-10-20', 'not_started'),
    T('c15', 'בדיקת ניכוי מס במקור', 'maayan', '2026-10-21', 'not_started'),
    T('c1', 'בדיקת מסמכים שהתקבלו', 'roni', '2026-10-15', 'in_progress', 'd1'),
    T('c1', 'סגירת התאמות בנק', 'maayan', '2026-10-20', 'not_started', 'd1'),
    T('c1', 'הכנת דוח מע"מ', 'hila', '2026-10-25', 'not_started'),
    T('c1', 'פגישה עם הלקוח', 'noa', '2026-10-28', 'waiting'),
    T('c2', 'בדיקת דוח מע"מ', 'noa', '2026-10-22', 'not_started'),
    T('c3', 'הפקת דוח שנתי', 'roni', '2026-10-27', 'not_started'),
    T('c4', 'התאמת תלושי שכר', 'maayan', '2026-10-22', 'in_progress'), T('c4', 'בדיקת דפי בנק', 'oren', '2026-10-23', 'waiting'), T('c4', 'הכנת דוח רווח והפסד', 'oren', '2026-10-26', 'not_started'), T('c4', 'שיחת עדכון רבעונית', 'dani', '2026-10-29', 'not_started'),
    T('c5', 'מעקב אחר חשבוניות הוצאות', 'dani', '2026-10-19', 'waiting'),
    T('c7', 'קליטת רשימוני מכס', 'oren', '2026-10-22', 'waiting'), T('c7', 'התאמת חשבוניות יבוא', 'oren', '2026-10-24', 'not_started'), T('c7', 'דוח מע"מ אוקטובר', 'hila', '2026-10-26', 'not_started'),
    T('c8', 'הפקת טופס 102', 'naama', '2026-10-15', 'done'), T('c8', 'בדיקת תלושי שכר', 'naama', '2026-10-23', 'in_progress'), T('c8', 'עדכון פרטי עובדים', 'naama', '2026-10-25', 'not_started'),
    T('c10', 'בדיקת התאמות', 'roni', '2026-10-17', 'done'),
    T('c16', 'גביית חשבוניות לקוחות', 'roni', '2026-10-22', 'waiting'),
    T('c17', 'בדיקת אסמכתאות הוצאות', 'yuval', '2026-10-21', 'in_progress'),
  ]
  // fill each team member's queue to the demo's workload picture
  const target: Partial<Record<StaffId, number>> = { maayan: 5, roni: 7, hila: 4, oren: 9, naama: 6, yuval: 3 }
  const chores = ['רישום הוצאות חודשיות', 'בדיקת כרטסת לקוח', 'הכנת דיווח מקדמות', 'עדכון הנהלת חשבונות', 'סגירת חודש', 'בדיקת קבלות', 'הכנת דוח מע"מ', 'התאמת כרטיס אשראי', 'עדכון ספר לקוחות']
  let k = 0
  for (const [s, n] of Object.entries(target) as [StaffId, number][]) {
    while (list.filter((t) => t.staff === s && t.status !== 'done').length < n) {
      const c = clients[17 + (k % (clients.length - 17))]
      list.push(T(c.id, chores[k % chores.length], s, shift(TODAY, 3 + (k % 12)), k % 3 === 0 ? 'in_progress' : 'not_started'))
      k++
    }
  }
  return list
}

function seedActivity(): Activity[] {
  return [
    { id: 'a1', at: '2026-10-18 10:24', clientId: 'c11', kind: 'doc', title: 'מעיין לוי צירפה מסמך "דפי בנק אוקטובר"', by: 'מעיין לוי', img: STAFF.maayan.img },
    { id: 'a2', at: '2026-10-18 09:48', clientId: 'c10', kind: 'task', title: 'רוני כהן השלים משימה "בדיקת התאמות"', by: 'רוני כהן', img: STAFF.roni.img },
    { id: 'a3', at: '2026-10-18 08:37', clientId: 'c12', kind: 'comment', title: 'הילה גבאי הוסיפה תגובה', by: 'הילה גבאי', img: STAFF.hila.img },
    { id: 'a4', at: '2026-10-12 10:42', clientId: 'c1', kind: 'doc', title: 'הועלה מסמך', detail: 'דפי בנק · ספטמבר 2026', by: 'על ידי אלון פרידמן' },
    { id: 'a5', at: '2026-10-08 14:21', clientId: 'c1', kind: 'mail', title: 'מייל נכנס', detail: 'שאלות לגבי חשבונית ספק', by: 'מאת אלון פרידמן' },
    { id: 'a6', at: '2026-10-05 11:17', clientId: 'c1', kind: 'call', title: 'שיחת טלפון', detail: 'עדכון על ההתקדמות', by: 'עם אלון פרידמן' },
    { id: 'a7', at: '2026-10-02 09:03', clientId: 'c1', kind: 'doc', title: 'הועלה מסמך', detail: 'חשבוניות הוצאות · עיצוב', by: 'על ידי אלון פרידמן' },
  ]
}

/* ───────── store ───────── */
type State = { clients: Client[]; docs: Doc[]; tasks: Task[]; activity: Activity[]; toast: { id: number; text: string } | null }

function seed(): State {
  did = 0; tid = 0
  const clients = seedClients()
  return { clients, docs: seedDocs(), tasks: seedTasks(clients), activity: seedActivity(), toast: null }
}

let state = seed()
const subs = new Set<() => void>()
const set = (next: Partial<State>) => { state = { ...state, ...next }; subs.forEach((f) => f()) }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

export function useDemo<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => pick(state), () => pick(state))
}

const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}` }
const ME = STAFF.noa
let aid = 100, toastId = 0

function log(clientId: string, kind: ActKind, title: string, detail?: string) {
  set({ activity: [{ id: `a${++aid}`, at: `${TODAY} ${nowTime()}`, clientId, kind, title, detail, by: ME.name, img: ME.img }, ...state.activity] })
}

export const actions = {
  toast(text: string) { set({ toast: { id: ++toastId, text } }) },
  clearToast(id: number) { if (state.toast?.id === id) set({ toast: null }) },
  reset() { state = seed(); subs.forEach((f) => f()); actions.toast('נתוני ההדגמה אופסו') },

  setTaskStatus(id: string, status: TaskStatus) {
    const t = state.tasks.find((x) => x.id === id)!
    set({ tasks: state.tasks.map((x) => (x.id === id ? { ...x, status } : x)) })
    log(t.clientId, 'task', status === 'done' ? `${ME.name} השלימה משימה "${t.title}"` : `${ME.name} עדכנה סטטוס: "${t.title}" · ${TASK_LABEL[status]}`)
    actions.toast(status === 'done' ? `המשימה "${t.title}" סומנה כהושלמה` : `הסטטוס עודכן ל"${TASK_LABEL[status]}"`)
    syncClient(t.clientId)
  },
  toggleTask(id: string) {
    const t = state.tasks.find((x) => x.id === id)!
    actions.setTaskStatus(id, t.status === 'done' ? 'not_started' : 'done')
  },
  addTask(input: Omit<Task, 'id'>) {
    const t = { ...input, id: `t${++tid}` }
    set({ tasks: [...state.tasks, t] })
    log(t.clientId, 'task', `${ME.name} הוסיפה משימה "${t.title}"`, `אחראי: ${STAFF[t.staff].name}`)
    actions.toast(`המשימה "${t.title}" נוספה`)
    syncClient(t.clientId)
  },
  setDocStatus(id: string, status: DocStatus, fileName?: string) {
    const d = state.docs.find((x) => x.id === id)!
    const text = status === 'received' ? 'המסמך סומן כהתקבל' : status === 'review' ? 'המסמך הועבר לבדיקה' : 'המסמך סומן כחסר'
    set({ docs: state.docs.map((x) => (x.id === id ? { ...x, status, localFile: fileName ?? x.localFile, history: [{ at: `${TODAY} ${nowTime()}`, text: fileName ? `נבחר קובץ מקומי: ${fileName}` : text, by: 'noa' as StaffId }, ...x.history] } : x)) })
    log(d.clientId, 'doc', `${ME.name} עדכנה מסמך "${d.type}"`, DOC_LABEL[status])
    actions.toast(fileName ? `הקובץ "${fileName}" שויך למסמך בדפדפן בלבד. לא הועלה לשרת.` : `"${d.type}": ${DOC_LABEL[status]}`)
    syncClient(d.clientId)
  },
  requestDocs(clientId: string) {
    const c = state.clients.find((x) => x.id === clientId)!
    const missing = state.docs.filter((d) => d.clientId === clientId && d.status === 'missing')
    log(clientId, 'request', 'בקשת מסמכים נרשמה', `${missing.length} מסמכים · הודעה לא נשלחה (דמו)`)
    actions.toast(`הבקשה ל${c.name} נרשמה בדמו. בדמו לא נשלחות הודעות.`)
  },
  remind(docId: string) {
    const d = state.docs.find((x) => x.id === docId)!
    set({ docs: state.docs.map((x) => (x.id === docId ? { ...x, history: [{ at: `${TODAY} ${nowTime()}`, text: 'נרשמה תזכורת ללקוח', by: 'noa' as StaffId }, ...x.history] } : x)) })
    log(d.clientId, 'request', `תזכורת על "${d.type}" נרשמה`, 'הודעה לא נשלחה (דמו)')
    actions.toast('התזכורת נרשמה. בדמו לא נשלחות הודעות.')
  },
  addDoc(clientId: string, type: string, staff: StaffId) {
    const d: Doc = { id: `d${++did}`, clientId, type, period: PERIOD, staff, requested: TODAY, status: 'missing', file: 'pdf', size: '—', history: [{ at: `${TODAY} ${nowTime()}`, text: 'נפתחה בקשה למסמך (דמו, ללא שליחה)', by: 'noa' }] }
    set({ docs: [d, ...state.docs] })
    log(clientId, 'request', `נפתחה בקשה למסמך "${type}"`, 'הודעה לא נשלחה (דמו)')
    actions.toast(`הבקשה ל"${type}" נוספה למעקב. בדמו לא נשלחות הודעות.`)
    syncClient(clientId)
    return d.id
  },
  logCall(clientId: string, note: string) {
    log(clientId, 'call', 'תיעוד שיחה', note || 'שיחה עם הלקוח')
    set({ clients: state.clients.map((c) => (c.id === clientId ? { ...c, lastContact: TODAY } : c)) })
    actions.toast('השיחה תועדה ביומן הפעילות')
  },
  addClient(name: string, type: FileType, manager: StaffId) {
    const i = state.clients.length
    const c: Client = { id: `c${i + 1}`, num: 1008 + i, name, field: '—', type, manager, accountant: manager, lastContact: TODAY, status: 'בטיפול', logo: L(name[0], '#efe3de', '#754733'), contact: '—', email: '—', phone: '—', city: '—', since: TODAY.slice(0, 7), notes: '', billing: 'ok' }
    set({ clients: [c, ...state.clients] })
    log(c.id, 'task', `${ME.name} פתחה תיק לקוח חדש`, name)
    actions.toast(`התיק של "${name}" נפתח`)
    return c.id
  },
}

// a client is "תקין" once nothing is missing and nothing is open; otherwise it is being handled
function syncClient(id: string) {
  const miss = state.docs.some((d) => d.clientId === id && d.status === 'missing')
  const open = state.tasks.some((t) => t.clientId === id && t.status !== 'done')
  set({ clients: state.clients.map((c) => (c.id !== id ? c : { ...c, status: !miss && !open ? 'תקין' : c.status === 'תקין' ? 'בטיפול' : c.status })) })
}

/* ───────── labels & selectors ───────── */
export const TASK_LABEL: Record<TaskStatus, string> = { urgent: 'דחוף', in_progress: 'בטיפול', waiting: 'ממתין למידע', not_started: 'לא התחיל', done: 'הושלם' }
export const TASK_TONE: Record<TaskStatus, string> = { urgent: 'red', in_progress: 'amber', waiting: 'blue', not_started: 'grey', done: 'green' }
export const DOC_LABEL: Record<DocStatus, string> = { missing: 'חסר', review: 'בבדיקה', received: 'התקבל' }
export const DOC_TONE: Record<DocStatus, string> = { missing: 'red', review: 'blue', received: 'green' }
export const STATUS_TONE: Record<ClientStatus, string> = { 'בטיפול': 'amber', 'תקין': 'green', 'ממתין ללקוח': 'blue' }
export const TYPE_TONE: Record<FileType, string> = { 'עוסק מורשה': 'blue', 'חברה בע"מ': 'violet', 'עוסק פטור': 'lime' }

export const open = (t: Task) => t.status !== 'done'
export const missingOf = (docs: Doc[], clientId: string) => docs.filter((d) => d.clientId === clientId && d.status === 'missing').length
export const openOf = (tasks: Task[], clientId: string) => tasks.filter((t) => t.clientId === clientId && open(t)).length

export function fmt(iso: string) { const [y, m, d] = iso.slice(0, 10).split('-'); return `${d}.${m}.${y}` }
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר']
export function monthName(ym: string) { const [y, m] = ym.split('-'); return `${MONTHS[+m - 1]} ${y}` }
export const DAYS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳']
export function dayLabel(iso: string) { const d = new Date(iso + 'T12:00:00'); return `יום ${DAYS[d.getDay()]}, ${d.getDate()} ב${MONTHS[d.getMonth()]} ${d.getFullYear()}` }
export function daysBetween(a: string, b: string) { return Math.round((new Date(b + 'T12:00:00').getTime() - new Date(a + 'T12:00:00').getTime()) / 864e5) }
export { shift }
