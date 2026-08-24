const SLUG_RE = /^[A-Za-z0-9_-]{3,64}$/;
const CACHE_TTL_MS = 60_000;
const CACHE_MAX = 500;
const destinationCache = new Map();

function detectDevice(ua) {
  if (/iPad|Tablet|Silk|PlayBook/i.test(ua)) return 'tablet';
  if (/Mobi|iPhone|Windows Phone|IEMobile|Opera Mini|Android(\sMobile)?/i.test(ua)) return 'mobile';
  return 'desktop';
}

function errorPage(status, title, message) {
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

async function handleRedirect(request, env, ctx, slug) {
  if (!SLUG_RE.test(slug)) return errorPage(404, 'Link not found', 'This short link is invalid.');

  const url = new URL(request.url);
  const channel = url.searchParams.get('src')?.trim().slice(0, 100) || null;
  const userAgent = request.headers.get('user-agent') || '';
  const deviceType = detectDevice(userAgent);
  const country = request.cf?.country ? String(request.cf.country).toUpperCase() : null;

  let linkId = null;
  let destinations = null;

  const cached = destinationCache.get(slug);
  if (cached && Date.now() - cached.t < CACHE_TTL_MS) {
    ({ linkId, destinations } = cached);
  } else {
    try {
      const query =
        `select=${encodeURIComponent('id,link_destinations(destination_url,country_code)')}` +
        `&slug=eq.${encodeURIComponent(slug)}`;

      const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
      const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

      if (!supabaseUrl || !serviceKey) {
        return errorPage(500, 'Configuration Error', 'Supabase credentials are not configured.');
      }

      const res = await fetch(`${supabaseUrl}/rest/v1/links?${query}`, {
        headers: {
          ...authHeaders(serviceKey),
          Accept: 'application/json',
        },
      });

      if (!res.ok) {
        return errorPage(502, 'Something went wrong', 'Could not look up this link. Please try again.');
      }

      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        return errorPage(404, 'Link not found', 'This short link does not exist.');
      }

      linkId = rows[0].id;
      destinations = rows[0].link_destinations ?? [];

      if (destinationCache.size >= CACHE_MAX) destinationCache.clear();
      destinationCache.set(slug, { t: Date.now(), linkId, destinations });
    } catch {
      return errorPage(502, 'Something went wrong', 'Could not look up this link. Please try again.');
    }
  }

  const destination =
    destinations.find((d) => d.country_code === country) ??
    destinations.find((d) => d.country_code === null);

  if (!destination) {
    return errorPage(404, 'No destination', 'This link has no destination configured.');
  }

  if (linkId) {
    const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
    const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
    if (supabaseUrl && serviceKey) {
      const clickPromise = fetch(`${supabaseUrl}/rest/v1/clicks`, {
        method: 'POST',
        headers: {
          ...authHeaders(serviceKey),
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          link_id: linkId,
          country_code: country,
          channel,
          device_type: deviceType,
        }),
      }).catch(() => {});
      ctx.waitUntil(clickPromise);
    }
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: destination.destination_url,
      'Cache-Control': 'no-store',
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/l\/([A-Za-z0-9_-]+)/);

    if (match) {
      return handleRedirect(request, env, ctx, match[1]);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },
};
