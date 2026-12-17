// Vercel serverless function (Node) — POST /api/track. מקבל אירועים מ-rimov-track.js ושומר ב-Supabase.
// משתני סביבה (בשרת בלבד): SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SITE_ORIGIN (למשל https://example.co.il)
const WINDOW_MS = 60_000, MAX_PER_WINDOW = 60;
const hits = new Map(); // rate limit בסיסי לפי IP (לזיכרון של instance; לעומס גבוה — Upstash/Vercel KV)
const TYPES = new Set(['visit','page_view','click','consent_accept','consent_reject','consent_custom','consent_withdraw']);
const ANON = new Set(['consent_accept','consent_reject','consent_custom','consent_withdraw']);
const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : null);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const origin = req.headers.origin || '';
  if (process.env.SITE_ORIGIN && origin && origin !== process.env.SITE_ORIGIN) return res.status(403).end(); // same-origin בלבד
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  const now = Date.now(), h = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (h.length >= MAX_PER_WINDOW) return res.status(429).end();
  h.push(now); hits.set(ip, h);

  let body = req.body; if (typeof body === 'string') { try { body = JSON.parse(body); } catch { return res.status(400).end(); } }
  const list = Array.isArray(body?.events) ? body.events.slice(0, 20) : [];
  const rows = [];
  for (const e of list) {
    if (!e || !TYPES.has(e.type)) continue;
    const anon = ANON.has(e.type) && e.type !== 'consent_accept' && e.type !== 'consent_custom'; // דחייה/ביטול — בלי מזהה
    rows.push({
      type: e.type,
      visitor_id: anon ? null : s(e.visitor_id, 40),
      session_id: anon ? null : s(e.session_id, 40),
      path: s(e.path, 200), referrer: s(e.referrer, 100), target: s(e.target, 120),
      device: ['mobile','tablet','desktop'].includes(e.device) ? e.device : null,
      consent_v: Number.isInteger(e.consent_v) ? e.consent_v : null,
      meta: {},
    });
  }
  if (!rows.length) return res.status(204).end();
  const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/site_events`, {
    method: 'POST',
    headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(rows),
  });
  return res.status(r.ok ? 204 : 502).end(); // אין IP ו-User-Agent שמורים; לא מחזירים פרטי שגיאה
}
