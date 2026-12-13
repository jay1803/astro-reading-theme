// Ordered series (e.g. chapters of one book): frontmatter `series: string` + `seriesOrder: number`.
// Optional per-series metadata comes from the site config `series` map, keyed by the series name:
//   series: { 'Book Name': { author, source, total, description, firstOrder } }
import site from 'virtual:astro-reading-theme/config';
import { base } from './base';
import { slugifyAuthor } from './author';

export interface SeriesMeta {
  author?: string;
  source?: string;
  /** Planned number of parts, for the "4 / 19" progress and placeholders. */
  total?: number;
  description?: string;
  /** Number of the first part (default 1; books with a "chapter 0" set 0). */
  firstOrder?: number;
}

type SeriesPost = { id: string; data: { series?: string; seriesOrder?: number; title: string; date: Date } };

export function seriesSlug(name: string): string {
  return slugifyAuthor(name);
}

export function seriesHref(name: string): string {
  return `${base}/series/${seriesSlug(name)}/`;
}

export function seriesMeta(name: string): SeriesMeta {
  return ((site as any).series ?? {})[name] ?? {};
}

/** Posts of one series in reading order (seriesOrder, then date). */
export function seriesPosts<T extends SeriesPost>(posts: T[], name: string): T[] {
  return posts
    .filter((p) => p.data.series === name)
    .sort(
      (a, b) =>
        (a.data.seriesOrder ?? Infinity) - (b.data.seriesOrder ?? Infinity) ||
        a.data.date.valueOf() - b.data.date.valueOf()
    );
}

/** All series names with their posts, largest first. */
export function allSeries<T extends SeriesPost>(posts: T[]): { name: string; posts: T[] }[] {
  const names = [...new Set(posts.map((p) => p.data.series).filter((s): s is string => Boolean(s)))];
  return names
    .map((name) => ({ name, posts: seriesPosts(posts, name) }))
    .sort((a, b) => b.posts.length - a.posts.length || a.name.localeCompare(b.name));
}
