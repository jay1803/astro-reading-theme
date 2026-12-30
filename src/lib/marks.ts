// Owner-only marks on a post (features.feedback), browser side. One mark per post:
//   1 = 「标记已读」 (finished it, interested), -1 = 「不感兴趣」, 0 = none.
// Both collapse the post in the feed. Saved through /api/vote; localStorage holds a copy so
// the feed can collapse at once and offline.
export type Mark = 1 | -1 | 0;

export const TOKEN_KEY = 'reading-vote-token';
export const CACHE = { notInterested: 'reading-disliked', read: 'reading-read' } as const;

export const ownerToken = () => localStorage.getItem(TOKEN_KEY);

export const cachedSlugs = (key: string): Set<string> => {
  try {
    return new Set(JSON.parse(localStorage.getItem(key) || '[]'));
  } catch {
    return new Set();
  }
};

const cacheMark = (slug: string, mark: Mark) => {
  for (const [key, on] of [[CACHE.read, mark === 1], [CACHE.notInterested, mark === -1]] as const) {
    const set = cachedSlugs(key);
    on ? set.add(slug) : set.delete(slug);
    localStorage.setItem(key, JSON.stringify([...set]));
  }
};

export const markRequest = (slug: string, init?: RequestInit) =>
  fetch(`/api/vote?slug=${encodeURIComponent(slug)}`, {
    ...init,
    headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
  });

/** Save a mark. `data` is the dataset of an element that carries the post's data-* fields. */
export async function saveMark(data: DOMStringMap, mark: Mark, reason = ''): Promise<{ ok: boolean; status?: number }> {
  const { slug, title, source, domain, author, category, description } = data;
  const r = await markRequest(slug!, {
    method: 'POST',
    body: JSON.stringify({ vote: mark, reason, title, source, domain, author, category, description }),
  }).catch(() => null);
  if (r?.ok) cacheMark(slug!, mark);
  return { ok: Boolean(r?.ok), status: r?.status };
}
