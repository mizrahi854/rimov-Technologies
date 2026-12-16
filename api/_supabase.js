// Shared helpers for the site functions. Only the PUBLIC (anon) key is used: writes go through
// SECURITY DEFINER RPCs (site_public_lead, site_track) that validate input. No secret key lives here.
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://txbzonrjsdmcpenzxddk.supabase.co'
const ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_sL-hW_Q4UQb37ZcPlTNEWQ_pcqvySyQ'
const ORIGINS = ['https://www.rimov-technologies.com', 'https://rimov-technologies.com', 'https://rimov-technologies.vercel.app']

function originOk(req) {
  const o = req.headers.origin || ''
  if (!o) return true
  if (ORIGINS.includes(o)) return true
  try { const h = new URL(o).hostname; return h.endsWith('-coredigital.vercel.app') || h === 'localhost' } catch { return false }
}
async function rpc(name, body) {
  return fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}
const ipOf = (req) => (String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x').slice(0, 60)
async function limited(req, bucket, max) {
  try {
    const r = await rpc('site_rate_hit', { p_bucket: `${bucket}:${ipOf(req)}`, p_limit: max })
    return r.ok ? (await r.json()) === false : false
  } catch { return false }
}
function body(req) {
  let b = req.body
  if (typeof b === 'string') { try { b = JSON.parse(b) } catch { return null } }
  return b && typeof b === 'object' ? b : null
}
module.exports = { rpc, originOk, limited, body }
