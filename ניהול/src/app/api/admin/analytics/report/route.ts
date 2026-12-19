import type { NextRequest } from 'next/server';
import { dayLong, delta, fmt, fmtDur, isDay, pageName, pct, shiftDay, todayIL, channelLabel, type Overview, type PageRow } from '@/lib/site/analytics';
import { WORDMARK_PATH, WORDMARK_VIEWBOX } from '@/components/wordmark-path';
import { dbFail, fail, privateHeaders } from '@/server/agreements/http';
import { esc, fontFaces, launchBrowser } from '@/server/agreements/pdf';
import { getUser, rpc } from '@/server/session';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const txt = (v: string | null, n: number) => (v ?? '').replace(/[\u0000-\u001F]/g, '').trim().slice(0, n);

function bars(series: Overview['series']) {
  const W = 700, H = 120, max = Math.max(1, ...series.map((s) => s.visitors));
  const bw = W / Math.max(1, series.length);
  return `<svg viewBox="0 0 ${W} ${H + 18}" width="100%" role="img" aria-label="מבקרים לפי יום">${series.map((s, i) => {
    const h = Math.max(2, (s.visitors / max) * H);
    return `<rect x="${W - (i + 1) * bw + bw * 0.18}" y="${H - h}" width="${bw * 0.64}" height="${h}" rx="${Math.min(4, bw * 0.3)}" fill="#121411"/>${s.leads ? `<circle cx="${W - (i + 0.5) * bw}" cy="${H - h - 8}" r="4" fill="#d5ff3f" stroke="#121411" stroke-width="1"/>` : ''}`;
  }).join('')}</svg>`;
}

