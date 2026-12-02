// POST /api/tts  body { slug, text } → audio/mpeg for one paragraph of a post.
// Neural voice via the (unofficial) Edge Read Aloud service, see lib-functions/edge-tts.js.
// Guard: `text` must actually appear in that post's page, so this isn't an open TTS proxy.
// Results are kept in Cloudflare's edge cache, keyed by voice + text hash.
import { synthesize } from './edge-tts.js';

const ZH_VOICE = 'zh-CN-XiaoxiaoNeural';
const EN_VOICE = 'en-US-EmmaMultilingualNeural';
const MAX_CHARS = 2500;
const CACHE_VERSION = 'v1';

const err = (msg, status) =>
  new Response(JSON.stringify({ error: msg }), { status, headers: { 'Content-Type': 'application/json' } });
// Letters/digits only, so markup, entities and pangu spacing don't affect matching.
const norm = (s) => s.normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
const isCJK = (s) => (s.match(/[\u3400-\u9fff]/g) || []).length / Math.max(s.length, 1) > 0.15;
const decode = (s) =>
  s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[e]);

async function sha256(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function onRequestPost({ request, env, waitUntil }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return err('bad json', 400);
  }
  const slug = typeof body.slug === 'string' ? body.slug : '';
  const text = typeof body.text === 'string' ? body.text.replace(/\s+/g, ' ').trim() : '';
  if (!/^[\w\-.%]+$/.test(slug)) return err('bad slug', 400);
  if (!text || text.length > MAX_CHARS) return err('bad text', 400);

  const voice = isCJK(text) ? ZH_VOICE : EN_VOICE;
  const key = new Request(`https://tts-cache.internal/${CACHE_VERSION}/${voice}/${await sha256(text)}.mp3`);
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return new Response(hit.body, { headers: { ...Object.fromEntries(hit.headers), 'X-TTS-Cache': 'hit' } });

  const page = await env.ASSETS.fetch(new URL(`/${slug}/`, request.url));
  if (!page.ok) return err('unknown post', 404);
  const pageText = norm(decode((await page.text()).replace(/<[^>]+>/g, ' ')));
  const want = norm(text);
  if (!want || !pageText.includes(want)) return err('text not in post', 403);

  let mp3;
  try {
    mp3 = await synthesize(text, { voice });
  } catch (e) {
    return err(`tts failed: ${e.message}`, 502);
  }
  const headers = {
    'Content-Type': 'audio/mpeg',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-TTS-Voice': voice,
  };
  waitUntil(cache.put(key, new Response(mp3, { headers })));
  return new Response(mp3, { headers: { ...headers, 'X-TTS-Cache': 'miss' } });
}
