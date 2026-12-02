// GET /api/collapsed → { disliked: [...slugs], read: [...slugs] } — posts collapsed in the home feed. Owner-only.
import { unauthorized, json } from './auth.js';

export async function onRequestGet({ request, env }) {
  if (unauthorized(request, env)) return json({ error: 'unauthorized' }, 401);
  // Either table may be absent on a site that enables only one of feedback / markRead.
  const slugs = async (sql) => {
    try {
      return (await env.DB.prepare(sql).all()).results.map((x) => x.slug);
    } catch {
      return [];
    }
  };
  const [disliked, read] = await Promise.all([slugs('SELECT slug FROM votes WHERE vote = -1'), slugs('SELECT slug FROM reads')]);
  return json({ disliked, read });
}
