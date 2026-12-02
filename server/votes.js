// GET /api/votes[?since=ISO] → { votes: [...] } — export for the Feedbin triage agent. Owner-only.
import { unauthorized, json } from './auth.js';

export async function onRequestGet({ request, env }) {
  if (unauthorized(request, env)) return json({ error: 'unauthorized' }, 401);
  const since = new URL(request.url).searchParams.get('since') || '1970-01-01';
  const { results } = await env.DB.prepare('SELECT * FROM votes WHERE updated_at >= ? ORDER BY updated_at DESC')
    .bind(since)
    .all();
  return json({ votes: results });
}
