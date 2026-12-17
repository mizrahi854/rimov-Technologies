/**
 * The matching questionnaire ("שאלון ההתאמה"): data model, the evaluation engine
 * (pure, runs the same in the admin test runner, the public page and the server),
 * and the starting questionnaire.
 */

export interface Capability {
  id: string;
  label: string;
  description: string;
}

export interface QuizOption {
  id: string;
  label: string;
  /** Capabilities this answer recommends. */
  adds: string[];
  /** For the industry question: which demo template this answer selects. */
  template?: string;
  /** Something to clarify in the discovery call (shown in the result and on the lead card). */
  discovery?: string;
}

export type QuestionType = 'single' | 'multi' | 'text' | 'business';

export interface QuizQuestion {
  id: string;
  label: string;
  help?: string;
  type: QuestionType;
  required: boolean;
  options: QuizOption[];
  /** Ask only when an earlier question was answered with one of these options. */
  showIf?: { questionId: string; optionIds: string[] } | null;
}

export interface QuizStep {
  id: string;
  title: string;
  questions: QuizQuestion[];
}

export interface Quiz {
  title: string;
  intro: string;
  steps: QuizStep[];
  capabilities: Capability[];
  defaultTemplate: string;
  result: {
    title: string;
    intro: string;
    discoveryTitle: string;
    /** Always discussed in the call, whatever the answers. */
    alwaysDiscovery: string[];
    cta: string;
  };
}

export type Answers = Record<string, string | string[]>;

export interface QuizResult {
  capabilities: string[];
  template: string;
  industryLabel: string | null;
  discovery: string[];
  business: string;
}

const asList = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);

export function isVisible(q: QuizQuestion, answers: Answers) {
  if (!q.showIf || !q.showIf.questionId) return true;
  const given = asList(answers[q.showIf.questionId]);
  return q.showIf.optionIds.some((o) => given.includes(o));
}

export function visibleSteps(quiz: Quiz, answers: Answers) {
  return quiz.steps
    .map((s) => ({ ...s, questions: s.questions.filter((q) => isVisible(q, answers)) }))
    .filter((s) => s.questions.length > 0);
}

export function isAnswered(q: QuizQuestion, answers: Answers) {
  const v = answers[q.id];
  if (q.type === 'text' || q.type === 'business') return typeof v === 'string' && v.trim().length > 0;
  return asList(v).some((id) => q.options.some((o) => o.id === id));
}

/** Required questions in this step that still need an answer. */
export function missingIn(step: QuizStep, answers: Answers) {
  return step.questions.filter((q) => q.required && isVisible(q, answers) && !isAnswered(q, answers)).map((q) => q.id);
}

export function evaluate(quiz: Quiz, answers: Answers): QuizResult {
  const score = new Map<string, number>();
  const discovery: string[] = [];
  let template = '';
  let industryLabel: string | null = null;
  let business = '';
  for (const step of quiz.steps) {
    for (const q of step.questions) {
      if (!isVisible(q, answers)) continue;
      if (q.type === 'business') {
        const v = answers[q.id];
        if (typeof v === 'string') business = v.trim().slice(0, 120);
        continue;
      }
      if (q.type === 'text') continue;
      for (const id of asList(answers[q.id])) {
        const o = q.options.find((x) => x.id === id);
        if (!o) continue;
        o.adds.forEach((c, i) => score.set(c, (score.get(c) ?? 0) + (o.adds.length - i)));
        if (o.discovery && !discovery.includes(o.discovery)) discovery.push(o.discovery);
        if (o.template && !template) {
          template = o.template;
          industryLabel = o.label;
        }
      }
    }
  }
  const known = new Set(quiz.capabilities.map((c) => c.id));
  const capabilities = [...score.entries()]
    .filter(([id]) => known.has(id))
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id)
    .slice(0, 6);
  for (const d of quiz.result.alwaysDiscovery) if (d && !discovery.includes(d)) discovery.push(d);
  return { capabilities, template: template || quiz.defaultTemplate, industryLabel, discovery, business };
}

/** Light structural check before publishing. Returns human-readable problems. */
export function validateQuiz(quiz: Quiz): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const order: string[] = [];
  const caps = new Set(quiz.capabilities.map((c) => c.id));
  if (!quiz.steps.length) problems.push('אין שלבים בשאלון');
  for (const s of quiz.steps) {
    if (!s.questions.length) problems.push(`השלב "${s.title || 'ללא שם'}" ריק`);
    for (const q of s.questions) {
      if (ids.has(q.id)) problems.push(`מזהה שאלה כפול: ${q.id}`);
      ids.add(q.id);
      if (!q.label.trim()) problems.push('יש שאלה בלי נוסח');
      if ((q.type === 'single' || q.type === 'multi') && q.options.length < 2) problems.push(`לשאלה "${q.label}" צריך לפחות שתי תשובות`);
      for (const o of q.options) for (const c of o.adds) if (!caps.has(c)) problems.push(`התשובה "${o.label}" מפנה ליכולת שנמחקה`);
      if (q.showIf?.questionId && !order.includes(q.showIf.questionId)) problems.push(`השאלה "${q.label}" תלויה בשאלה שלא מופיעה לפניה`);
      order.push(q.id);
    }
  }
  return [...new Set(problems)];
}

