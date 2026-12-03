// Lightweight index of every post for the feed's 文章目录 panel, in chunks of INDEX_CHUNK.
// Each item: [slug, n, num, title, minutes, domain, authorSlug, category]. Chunk 1 = newest.
// Domain / author / category pages filter these client-side (see FeedBar `filter`).
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { byDateDesc } from '../../lib/sort';
import { panguSpace } from '../../lib/rehype-pangu.mjs';
import { readingMinutes } from '../../lib/readingTime';
import { t, entryNumber } from '../../lib/i18n';
import { getDomain } from '../../lib/domain';
import { slugifyAuthor } from '../../lib/author';

export const INDEX_CHUNK = 200;

export async function getStaticPaths() {
  const posts = (await getCollection('posts')).sort(byDateDesc);
  const chunks = Math.max(1, Math.ceil(posts.length / INDEX_CHUNK));
  return Array.from({ length: chunks }, (_, i) => ({
    params: { chunk: String(i + 1) },
    props: {
      chunks,
      total: posts.length,
      items: posts.slice(i * INDEX_CHUNK, (i + 1) * INDEX_CHUNK).map((post, j) => {
        const n = posts.length - (i * INDEX_CHUNK + j);
        return [
          post.id,
          n,
          entryNumber(n),
          panguSpace(post.data.title),
          t.minutes(readingMinutes(post.id)),
          post.data.source ? getDomain(post.data.source) ?? '' : '',
          post.data.author ? slugifyAuthor(post.data.author) : '',
          post.data.category ?? '',
        ];
      }),
    },
  }));
}

export const GET: APIRoute = ({ props }) =>
  new Response(JSON.stringify({ chunks: props.chunks, total: props.total, items: props.items }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
