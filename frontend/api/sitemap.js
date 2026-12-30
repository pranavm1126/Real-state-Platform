// Vercel function. Keep the public sitemap on the same origin as the pages.
export default async function sitemap(req, res) {
  try {
    const url = new URL('/sitemap.xml', process.env.VITE_API_URL)
    const upstream = await fetch(url, { signal: AbortSignal.timeout(15000) })
    if (!upstream.ok) throw new Error()
    res.setHeader('Content-Type', 'application/xml; charset=utf-8')
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300')
    res.status(200).send(await upstream.text())
  } catch {
    res.status(503).end()
  }
}
