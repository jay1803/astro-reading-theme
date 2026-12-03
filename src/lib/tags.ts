// Topic tags (optional `tags: string[]` frontmatter, at most a few per post).
// URLs reuse the author slugger: CJK kept as-is, ASCII lowercased ("AI" -> "ai").
import { base } from './base';
import { slugifyAuthor } from './author';

export function tagSlug(tag: string): string {
  return slugifyAuthor(tag);
}

export function tagHref(tag: string): string {
  return `${base}/tags/${tagSlug(tag)}/`;
}

export function postTags(post: { data: { tags?: string[] } }): string[] {
  return (post.data.tags ?? []).filter((t) => t && t.trim());
}
