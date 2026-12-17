/**
 * The agreement text as structured data (never HTML). Every agreement version stores its OWN copy of
 * this object in the database; what gets signed is that stored copy, identified by contentHash.
 * DEFAULT_CONTENT is only the starting point for a new agreement — do not edit the strings casually,
 * tests assert them character by character (״ gershayim, ־ maqaf, ₪).
 */
export type Role = 'client' | 'provider';

export interface AgreementContent {
  docTitle: string;
  subtitle: string;
  parties: { heading: string; rows: { label: string; value: string }[] };
  body: { heading: string; items: string[] };
  signatures: { heading: string; intro: string; clientLabel: string; providerLabel: string };
  services: {
    heading: string;
    columns: [string, string, string];
    rows: { service: string; included: string; price: string }[];
    total: { label: string; price: string };
  };
  footer: { left: string; right: string };
  /** Signer setup: part of the hashed content. The provider's name comes from here, never from a request. */
  signers: {
    provider: { name: string; company: string; roleLabel: string };
    client: { roleLabel: string };
  };
}

export const DEFAULT_CONTENT: AgreementContent = {
  docTitle: 'הסכם עבודה למתן שירותים',
  subtitle: 'ניהול אתר ופנייה יזומה לעסקים | Rentus',
  parties: {
    heading: 'פרטי ההתקשרות',
    rows: [
      { label: 'ספק השירות', value: 'ינאי מזרחי | RIMOV Technologies' },
      { label: 'הלקוח', value: 'גלעד שעשוע' },
      { label: 'האתר', value: 'rentus.co.il' },
      { label: 'ניהול עד', value: '1 בינואר 2027' },
    ],
  },
  body: {
    heading: 'תשלום, הוספת עסקים והמשך עבודה',
    items: [
      'סה״כ לשני השירותים: 398 ₪. כל תשלום שכבר שולם יקוזז מהשירות שעבורו שולם. הארכת הניהול או סבב פניות נוסף טעונים אישור מראש בכתב.',
      'הוספת עסקים: ינאי יעביר לגלעד לאישור את נוסח הפנייה לפני השליחה. לעסקים שהסכימו, ינאי יעביר לגלעד את פרטי העסק ואת האישור בכתב. גלעד יעלה את העסקים לאתר. העלאה על ידי ינאי תתומחר מראש אם תתבקש. מספר הפניות הוא יעד, ומספר המצטרפים תלוי בתגובות העסקים.',
      'גלעד יספק את הגישה והחומרים הדרושים לניהול האתר. פיתוח חדש, שינויים מהותיים ועלויות של שירותים חיצוניים יתומחרו בנפרד ויבוצעו לאחר אישור בכתב.',
    ],
  },
  signatures: {
    heading: 'חתימות',
    intro: 'ולראיה באו הצדדים על החתום:',
    clientLabel: 'שם וחתימת הלקוח',
    providerLabel: 'חתימת ספק השירות',
  },
  services: {
    heading: 'שירותים ותמחור',
    columns: ['שירות', 'מה כלול', 'מחיר'],
    rows: [
      {
        service: 'פנייה יזומה',
        included: 'איתור ופנייה במייל לכ־300 עד 350 עסקי השכרה רלוונטיים, ריכוז התשובות והעברת פרטי העסקים שהסכימו לפרסום.',
        price: '199 ₪ לסבב אחד',
      },
      {
        service: 'ניהול האתר',
        included: 'תחזוקה שוטפת, טיפול בתקלות, עדכוני תוכן ושיפורי תצוגה ותפקוד לפי תיאום עד 1 בינואר 2027.',
        price: '199 ₪ לתקופה',
      },
    ],
    total: { label: 'סה״כ לשני השירותים', price: '398 ₪' },
  },
  footer: { left: 'הסכם עבודה | Rentus', right: 'RIMOV TECHNOLOGIES' },
  signers: {
    provider: { name: 'ינאי מזרחי', company: 'RIMOV Technologies', roleLabel: 'ספק השירות' },
    client: { roleLabel: 'הלקוח' },
  },
};

