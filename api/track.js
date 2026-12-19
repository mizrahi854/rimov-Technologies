// POST /api/track — internal measurement. No IP / User-Agent stored; same-origin only; rate limited.
const { rpc, originOk, limited, body } = require('./_supabase')
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).end()
  if (!originOk(req)) return res.status(403).end()
  // Crawlers, preview fetchers and speed-test tools are not visitors. The user agent is only inspected here, never stored.
  if (/bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|facebookexternalhit|preview|curl|wget|python-requests|node-fetch/i.test(String(req.headers['user-agent'] || ''))) return res.status(204).end()
  if (Number(req.headers['content-length'] || 0) > 16000) return res.status(413).end()
  if (await limited(req, 'track', 60)) return res.status(429).end()
  const b = body(req)
  const events = Array.isArray(b && b.events) ? b.events.slice(0, 20) : []
  if (!events.length) return res.status(204).end()
  try {
    const r = await rpc('site_track', { p_events: events })
    return res.status(r.ok ? 204 : 502).end()
  } catch { return res.status(502).end() }
}
