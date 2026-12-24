// GET /api/reviews — the business's own Google reviews, read from Google Places and cached at the edge.
// Needs GOOGLE_PLACES_API_KEY in the project's environment. Without it (or with no reviews yet) the answer is an empty
// list and the site hides the section. Google returns up to five reviews; they are passed on as written.
const PLACE = process.env.GOOGLE_PLACE_ID || 'ChIJD6ivAA8vgk8RHQFMIBYBu20'

// The writer's picture travels inside the answer, so visitors' browsers never have to call Google.
async function face(uri) {
  try {
    if (!uri || new URL(uri).hostname !== 'lh3.googleusercontent.com') return ''
    const r = await fetch(uri.replace(/=s\d+[^/]*$/, '=s128-c'), { signal: AbortSignal.timeout(2500) })
    const type = r.headers.get('content-type') || ''
    if (!r.ok || !/^image\/(png|jpeg|webp)$/.test(type)) return ''
    const b = Buffer.from(await r.arrayBuffer())
    return b.length < 40000 ? `data:${type};base64,${b.toString('base64')}` : ''
  } catch { return '' }
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  const key = process.env.GOOGLE_PLACES_API_KEY
  const none = { rating: null, total: 0, reviews: [] }
  if (!key) { res.setHeader('Cache-Control', 'public, s-maxage=300'); return res.status(200).json(none) }
  try {
    const r = await fetch(`https://places.googleapis.com/v1/places/${PLACE}?languageCode=he`, {
      headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'rating,userRatingCount,reviews' },
    })
    if (!r.ok) { console.error('places', r.status); res.setHeader('Cache-Control', 'no-store'); return res.status(502).json(none) }
    const p = await r.json()
    const reviews = (await Promise.all((p.reviews || []).map(async (v) => ({
      name: v.authorAttribution?.displayName || '',
      url: v.googleMapsUri || v.authorAttribution?.uri || '',
      stars: v.rating || 0,
      text: (v.originalText || v.text)?.text || '',
      when: v.relativePublishTimeDescription || '',
      photo: await face(v.authorAttribution?.photoUri),
    })))).filter((v) => v.name && v.text)
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
    return res.status(200).json({ rating: p.rating ?? null, total: p.userRatingCount || 0, reviews })
  } catch (e) {
    console.error('places', e && e.message)
    res.setHeader('Cache-Control', 'no-store')
    return res.status(502).json(none)
  }
}