export async function GET(req: NextRequest) {
  try {
    const user = await getUser();
    if (!user) return fail(401, 'צריך להתחבר', 'unauthorized');
    const sp = req.nextUrl.searchParams;
    const to = isDay(sp.get('to')) ? sp.get('to')! : todayIL();
    const from = isDay(sp.get('from')) ? sp.get('from')! : shiftDay(to, -29);
    if (from > to) return fail(422, 'טווח לא תקין', 'invalid');
    const f = { channel: txt(sp.get('channel'), 30), campaign: txt(sp.get('campaign'), 80), landing: txt(sp.get('landing'), 200), device: txt(sp.get('device'), 12) };
    const group = ['day', 'week', 'month'].includes(sp.get('group') ?? '') ? sp.get('group')! : 'day';
    const base = { p_from: from, p_to: to, p_f: f };
    const [ov, pages, rep] = await Promise.all([
      rpc<Overview>('analytics_overview', base),
      rpc<PageRow[]>('analytics_pages', base),
      rpc<{ rows: { period: string; visitors: number; sessions: number; pageviews: number; avgS: number; leads: number; whatsapp: number; phone: number; email: number }[] }>('analytics_report', { ...base, p_group: group }),
    ]);
    const { cur, prev } = ov;
    const kpi = (label: string, c: number, p: number, fv: (n: number) => string = fmt) => {
      const d = delta(c, p);
      return `<tr><td>${esc(label)}</td><td class="n">${fv(c)}</td><td class="n">${fv(p)}</td><td class="n ${d.dir}">${d.pct == null ? 'חדש' : `${d.pct > 0 ? '+' : ''}${d.pct}%`}</td></tr>`;
    };
    const filtersText = [f.channel && `מקור: ${channelLabel(f.channel)}`, f.campaign && `קמפיין: ${f.campaign}`, f.landing && `נחיתה: ${pageName(f.landing)}`, f.device && `מכשיר: ${f.device}`].filter(Boolean).join(' · ');
    const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>דוח אנליטיקה RIMOV</title><style>${fontFaces([400, 500, 700, 800])}
*{box-sizing:border-box}html,body{margin:0;background:#fff;color:#121411;font-family:'Heebo',sans-serif;font-size:11.5px;line-height:1.5}
.top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #121411;padding-bottom:12px;margin-bottom:16px}
.logo{width:150px;color:#121411}h1{margin:0;font-size:22px;font-weight:800;letter-spacing:-.01em}.sub{color:#5d5e66;margin-top:3px}
h2{font-size:13px;margin:20px 0 8px;font-weight:800}
.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.card{border:1px solid #e1e3dc;border-radius:12px;padding:10px 12px}
.card b{display:block;font-size:20px;font-weight:500;letter-spacing:-.02em}.card span{color:#5d5e66;font-size:10.5px}
.card.hero{background:#121411;color:#fff;border-color:#121411}.card.hero span{color:#cfd1c8}
table{width:100%;border-collapse:collapse}th{text-align:right;color:#5d5e66;font-weight:700;font-size:10px;padding:6px 6px;border-bottom:1px solid #121411}
td{padding:6px;border-bottom:1px solid #eceee8}td.n{text-align:left;direction:ltr;font-variant-numeric:tabular-nums}td.n.up{color:#1f8a4c;font-weight:700}td.n.down{color:#c4451c;font-weight:700}
.note{color:#5d5e66;font-size:10px;margin-top:14px;border-top:1px solid #e1e3dc;padding-top:8px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:18px}
</style></head><body>
<div class="top"><div><h1>דוח אנליטיקה</h1><div class="sub">${esc(dayLong(from))} עד ${esc(dayLong(to))}${filtersText ? ` · ${esc(filtersText)}` : ''}</div><div class="sub">בהשוואה ל־${esc(dayLong(ov.range.prevFrom))} עד ${esc(dayLong(ov.range.prevTo))}</div></div>
<svg class="logo" viewBox="${WORDMARK_VIEWBOX}" fill="currentColor" role="img" aria-label="RIMOV"><path d="${WORDMARK_PATH}"/></svg></div>
<div class="cards">
<div class="card hero"><b>${fmt(cur.visitors)}</b><span>מבקרים ייחודיים</span></div><div class="card"><b>${fmt(cur.sessions)}</b><span>ביקורים</span></div>
<div class="card"><b>${fmt(cur.pageviews)}</b><span>צפיות בעמודים</span></div><div class="card"><b>${cur.avgDurationS ? fmtDur(cur.avgDurationS) : '—'}</b><span>משך ביקור ממוצע</span></div>
<div class="card"><b>${fmt(cur.leads)}</b><span>פניות חדשות</span></div><div class="card"><b>${fmt(cur.whatsapp)}</b><span>לחיצות לוואטסאפ</span></div>
<div class="card"><b>${fmt(cur.phone)}</b><span>לחיצות לטלפון</span></div><div class="card"><b>${cur.sessions ? cur.conversionRate + '%' : '—'}</b><span>שיעור המרה</span></div></div>
<h2>מבקרים לפי יום (נקודה צהובה = יום עם פנייה)</h2>${bars(ov.series)}
<h2>השוואה לתקופה קודמת</h2><table><thead><tr><th>מדד</th><th>נוכחית</th><th>קודמת</th><th>שינוי</th></tr></thead><tbody>
${kpi('מבקרים ייחודיים', cur.visitors, prev.visitors)}${kpi('ביקורים', cur.sessions, prev.sessions)}${kpi('צפיות בעמודים', cur.pageviews, prev.pageviews)}${kpi('משך ביקור ממוצע', cur.avgDurationS, prev.avgDurationS, fmtDur)}${kpi('פניות חדשות', cur.leads, prev.leads)}${kpi('לחיצות לוואטסאפ', cur.whatsapp, prev.whatsapp)}${kpi('לחיצות לטלפון', cur.phone, prev.phone)}${kpi('שיעור המרה (%)', cur.conversionRate, prev.conversionRate)}</tbody></table>
<div class="two"><div><h2>עמודים מובילים</h2><table><thead><tr><th>עמוד</th><th>צפיות</th><th>יציאה</th></tr></thead><tbody>${pages.slice(0, 8).map((p) => `<tr><td>${esc(pageName(p.path))}</td><td class="n">${fmt(p.views)}</td><td class="n">${p.visits ? p.exitRate + '%' : '—'}</td></tr>`).join('') || '<tr><td colspan="3">אין נתונים</td></tr>'}</tbody></table></div>
<div><h2>מקורות תנועה</h2><table><thead><tr><th>מקור</th><th>ביקורים</th><th>פניות</th></tr></thead><tbody>${ov.channels.map((c) => `<tr><td>${esc(channelLabel(c.channel))}</td><td class="n">${fmt(c.sessions)} (${pct(c.sessions, cur.sessions)}%)</td><td class="n">${fmt(c.leads)}</td></tr>`).join('') || '<tr><td colspan="3">אין נתונים</td></tr>'}</tbody></table></div></div>
${rep.rows.length ? `<h2>פירוט לפי ${group === 'day' ? 'יום' : group === 'week' ? 'שבוע' : 'חודש'}</h2><table><thead><tr><th>תקופה</th><th>מבקרים</th><th>ביקורים</th><th>צפיות</th><th>פניות</th></tr></thead><tbody>${rep.rows.slice(-31).reverse().map((r) => `<tr><td>${esc(dayLong(r.period))}</td><td class="n">${fmt(r.visitors)}</td><td class="n">${fmt(r.sessions)}</td><td class="n">${fmt(r.pageviews)}</td><td class="n">${fmt(r.leads)}</td></tr>`).join('')}</tbody></table>` : ''}
<p class="note">מקור הנתונים: מדידה פנימית של RIMOV, של גולשים שאישרו מדידה בלבד, ולכן התנועה בפועל גבוהה מהמוצג. מספר הפניות נספר מהטפסים עצמם. לחיצה על וואטסאפ או טלפון היא כוונה ואינה פנייה. הופק ב־${esc(new Date().toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem' }))}.</p>
</body></html>`;
    const browser = await launchBrowser();
    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      const pdf = await page.pdf({ format: 'A4', printBackground: true, margin: { top: '14mm', bottom: '14mm', left: '14mm', right: '14mm' } });
      const dl = sp.get('dl') === '1';
      return new Response(new Uint8Array(pdf), {
        headers: privateHeaders({ 'Content-Type': 'application/pdf', 'Content-Disposition': `${dl ? 'attachment' : 'inline'}; filename="rimov-analytics-${from}_${to}.pdf"`, 'X-Content-Type-Options': 'nosniff' }),
      });
    } finally {
      await browser.close().catch(() => {});
    }
  } catch (e) {
    return dbFail(e);
  }
}
