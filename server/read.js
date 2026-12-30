// Kept for pages opened before v0.11.0; current pages save both marks through /api/vote.
// GET  /api/read?slug=…  → { read: true|false }
// POST /api/read?slug=…  body { read: true|false }. Owner-only.
import { unauthorized, json } from './auth.js';

export async function onRequest({ request, env }) {
  if (unauthorized(request, env)) return json({ error: 'unauthorized' }, 401);
  const slug = (new URL(request.url).searchParams.get('slug') || '').trim().slice(0, 300);
  if (!slug) return json({ error: 'slug required' }, 400);
  if (request.method === 'GET') {
    const row = await env.DB.prepare('SELECT read_at FROM reads WHERE slug = ?').bind(slug).first();
    return json({ read: Boolean(row), read_at: row?.read_at ?? null });
  }
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405);
  let b;
  try {
    b = await request.json();
  } catch {
    return json({ error: 'bad json' }, 400);
  }
  if (b.read) await env.DB.prepare('INSERT OR IGNORE INTO reads (slug) VALUES (?)').bind(slug).run();
  else await env.DB.prepare('DELETE FROM reads WHERE slug = ?').bind(slug).run();
  return json({ read: Boolean(b.read) });
}
