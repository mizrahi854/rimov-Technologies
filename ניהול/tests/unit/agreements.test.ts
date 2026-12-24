import { describe, expect, it } from 'vitest';
import { canonicalJson, ContentError, DEFAULT_CONTENT, parseContent } from '@/lib/agreements/content';
import { fmtDate, fmtDateTime } from '@/lib/agreements/format';
import { hashContent, hashToken, newToken, TOKEN_SHAPE } from '@/lib/agreements/hash';
import { agreementFor, hasBlanks, KIND_NAME } from '@/lib/agreements/templates';
import { badgeKind, badgeText, pdfFileName } from '@/lib/agreements/types';
import { parseSignature } from '@/server/agreements/data';

describe('agreement content is verbatim', () => {
  const c = DEFAULT_CONTENT;
  it('keeps every character of the source text (gershayim ״, maqaf ־, ₪)', () => {
    expect(c.docTitle).toBe('הסכם עבודה למתן שירותים');
    expect(c.subtitle).toBe('ניהול אתר ופנייה יזומה לעסקים | Rentus');
    expect(c.parties.heading).toBe('פרטי ההתקשרות');
    expect(c.parties.rows).toEqual([
      { label: 'ספק השירות', value: 'ינאי מזרחי | RIMOV Technologies' },
      { label: 'הלקוח', value: 'גלעד שעשוע' },
      { label: 'האתר', value: 'rentus.co.il' },
      { label: 'ניהול עד', value: '1 בינואר 2027' },
    ]);
    expect(c.body.heading).toBe('תשלום, הוספת עסקים והמשך עבודה');
    expect(c.body.items).toEqual([
      'סה״כ לשני השירותים: 398 ₪. כל תשלום שכבר שולם יקוזז מהשירות שעבורו שולם. הארכת הניהול או סבב פניות נוסף טעונים אישור מראש בכתב.',
      'הוספת עסקים: ינאי יעביר לגלעד לאישור את נוסח הפנייה לפני השליחה. לעסקים שהסכימו, ינאי יעביר לגלעד את פרטי העסק ואת האישור בכתב. גלעד יעלה את העסקים לאתר. העלאה על ידי ינאי תתומחר מראש אם תתבקש. מספר הפניות הוא יעד, ומספר המצטרפים תלוי בתגובות העסקים.',
      'גלעד יספק את הגישה והחומרים הדרושים לניהול האתר. פיתוח חדש, שינויים מהותיים ועלויות של שירותים חיצוניים יתומחרו בנפרד ויבוצעו לאחר אישור בכתב.',
    ]);
    expect(c.signatures).toEqual({ heading: 'חתימות', intro: 'ולראיה באו הצדדים על החתום:', clientLabel: 'שם וחתימת הלקוח', providerLabel: 'חתימת ספק השירות' });
    expect(c.services.heading).toBe('שירותים ותמחור');
    expect(c.services.columns).toEqual(['שירות', 'מה כלול', 'מחיר']);
    expect(c.services.rows).toEqual([
      { service: 'פנייה יזומה', included: 'איתור ופנייה במייל לכ־300 עד 350 עסקי השכרה רלוונטיים, ריכוז התשובות והעברת פרטי העסקים שהסכימו לפרסום.', price: '199 ₪ לסבב אחד' },
      { service: 'ניהול האתר', included: 'תחזוקה שוטפת, טיפול בתקלות, עדכוני תוכן ושיפורי תצוגה ותפקוד לפי תיאום עד 1 בינואר 2027.', price: '199 ₪ לתקופה' },
    ]);
    expect(c.services.total).toEqual({ label: 'סה״כ לשני השירותים', price: '398 ₪' });
    expect(c.footer).toEqual({ left: 'הסכם עבודה | Rentus', right: 'RIMOV TECHNOLOGIES' });
  });

  it('uses the exact Unicode characters', () => {
    const all = JSON.stringify(c);
    expect(all).toContain('״'); // ״
    expect(all).toContain('־'); // ־
    expect(all).toContain('₪'); // ₪
    expect(all).not.toContain('"'.repeat(3));
    expect(c.services.total.label).toBe('סה״כ לשני השירותים');
    expect(c.services.rows[0]!.included).toContain('לכ־300');
  });

  it('has no parent/guardian signer: only a client and a provider', () => {
    expect(Object.keys(c.signers).sort()).toEqual(['client', 'provider']);
    expect(JSON.stringify(c)).not.toMatch(/הורה|אפוטרופוס/);
  });

  it('survives validation unchanged', () => {
    expect(parseContent(JSON.parse(JSON.stringify(c)))).toEqual(c);
    expect(() => parseContent({ ...c, docTitle: '' })).toThrow(ContentError);
    expect(() => parseContent({ ...c, services: { ...c.services, columns: ['a', 'b'] } })).toThrow(ContentError);
  });
});

