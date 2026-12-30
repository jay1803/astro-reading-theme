// The owner's mark on a post: 1 = 「标记已读」 (finished it, interested), -1 = 「不感兴趣」, 0 = none.
// GET  /api/vote?slug=…  → { vote, reason, read }; read is also true for a post in the older `reads` table
// POST /api/vote?slug=…  body { vote: 1|-1|0, reason?, title, source, domain, author, category, description }
// Owner-only: Authorization: Bearer <VOTE_TOKEN>.
import { unauthorized, json } from './auth.js';

const clip = (v, n = 2000) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);

export async function onRequest({ request, env }) {
  if (unauthorized(request, env)) return json({ error: 'unauthorized' }, 401);
  const slug = clip(new URL(request.url).searchParams.get('slug'), 300);
  if (!slug) return json({ error: 'slug required' }, 400);

  if (request.method === 'GET') {
    const row = await env.DB.prepare('SELECT vote, reason, updated_at FROM votes WHERE slug = ?').bind(slug).first();
    if (row) return json({ ...row, read: row.vote === 1 });
    const old = await env.DB.prepare('SELECT 1 FROM reads WHERE slug = ?').bind(slug).first();
    return json({ vote: 0, read: Boolean(old) });
  }
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  let b;
  try {
    b = await request.json();
  } catch {
    return json({ error: 'bad json' }, 400);
  }
  const vote = Number(b.vote);
  if (![1, -1, 0].includes(vote)) return json({ error: 'vote must be 1, -1 or 0' }, 400);

  // A new mark replaces whatever was there, including a row in `reads`.
  const clearRead = env.DB.prepare('DELETE FROM reads WHERE slug = ?').bind(slug);
  if (vote === 0) {
    await env.DB.batch([clearRead, env.DB.prepare('DELETE FROM votes WHERE slug = ?').bind(slug)]);
    return json({ vote: 0, read: false });
  }
  await env.DB.batch([
    clearRead,
    env.DB.prepare(
      `INSERT INTO votes (slug, vote, reason, title, source, domain, author, category, description)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
       ON CONFLICT(slug) DO UPDATE SET vote = ?2, reason = ?3, title = ?4, source = ?5, domain = ?6,
         author = ?7, category = ?8, description = ?9,
         updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')`
    ).bind(slug, vote, clip(b.reason, 500), clip(b.title, 500), clip(b.source, 1000), clip(b.domain, 200),
      clip(b.author, 200), clip(b.category, 100), clip(b.description)),
  ]);
  return json({ vote, reason: clip(b.reason, 500), read: vote === 1 });
}