// ───────────────────────── Canonical JSON + hash (isomorphic helpers) ─────────────────────────

/** JSON with object keys sorted at every level, so the same content always serialises identically. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
    .join(',')}}`;
}

// ───────────────────────── Validation ─────────────────────────

const str = (v: unknown, max: number, field: string, min = 1): string => {
  if (typeof v !== 'string') throw new ContentError(field);
  const s = v.replace(/\r\n/g, '\n').trim();
  if (s.length < min || s.length > max) throw new ContentError(field);
  return s;
};
const arr = (v: unknown, max: number, field: string): unknown[] => {
  if (!Array.isArray(v) || v.length > max) throw new ContentError(field);
  return v;
};
const obj = (v: unknown, field: string): Record<string, unknown> => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new ContentError(field);
  return v as Record<string, unknown>;
};

export class ContentError extends Error {
  constructor(public field: string) {
    super(`invalid content: ${field}`);
  }
}

/** Validates (and trims) untrusted content from the admin editor into a well-formed AgreementContent. */
export function parseContent(input: unknown): AgreementContent {
  const c = obj(input, 'content');
  const parties = obj(c.parties, 'parties');
  const body = obj(c.body, 'body');
  const sig = obj(c.signatures, 'signatures');
  const svc = obj(c.services, 'services');
  const foot = obj(c.footer, 'footer');
  const signers = obj(c.signers, 'signers');
  const provider = obj(signers.provider, 'signers.provider');
  const client = obj(signers.client, 'signers.client');
  const cols = arr(svc.columns, 3, 'services.columns');
  if (cols.length !== 3) throw new ContentError('services.columns');
  const total = obj(svc.total, 'services.total');
  return {
    docTitle: str(c.docTitle, 120, 'docTitle'),
    subtitle: str(c.subtitle, 200, 'subtitle'),
    parties: {
      heading: str(parties.heading, 120, 'parties.heading'),
      rows: arr(parties.rows, 12, 'parties.rows').map((r, i) => {
        const o = obj(r, `parties.rows.${i}`);
        return { label: str(o.label, 60, `parties.rows.${i}.label`), value: str(o.value, 200, `parties.rows.${i}.value`) };
      }),
    },
    body: {
      heading: str(body.heading, 120, 'body.heading'),
      items: arr(body.items, 30, 'body.items').map((t, i) => str(t, 2000, `body.items.${i}`)),
    },
    signatures: {
      heading: str(sig.heading, 120, 'signatures.heading'),
      intro: str(sig.intro, 200, 'signatures.intro'),
      clientLabel: str(sig.clientLabel, 80, 'signatures.clientLabel'),
      providerLabel: str(sig.providerLabel, 80, 'signatures.providerLabel'),
    },
    services: {
      heading: str(svc.heading, 120, 'services.heading'),
      columns: [str(cols[0], 60, 'services.columns.0'), str(cols[1], 60, 'services.columns.1'), str(cols[2], 60, 'services.columns.2')],
      rows: arr(svc.rows, 20, 'services.rows').map((r, i) => {
        const o = obj(r, `services.rows.${i}`);
        return {
          service: str(o.service, 120, `services.rows.${i}.service`),
          included: str(o.included, 1000, `services.rows.${i}.included`),
          price: str(o.price, 80, `services.rows.${i}.price`),
        };
      }),
      total: { label: str(total.label, 120, 'services.total.label'), price: str(total.price, 80, 'services.total.price') },
    },
    footer: { left: str(foot.left, 120, 'footer.left'), right: str(foot.right, 120, 'footer.right') },
    signers: {
      provider: {
        name: str(provider.name, 120, 'signers.provider.name'),
        company: str(provider.company, 120, 'signers.provider.company'),
        roleLabel: str(provider.roleLabel, 60, 'signers.provider.roleLabel'),
      },
      client: { roleLabel: str(client.roleLabel, 60, 'signers.client.roleLabel') },
    },
  };
}
