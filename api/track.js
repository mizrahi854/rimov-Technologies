// POST /api/track — internal measurement. No IP / User-Agent stored; same-origin only; rate limited.
const { rpc, originOk, limited, body } = require('./_supabase')
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).end()
  if (!originOk(req)) return res.status(403).end()
  if (await limited(req, 'track', 60)) return res.status(429).end()
  const b = body(req)
  const events = Array.isArray(b && b.events) ? b.events.slice(0, 20) : []
  if (!events.length) return res.status(204).end()
  try {
    const r = await rpc('site_track', { p_events: events })
    return res.status(r.ok ? 204 : 502).end()
  } catch { return res.status(502).end() }
}
