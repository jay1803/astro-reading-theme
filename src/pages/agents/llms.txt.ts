// /llms.txt (https://llmstxt.org): what this site is, when an agent should use it, and how to read it.
// Site-specific wording comes from config.llms; the rest is derived from the content.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import site from 'virtual:astro-reading-theme/config';
import { base } from '../../lib/base';
import { byDateDesc } from '../../lib/sort';
import { postTags, tagHref } from '../../lib/tags';

const RECENT = 30;

export const GET: APIRoute = async ({ site: origin, url }) => {
  const posts = (await getCollection('posts')).sort(byDateDesc);
  const abs = (p: string) => new URL(`${base}${p}`, origin ?? url).href;
  const llms = site.llms ?? {};
  const lines = [`# ${site.name}`, '', `> ${llms.summary ?? site.description ?? site.name}`, ''];
  lines.push(
    `Every entry is a static HTML page with a Markdown copy: request it with \`Accept: text/markdown\`, or append \`index.html.md\` to the entry URL. ${posts.length} entries so far; the newest is from ${posts[0]?.data.date.toISOString().slice(0, 10) ?? 'n/a'}.`,
    ''
  );
  if (llms.use?.length) {
    lines.push('## When to use this site', '', ...llms.use.map((u: string) => `- ${u}`), '');
  }
  lines.push(
    '## How to read it',
    '',
    `- [Home](${abs('/index.html.md')}): what the site is and the newest entries`,
    `- [Feed](${abs('/rss.xml')}): newest entries with summaries`,
    `- [Sitemap](${abs('/sitemap-index.xml')}): every public URL`,
    ...(site.features.tags ? [`- [Tags](${abs('/tags/')}): entries grouped by topic`] : []),
    ...(site.nav ?? []).filter((n: any) => !n.href.startsWith('http') && !(site.features.tags && n.href === '/tags/')).map((n: any) => `- [${n.label}](${abs(n.href)})`),
    ''
  );
  if (site.features.tags) {
    const counts = new Map<string, number>();
    for (const post of posts) for (const tag of postTags(post)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20);
    if (top.length) lines.push('## Topics', '', ...top.map(([tag, n]) => `- [${tag}](${abs(tagHref(tag).replace(base, ''))}) (${n})`), '');
  }
  lines.push('## Newest entries', '', ...posts.slice(0, RECENT).map((p) => `- [${p.data.title}](${abs(`/${p.id}/index.html.md`)})`), '');
  if (llms.notes?.length) lines.push('## Notes', '', ...llms.notes.map((n: string) => `- ${n}`), '');
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
