// POST /api/lead — contact form → CRM lead. Success is returned only after the database confirmed the insert.
const { rpc, originOk, limited, body } = require('./_supabase')
const clean = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n) : '')

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ ok: false })
  if (!originOk(req)) return res.status(403).json({ ok: false })
  if (Number(req.headers['content-length'] || 0) > 10000) return res.status(413).json({ ok: false })
  const b = body(req)
  if (!b) return res.status(400).json({ ok: false })
  if (clean(b.website, 200)) return res.status(200).json({ ok: true }) // honeypot: bots get a silent success, nothing is stored
  if (await limited(req, 'lead', 5)) return res.status(429).json({ ok: false, error: 'rate' })
  const name = clean(b.name, 120), phone = clean(b.phone, 40), email = clean(b.email, 200).toLowerCase(), message = clean(b.message, 2000)
  if (name.length < 2 || phone.replace(/\D/g, '').length < 9) return res.status(422).json({ ok: false, error: 'invalid' })
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(422).json({ ok: false, error: 'invalid' })
  try {
    const a = b.attribution && typeof b.attribution === 'object' ? b.attribution : {}
    const r = await rpc('site_public_lead_attr', {
      p_data: { source: 'contact', sourceDetail: clean(b.source, 120) || 'אתר השיווק', contactName: name, phone, email, message },
      p_attr: {
        requestId: clean(a.requestId, 40), page: clean(a.page, 200), sid: clean(a.sid, 40), vid: clean(a.vid, 40), referrer: clean(a.referrer, 100),
        utm_source: clean(a.utm_source, 60), utm_medium: clean(a.utm_medium, 60), utm_campaign: clean(a.utm_campaign, 80),
      },
    })
    if (!r.ok) return res.status(502).json({ ok: false })
    return res.status(200).json({ ok: true })
  } catch { return res.status(502).json({ ok: false }) }
}
