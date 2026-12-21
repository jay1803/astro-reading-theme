// Hand-made topics (e.g. "Aggregation Theory"): an idea that recurs across many entries.
// Frontmatter `topics: string[]` (any number); unlike tags they are created by the owner one
// by one, and a topic page quotes the passage of each entry where the topic comes up.
// Optional per-topic metadata comes from the site config `topics` map, keyed by the topic name:
//   topics: { 'Aggregation Theory': { author, source, description, aliases: ['聚合理论', ...] } }
// `aliases` are the words that name the topic; the first paragraph matching one becomes the
// quoted passage, with the match highlighted.
import site from 'virtual:continuum/config';
import { base } from './base';
import { slugifyAuthor } from './author';

export interface TopicMeta {
  author?: string;
  source?: string;
  description?: string;
  aliases?: string[];
}

type TopicPost = { id: string; body?: string; data: { topics?: string[]; title: string; date: Date; description?: string } };

export function topicSlug(name: string): string {
  return slugifyAuthor(name);
}

export function topicHref(name: string): string {
  return `${base}/topics/${topicSlug(name)}/`;
}

export function topicMeta(name: string): TopicMeta {
  return ((site as any).topics ?? {})[name] ?? {};
}

export function postTopics(post: { data: { topics?: string[] } }): string[] {
  return (post.data.topics ?? []).filter((t) => t && t.trim());
}

/** All topics with their posts (newest first), largest topic first. */
export function allTopics<T extends TopicPost>(posts: T[]): { name: string; posts: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const p of posts) for (const name of postTopics(p)) groups.set(name, [...(groups.get(name) ?? []), p]);
  return [...groups.entries()]
    .map(([name, list]) => ({ name, posts: list.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf()) }))
    .sort((a, b) => b.posts.length - a.posts.length || a.name.localeCompare(b.name));
}

export type Segment = { text: string; mark?: boolean };

function plain(md: string): string {
  return md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
    .replace(/(\*\*|__|\*|`)/g, '')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Where an entry mentions the topic: the first paragraph containing an alias (or the topic
 * name), trimmed to about `max` characters around the match, split into marked segments.
 * `count` = how many paragraphs mention it. Falls back to the description, unmarked.
 */
export function topicMention(post: TopicPost, name: string, max = 220): { segments: Segment[]; count: number } {
  const words = [name, ...(topicMeta(name).aliases ?? [])].filter(Boolean).sort((a, b) => b.length - a.length);
  const rx = new RegExp(words.map(escapeRe).join('|'), 'gi');
  const paras = (post.body ?? '')
    .replace(/```[\s\S]*?```/g, '')
    .split(/\n\s*\n/)
    .map(plain)
    .filter((p) => p.length > 0 && !/^\|/.test(p));
  const hits = paras.filter((p) => (rx.lastIndex = 0, rx.test(p)));
  if (!hits.length) return { segments: post.data.description ? [{ text: post.data.description }] : [], count: 0 };
  // Prefer a real paragraph over a heading that happens to contain the word.
  let text = hits.find((h) => h.length >= 60) ?? hits[0];
  rx.lastIndex = 0;
  const at = rx.exec(text)?.index ?? 0;
  if (text.length > max) {
    const start = Math.max(0, Math.min(at - Math.floor(max / 3), text.length - max));
    text = (start > 0 ? '…' : '') + text.slice(start, start + max).trim() + (start + max < text.length ? '…' : '');
  }
  const segments: Segment[] = [];
  let last = 0;
  rx.lastIndex = 0;
  for (let m; (m = rx.exec(text)); ) {
    if (m.index > last) segments.push({ text: text.slice(last, m.index) });
    segments.push({ text: m[0], mark: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last) });
  return { segments, count: hits.length };
}
