import type { NextRequest } from 'next/server';
import { DbError, anonRpc } from '@/server/session';
import { allow, json, readJson, str } from '@/server/site-public';

export const dynamic = 'force-dynamic';

/**
 * Public lead intake: the site's contact form, service pages and "request a call"
 * from a demo. Body (JSON): {name|contactName, phone, email, message, businessName,
 * source: contact|service, service, demoToken, website (honeypot)}.
 */
export async function POST(req: NextRequest) {
  if (!(await allow(req, 'lead', 6))) return json({ ok: false, error: 'יותר מדי פניות בדקה. נסו שוב בעוד רגע' }, 429);
  const b = await readJson(req, 12_000);
  if (!b) return json({ ok: false, error: 'הבקשה לא תקינה' }, 400);
  // Bots fill every field, people never see this one.
  if (str(b.website, 200)) return json({ ok: true });

  const phone = str(b.phone, 40);
  const email = str(b.email, 200).toLowerCase();
  if (phone && !/^[0-9+\-()\s]{7,20}$/.test(phone)) return json({ ok: false, error: 'מספר הטלפון לא תקין' }, 422);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: 'כתובת המייל לא תקינה' }, 422);
  if (!phone && !email) return json({ ok: false, error: 'צריך טלפון או מייל כדי שנחזור אליכם' }, 422);

  const demoToken = str(b.demoToken, 40);
  const source = b.source === 'service' ? 'service' : 'contact';
  try {
    const r = await anonRpc<{ lead: string; again: boolean }>('site_public_lead', {
      p_data: {
        source: demoToken ? 'quiz' : source,
        sourceDetail: str(b.service, 120) || (demoToken ? 'בקשת שיחה מההדמיה' : ''),
        businessName: str(b.businessName, 120),
        contactName: str(b.contactName, 120) || str(b.name, 120),
        phone,
        email,
        message: str(b.message, 4000),
        demoToken: /^[0-9a-f]{32}$/.test(demoToken) ? demoToken : '',
      },
    });
    return json({ ok: true, again: r.again });
  } catch (e) {
    if (e instanceof DbError && e.code === 'invalid') return json({ ok: false, error: 'הפרטים לא תקינים' }, 422);
    console.error('[site lead] failed:', e instanceof DbError ? e.code : 'unknown');
    return json({ ok: false, error: 'השליחה נכשלה. נסו שוב או כתבו לנו בוואטסאפ' }, 503);
  }
}

export function GET() {
  return json({ ok: false, error: 'השתמשו ב־POST' }, 405);
}
