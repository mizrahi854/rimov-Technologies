import type { AgreementContent } from './content';

/**
 * Ready starting texts, one per kind of project, filled from the client and project.
 * Anything only the owner can decide stays as a visible [להשלים] marker; the editor will not create an agreement while one is left.
 */
export const BLANK = '[להשלים]';
export const hasBlanks = (c: AgreementContent) => JSON.stringify(c).includes('[להשלים');

export const KIND_NAME: Record<string, string> = {
  brand: 'אתר תדמית', shop: 'חנות אונליין', crm: 'מערכת ניהול', landing: 'דף נחיתה', maintenance: 'תחזוקת אתר', other: 'פרויקט כללי',
};
const INCLUDED: Record<string, [service: string, included: string][]> = {
  brand: [['עיצוב ובניית אתר', 'אפיון, עיצוב, פיתוח והתאמה לטלפון, העלאה לאוויר.']],
  shop: [['הקמת חנות אונליין', 'אפיון, עיצוב, הקמת קטלוג ועמודי מוצר, חיבור לסליקה ולמשלוחים, התאמה לטלפון והעלאה לאוויר.']],
  crm: [['בניית מערכת ניהול', 'אפיון תהליכי העבודה, עיצוב, פיתוח, הרשאות משתמשים, הדרכה והעלאה לאוויר.']],
  landing: [['עיצוב ובניית דף נחיתה', 'אפיון, עיצוב, פיתוח, טופס פנייה, התאמה לטלפון והעלאה לאוויר.']],
  maintenance: [['תחזוקת אתר', 'עדכוני תוכן, טיפול בתקלות ומעקב שוטף, לפי ההיקף שסוכם.']],
  other: [['ביצוע הפרויקט', BLANK]],
};

export interface AgreementContext { client?: string | null; project?: string | null; priceAgorot?: number | null; dueOn?: string | null; scope?: string | null }

export function agreementFor(kind: string, x: AgreementContext): AgreementContent {
  const name = KIND_NAME[kind] ?? KIND_NAME.other!;
  const price = x.priceAgorot ? `${(x.priceAgorot / 100).toLocaleString('he-IL')} ₪` : BLANK;
  const due = x.dueOn ? x.dueOn.slice(0, 10).split('-').reverse().join('.') : BLANK;
  const rows = (INCLUDED[kind] ?? INCLUDED.other!).map(([service, included]) => ({ service, included, price }));
  if (x.scope?.trim() && rows[0]) rows[0].included = x.scope.trim().slice(0, 900);
  const upkeep = kind === 'maintenance';
  return {
    docTitle: 'הסכם עבודה למתן שירותים',
    subtitle: x.project ? `${name} | ${x.project}` : name,
    parties: {
      heading: 'פרטי ההתקשרות',
      rows: [
        { label: 'ספק השירות', value: 'ינאי מזרחי | RIMOV Technologies' },
        { label: 'הלקוח', value: x.client || BLANK },
        { label: 'הפרויקט', value: x.project || name },
        { label: upkeep ? 'תקופת השירות עד' : 'מועד סיום משוער', value: due },
      ],
    },
    body: {
      heading: 'תנאי העבודה',
      items: [
        'העבודה כוללת את מה שמפורט בטבלת השירותים בסוף ההסכם. תוספת או שינוי מהותי יתומחרו מראש ויבוצעו רק אחרי אישור בכתב.',
        upkeep ? 'התשלום: [להשלים: מתי ואיך משלמים].' : 'התשלום: [להשלים: מקדמה, תשלומים ויתרה]. האתר או המערכת יועלו לאוויר לאחר השלמת התשלומים שנקבעו עד לשלב זה.',
        'הלקוח יספק תכנים, תמונות וגישות נדרשות בזמן, ומאשר שיש לו זכות להשתמש בהם. עיכוב במסירת חומרים או אישורים ידחה את לוח הזמנים בהתאם.',
        ...(upkeep ? [] : ['סבבי תיקונים הכלולים במחיר: [להשלים: כמה סבבים]. תיקון תקלות בעבודה שנמסרה אינו נחשב לסבב תיקונים.']),
        'עלויות של שירותים חיצוניים, כמו דומיין, אחסון, סליקה ורישיונות, אינן כלולות במחיר ומשולמות על ידי הלקוח, אלא אם נכתב אחרת.',
        ...(upkeep ? [] : ['לאחר התשלום המלא, זכויות השימוש בתוצר הסופי עוברות ללקוח, למעט רכיבים של צד שלישי הכפופים לתנאים שלהם.']),
        'כל צד ישמור בסודיות על מידע עסקי שקיבל במסגרת העבודה, וישתמש בו לצורך הפרויקט בלבד.',
        'כל צד רשאי לסיים את ההתקשרות בהודעה בכתב. במקרה כזה ישולם עבור העבודה שבוצעה עד מועד ההודעה.',
      ],
    },
    signatures: { heading: 'חתימות', intro: 'ולראיה באו הצדדים על החתום:', clientLabel: 'שם וחתימת הלקוח', providerLabel: 'חתימת ספק השירות' },
    services: { heading: 'שירותים ותמחור', columns: ['שירות', 'מה כלול', 'מחיר'], rows, total: { label: 'סה״כ', price } },
    footer: { left: `הסכם עבודה | ${x.project || name}`.slice(0, 110), right: 'RIMOV TECHNOLOGIES' },
    signers: { provider: { name: 'ינאי מזרחי', company: 'RIMOV Technologies', roleLabel: 'ספק השירות' }, client: { roleLabel: 'הלקוח' } },
  };
}