describe('hashing', () => {
  it('canonical JSON sorts keys at every level', () => {
    expect(canonicalJson({ b: 1, a: { d: [3, { y: 1, x: 2 }], c: null } })).toBe('{"a":{"c":null,"d":[3,{"x":2,"y":1}]},"b":1}');
  });
  it('the content hash is stable regardless of key order and changes with any character', () => {
    const h = hashContent(DEFAULT_CONTENT);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    const flip = (v: unknown): unknown => Array.isArray(v) ? v.map(flip) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, flip(x)])) : v;
    const shuffled = flip(DEFAULT_CONTENT) as typeof DEFAULT_CONTENT;
    expect(Object.keys(shuffled)[0]).not.toBe(Object.keys(DEFAULT_CONTENT)[0]);
    expect(hashContent(shuffled)).toBe(h);
    expect(hashContent({ ...DEFAULT_CONTENT, subtitle: DEFAULT_CONTENT.subtitle + '.' })).not.toBe(h);
  });
  it('tokens are 256-bit, url-safe, and only their hash is derived for storage', () => {
    const t = newToken();
    expect(t).toMatch(TOKEN_SHAPE);
    expect(newToken()).not.toBe(t);
    expect(hashToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(t)).not.toContain(t);
  });
});

describe('signature input', () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(400, 7)]).toString('base64');
  it('accepts a PNG data URL and rejects everything else', () => {
    expect(parseSignature(`data:image/png;base64,${png}`)).toBe(png);
    expect(parseSignature(`data:image/jpeg;base64,${png}`)).toBeNull();
    expect(parseSignature(`data:image/svg+xml;base64,${png}`)).toBeNull();
    expect(parseSignature(`data:image/png;base64,${Buffer.alloc(400, 1).toString('base64')}`)).toBeNull(); // not a PNG header
    expect(parseSignature(`data:image/png;base64,${'A'.repeat(300_001)}`)).toBeNull(); // too big
    expect(parseSignature('<script>')).toBeNull();
    expect(parseSignature(42)).toBeNull();
  });
});

describe('ready templates', () => {
  it('fills every kind from the project and never guesses a price', () => {
    for (const k of Object.keys(KIND_NAME)) {
      expect(() => parseContent(agreementFor(k, {}))).not.toThrow();
      expect(hasBlanks(agreementFor(k, {}))).toBe(true);
    }
    const c = agreementFor('shop', { client: 'לקוח', project: 'חנות', priceAgorot: 450000, dueOn: '2027-02-01' });
    expect(c.services.total.price).toBe('4,500 ₪');
    expect(c.parties.rows[1]!.value).toBe('לקוח');
  });
});

describe('formatting and labels', () => {
  it('formats in Asia/Jerusalem', () => {
    expect(fmtDate('2026-12-07T22:30:00Z')).toBe('08.12.2026');
    expect(fmtDateTime('2026-07-01T10:05:00Z')).toBe('01.07.2026 13:05');
  });
  it('badge variants', () => {
    expect(badgeText(badgeKind('pending', {}))).toBe('ממתין לחתימות');
    expect(badgeText(badgeKind('pending', { client: 1 }))).toBe('נחתם חלקית — ממתין לחתימת ינאי');
    expect(badgeText(badgeKind('pending', { provider: 1 }))).toBe('נחתם חלקית — ממתין לחתימת הלקוח');
    expect(badgeText(badgeKind('completed', { client: 1, provider: 1 }))).toBe('נחתם במלואו');
    expect(badgeText(badgeKind('superseded', {}))).toBe('הוחלף בגרסה חדשה');
  });
  it('names the file as required', () => {
    expect(pdfFileName('RM-4B48F2', 2)).toBe('RIMOV-Agreement-v2-RM-4B48F2.pdf');
  });
});
