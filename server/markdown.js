// Cloudflare Pages middleware: content negotiation between a page's HTML and its Markdown copy.
// Re-export from the site's functions/_middleware.js:
//   export { onRequest } from 'astro-reading-theme/server/markdown.js';
// - `<path>/index.html.md` and `/index.html.md` are labelled text/markdown with a canonical Link.
// - A GET/HEAD that prefers `text/markdown` over `text/html` gets the Markdown copy when one exists,
//   and a Markdown 404 otherwise.
// - Everything else (HTML, assets, /api/*) passes through untouched, so the service worker's
//   offline cache keeps matching on URL alone.
const MARKDOWN = 'text/markdown; charset=utf-8';

/** Returns 'markdown' when the Accept header ranks text/markdown above text/html. */
export function prefersMarkdown(accept) {
  if (!accept) return false;
  let md = -1, html = -1;
  for (const part of accept.split(',')) {
    const [type, ...params] = part.trim().toLowerCase().split(';');
    const q = Number((params.find((p) => p.trim().startsWith('q=')) ?? 'q=1').trim().slice(2));
    const weight = Number.isFinite(q) ? q : 1;
    if (type === 'text/markdown' || type === 'text/x-markdown') md = Math.max(md, weight);
    if (type === 'text/html' || type === 'application/xhtml+xml') html = Math.max(html, weight);
  }
  return md > 0 && md > html;
}

/** Path of the Markdown copy for a page path, or null for non-page paths. */
export function markdownPath(pathname) {
  if (pathname.endsWith('/')) return `${pathname}index.html.md`;
  if (/\/[^/.]+$/.test(pathname)) return `${pathname}/index.html.md`;
  return null;
}

function relabel(response, extra) {
  const copy = new Response(response.body, response);
  for (const [k, v] of Object.entries(extra)) copy.headers.set(k, v);
  return copy;
}

function notFound(method) {
  const body = '# Not found\n\nNo page at this address. Start from /llms.txt or /index.html.md.\n';
  return new Response(method === 'HEAD' ? null : body, {
    status: 404,
    headers: { 'Content-Type': MARKDOWN, 'X-Robots-Tag': 'noindex', Vary: 'Accept' },
  });
}

export async function onRequest(context) {
  const { request, env, next } = context;
  if (request.method !== 'GET' && request.method !== 'HEAD') return next();
  const url = new URL(request.url);
  if (url.pathname.startsWith('/api/')) return next();

  if (url.pathname.endsWith('.html.md')) {
    const response = await next();
    if (response.status === 404) return notFound(request.method);
    if (!response.ok) return response;
    const page = new URL(url.pathname.replace(/index\.html\.md$/, ''), url);
    return relabel(response, { 'Content-Type': MARKDOWN, Link: `<${page.href}>; rel="canonical"` });
  }

  if (!prefersMarkdown(request.headers.get('Accept'))) return next();

  const mdPath = markdownPath(url.pathname);
  if (mdPath && env?.ASSETS) {
    const md = await env.ASSETS.fetch(new Request(new URL(mdPath, url), { method: request.method }));
    if (md.ok) return relabel(md, { 'Content-Type': MARKDOWN, Vary: 'Accept', Link: `<${url.origin}${url.pathname}>; rel="canonical"` });
  }
  const response = await next();
  if (response.status === 404) return notFound(request.method);
  // Pages without a Markdown copy (listings, tags) stay HTML; say so for caches.
  return relabel(response, { Vary: 'Accept' });
}