export function newId(prefix: string) {
  return `${prefix}${Math.random().toString(36).slice(2, 8)}`;
}

// ───────────────────────── Starting questionnaire ─────────────────────────

export const DEFAULT_CAPABILITIES: Capability[] = [
  { id: 'clients', label: 'ניהול לקוחות', description: 'תיק לקוח אחד עם פרטים, היסטוריה, מסמכים ושיחות.' },
  { id: 'leads', label: 'ריכוז פניות', description: 'פניות מהאתר, מהטלפון ומהרשתות נכנסות למקום אחד עם מקור וסטטוס.' },
  { id: 'followups', label: 'מעקב ומשימות המשך', description: 'כל פנייה מקבלת אחראי ותאריך לחזרה, ושום לקוח לא נשכח.' },
  { id: 'appointments', label: 'יומן תורים', description: 'קביעת תורים, שינויים וביטולים בתצוגת יום ושבוע.' },
  { id: 'reminders', label: 'תזכורות אוטומטיות', description: 'הודעת תזכורת ללקוח לפני תור, תשלום או מסמך שחסר.' },
  { id: 'field', label: 'קריאות שירות וטכנאים', description: 'פתיחת קריאה, הקצאת טכנאי ומעקב עד הסגירה.' },
  { id: 'properties', label: 'ניהול נכסים', description: 'מאגר נכסים עם סטטוס, מחיר, תמונות ומתעניינים.' },
  { id: 'documents', label: 'איסוף מסמכים', description: 'רשימת מסמכים חסרים לכל לקוח ומעקב אחרי ההשלמה.' },
  { id: 'invoices', label: 'חשבוניות וגבייה', description: 'מי שילם, מי חייב וכמה, במבט אחד.' },
  { id: 'reports', label: 'דוחות', description: 'הכנסות, פניות וביצועים לפי חודש ולפי עובד.' },
  { id: 'team', label: 'צוות והרשאות', description: 'כל עובד רואה ומטפל במה שרלוונטי לו.' },
];

