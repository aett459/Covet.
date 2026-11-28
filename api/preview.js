const BLOCK = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/;

function meta(html, keys) {
  for (const k of keys) {
    const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)["']`, 'i');
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${k}["']`, 'i');
    const m = html.match(re1) || html.match(re2);
    if (m && m[1]) return m[1];
  }
  return '';
}
const dec = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

function jsonLdPrice(html) {
  const blocks = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)];
  for (const b of blocks) {
    try {
      const stack = [JSON.parse(b[1])];
      while (stack.length) {
        const o = stack.pop();
        if (Array.isArray(o)) { stack.push(...o); continue; }
        if (o && typeof o === 'object') {
          const p = o.price ?? o.lowPrice;
          if (p !== undefined && p !== '') return { price: String(p), currency: o.priceCurrency || '' };
          stack.push(...Object.values(o));
        }
      }
    } catch (e) {}
  }
  return null;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 's-maxage=3600');
  let u;
  try { u = new URL(req.query.url); } catch (e) { return res.status(400).json({ error: 'bad_url' }); }
  if (!/^https?:$/.test(u.protocol) || BLOCK.test(u.hostname)) return res.status(400).json({ error: 'bad_url' });
  try {
    const r = await fetch(u.href, {
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
        'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8',
        'Accept': 'text/html,application/xhtml+xml'
      }
    });
    const html = (await r.text()).slice(0, 800000);
    let title = meta(html, ['og:title', 'twitter:title']);
    if (!title) { const t = html.match(/<title[^>]*>([^<]*)<\/title>/i); title = t ? t[1].trim() : ''; }
    let image = meta(html, ['og:image', 'twitter:image']);
    if (image) { try { image = new URL(dec(image), u.href).href; } catch (e) {} }
    let price = meta(html, ['product:price:amount', 'og:price:amount']);
    let currency = meta(html, ['product:price:currency', 'og:price:currency']);
    if (!price) { const j = jsonLdPrice(html); if (j) { price = j.price; currency = j.currency; } }
    res.status(200).json({ title: dec(title), image, price: dec(price), currency });
  } catch (e) {
    res.status(502).json({ error: 'fetch_failed' });
  }
};
