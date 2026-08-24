// Somerset geo-redirect: GET /l/:slug -> 302 to the destination matching
// the visitor's country (request.cf.country), falling back to the default.

const SLUG_RE = /^[A-Za-z0-9_-]{3,64}$/;
const CACHE_TTL_MS = 60_000; // destination edits propagate within ~60s
const CACHE_MAX = 500;

// Module-level cache. Workers isolates are reused across requests, so hot
// slugs skip the Supabase round trip entirely. We cache only successful
// lookups so a freshly created link works immediately.
const destinationCache = new Map();

function detectDevice(ua) {
  if (/iPad|Tablet|Silk|PlayBook/i.test(ua)) return 'tablet';
  if (/Mobi|iPhone|Windows Phone|IEMobile|Opera Mini|Android(\sMobile)?/i.test(ua)) return 'mobile';
  return 'desktop';
}

function page(status, title, message) {
  const html = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0">
<div style="text-align:center;padding:2rem"><h1 style="font-size:1.25rem;margin:0 0 .5rem">${title}</h1>
<p style="color:#64748b;margin:0">${message}</p></div></body></html>`;
  return new Response(html, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

function authHeaders(serviceKey) {
  return { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
}

export async function onRequestGet({ request, env, params, waitUntil }) {
  const slug = String(params.slug || '');
  if (!SLUG_RE.test(slug)) return page(404, 'Link not found', 'This short link is invalid.');

  const url = new URL(request.url);
  const channel = url.searchParams.get('src')?.trim().slice(0, 100) || null;
  const userAgent = request.headers.get('user-agent') || '';
  const deviceType = detectDevice(userAgent);

  // Cloudflare populates request.cf on every request. country is the ISO
  // 3166-1 alpha-2 code ("US", "GH", ...). It can be absent in rare cases —
  // and in local wrangler dev — in which case we serve the default.
  const country = request.cf?.country
    ? String(request.cf.country).toUpperCase()
    : null;

  let linkId = null;
  let destinations = null;

  const cached = destinationCache.get(slug);
  if (cached && Date.now() - cached.t < CACHE_TTL_MS) {
    ({ linkId, destinations } = cached);
  } else {
    try {
      // One PostgREST query: link by slug + all its destinations.
      // Fetching all destinations (not just the matching country) keeps the
      // cache correct for every country.
      const query =
        `select=${encodeURIComponent('id,link_destinations(destination_url,country_code)')}` +
        `&slug=eq.${encodeURIComponent(slug)}`;

      const res = await fetch(`${env.SUPABASE_URL}/rest/v1/links?${query}`, {
        headers: {
          ...authHeaders(env.SUPABASE_SERVICE_ROLE_KEY),
          Accept: 'application/json',
        },
      });
      if (!res.ok) {
        return page(502, 'Something went wrong', 'Could not look up this link. Please try again.');
      }

      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        return page(404, 'Link not found', 'This short link does not exist.');
      }

      linkId = rows[0].id;
      destinations = rows[0].link_destinations ?? [];

      if (destinationCache.size >= CACHE_MAX) destinationCache.clear();
      destinationCache.set(slug, { t: Date.now(), linkId, destinations });
    } catch {
      return page(502, 'Something went wrong', 'Could not look up this link. Please try again.');
    }
  }

  // Exact country match first, then the default (country_code is null).
  const destination =
    destinations.find((d) => d.country_code === country) ??
    destinations.find((d) => d.country_code === null);

  if (!destination) {
    return page(404, 'No destination', 'This link has no destination configured.');
  }

  // Log the click in the background — the 302 does not wait on Supabase.
  if (linkId) {
    waitUntil(
      fetch(`${env.SUPABASE_URL}/rest/v1/clicks`, {
        method: 'POST',
        headers: {
          ...authHeaders(env.SUPABASE_SERVICE_ROLE_KEY),
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          link_id: linkId,
          country_code: country, // actual visitor country, even if we served
                                 // the default — this is signal for where to
                                 // add better destinations
          channel,
          device_type: deviceType,
        }),
      }).catch(() => {
        /* analytics must never break the redirect */
      })
    );
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: destination.destination_url,
      'Cache-Control': 'no-store',
    },
  });
}