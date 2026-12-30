// GET /api/collapsed → { disliked: [...slugs], read: [...slugs] } — posts collapsed in the feed. Owner-only.
// `reads` holds marks from before v0.11.0, when 「标记已读」 did not yet mean "interested".
import { unauthorized, json } from './auth.js';

export async function onRequestGet({ request, env }) {
  if (unauthorized(request, env)) return json({ error: 'unauthorized' }, 401);
  const slugs = async (sql) => (await env.DB.prepare(sql).all()).results.map((x) => x.slug);
  const [disliked, read] = await Promise.all([
    slugs('SELECT slug FROM votes WHERE vote = -1'),
    slugs('SELECT slug FROM votes WHERE vote = 1 UNION SELECT slug FROM reads'),
  ]);
  return json({ disliked, read });
}