export const DEFAULT_QUIZ: Quiz = {
  title: 'איזו מערכת מתאימה לעסק שלך?',
  intro: 'כמה שאלות קצרות על העסק ועל מה שקורה בו היום. בסוף תראו הדמיה של מערכת עם השם של העסק שלכם.',
  defaultTemplate: 'services',
  capabilities: DEFAULT_CAPABILITIES,
  result: {
    title: 'זה מה שהמערכת שלך צריכה לעשות',
    intro: 'לפי התשובות שלך בחרנו את היכולות שיחסכו לך הכי הרבה זמן. ההדמיה מראה איך זה ייראה עם השם של העסק שלך.',
    discoveryTitle: 'מה נברר יחד בשיחת האפיון',
    alwaysDiscovery: ['מי בצוות ישתמש במערכת ומה כל אחד צריך לראות'],
    cta: 'לצפייה בהדמיה',
  },
  steps: [
    {
      id: 'business',
      title: 'העסק',
      questions: [
        {
          id: 'industry',
          label: 'מה סוג העסק?',
          type: 'single',
          required: true,
          options: [
            { id: 'clinic', label: 'קליניקה או מטפלים', adds: ['appointments', 'reminders', 'clients'], template: 'clinic' },
            { id: 'realty', label: 'תיווך נדל״ן', adds: ['properties', 'leads', 'followups'], template: 'realty' },
            { id: 'accounting', label: 'משרד רואי חשבון או הנהלת חשבונות', adds: ['documents', 'clients', 'reminders'], template: 'accounting' },
            { id: 'field', label: 'שירותי שטח וטכנאים', adds: ['field', 'clients'], template: 'field' },
            { id: 'services', label: 'עסק שירות אחר', adds: ['clients', 'followups', 'leads'], template: 'services' },
          ],
        },
        { id: 'business_name', label: 'איך קוראים לעסק?', help: 'השם יופיע בהדמיה.', type: 'business', required: true, options: [] },
        {
          id: 'team_size',
          label: 'כמה אנשים עובדים בעסק?',
          type: 'single',
          required: true,
          options: [
            { id: 'solo', label: 'רק אני', adds: [] },
            { id: 'small', label: '2 עד 5', adds: ['followups'] },
            { id: 'mid', label: '6 עד 20', adds: ['team', 'reports'] },
            { id: 'large', label: 'יותר מ־20', adds: ['team', 'reports'], discovery: 'הרשאות לפי מחלקות ותפקידים' },
          ],
        },
      ],
    },
    {
      id: 'today',
      title: 'מה קורה היום',
      questions: [
        {
          id: 'pains',
          label: 'מה מעכב אתכם היום? אפשר לבחור כמה',
          type: 'multi',
          required: true,
          options: [
            { id: 'forget', label: 'שוכחים לחזור ללקוחות', adds: ['followups', 'clients'] },
            { id: 'scattered', label: 'פניות מגיעות מכמה מקומות ונאבדות', adds: ['leads', 'followups'] },
            { id: 'phone_booking', label: 'קביעת תורים בטלפון ובהודעות', adds: ['appointments', 'reminders'] },
            { id: 'no_numbers', label: 'לא רואים כמה נכנס החודש', adds: ['reports', 'invoices'] },
            { id: 'chasing_docs', label: 'רודפים אחרי מסמכים מלקוחות', adds: ['documents', 'reminders'] },
            { id: 'where_tech', label: 'לא ברור איזה טכנאי נמצא איפה', adds: ['field'] },
          ],
        },
        {
          id: 'clinic_booking',
          label: 'איך קובעים תורים היום?',
          type: 'single',
          required: true,
          showIf: { questionId: 'industry', optionIds: ['clinic'] },
          options: [
            { id: 'phone', label: 'בטלפון ובוואטסאפ', adds: ['appointments', 'reminders'] },
            { id: 'gcal', label: 'ביומן גוגל', adds: ['appointments'], discovery: 'סנכרון דו־כיווני עם יומן גוגל' },
            { id: 'system', label: 'במערכת קיימת', adds: ['appointments'], discovery: 'העברת נתונים מהמערכת הקיימת' },
          ],
        },
        {
          id: 'field_volume',
          label: 'כמה קריאות שירות יש בשבוע?',
          type: 'single',
          required: true,
          showIf: { questionId: 'industry', optionIds: ['field'] },
          options: [
            { id: 'low', label: 'עד 20', adds: ['field'] },
            { id: 'mid', label: '20 עד 100', adds: ['field', 'reminders'] },
            { id: 'high', label: 'יותר מ־100', adds: ['field', 'reports', 'team'], discovery: 'שיבוץ טכנאים לפי אזור וזמינות' },
          ],
        },
        {
          id: 'realty_focus',
          label: 'מה הכי חשוב לנהל?',
          type: 'multi',
          required: true,
          showIf: { questionId: 'industry', optionIds: ['realty'] },
          options: [
            { id: 'listings', label: 'נכסים', adds: ['properties'] },
            { id: 'buyers', label: 'קונים ושוכרים', adds: ['clients', 'followups'] },
            { id: 'deals', label: 'עסקאות ועמלות', adds: ['reports', 'invoices'] },
          ],
        },
        {
          id: 'accounting_docs',
          label: 'איך מגיעים אליכם מסמכים מלקוחות?',
          type: 'single',
          required: true,
          showIf: { questionId: 'industry', optionIds: ['accounting'] },
          options: [
            { id: 'mail', label: 'במייל ובוואטסאפ', adds: ['documents', 'reminders'] },
            { id: 'portal', label: 'דרך פורטל קיים', adds: ['documents'], discovery: 'חיבור לפורטל המסמכים הקיים' },
            { id: 'paper', label: 'בעיקר על נייר', adds: ['documents', 'clients'] },
          ],
        },
      ],
    },
    {
      id: 'tools',
      title: 'חיבורים',
      questions: [
        {
          id: 'tools',
          label: 'במה אתם כבר משתמשים?',
          help: 'לא חובה. עוזר לנו לדעת מה לחבר.',
          type: 'multi',
          required: false,
          options: [
            { id: 'whatsapp', label: 'וואטסאפ עסקי', adds: ['reminders'], discovery: 'שליחת הודעות דרך WhatsApp Business' },
            { id: 'invoices_tool', label: 'תוכנה להפקת חשבוניות', adds: ['invoices'], discovery: 'חיבור לתוכנת החשבוניות' },
            { id: 'gcal', label: 'יומן גוגל', adds: [], discovery: 'סנכרון עם יומן גוגל' },
            { id: 'excel', label: 'אקסל או גוגל שיטס', adds: ['clients'], discovery: 'ייבוא הנתונים הקיימים מהגיליונות' },
            { id: 'none', label: 'כלום עדיין', adds: [] },
          ],
        },
      ],
    },
  ],
};
