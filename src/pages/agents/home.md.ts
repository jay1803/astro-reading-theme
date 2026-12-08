// Markdown copy of the home page at /index.html.md: what the site is and the newest posts.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import site from 'virtual:astro-reading-theme/config';
import { base } from '../../lib/base';
import { byDateDesc } from '../../lib/sort';

const RECENT = 100;

export const GET: APIRoute = async ({ site: origin, url }) => {
  const posts = (await getCollection('posts')).sort(byDateDesc);
  const abs = (p: string) => new URL(`${base}${p}`, origin ?? url).href;
  const lines = [`# ${site.name}`, ''];
  if (site.description) lines.push(`> ${site.description}`, '');
  lines.push(`${posts.length} entries, newest first. Each entry has a Markdown copy at \`<entry URL>index.html.md\`. Full list: ${abs('/sitemap-index.xml')}. Feed: ${abs('/rss.xml')}.`, '');
  lines.push(`## Newest ${Math.min(RECENT, posts.length)} entries`, '');
  for (const post of posts.slice(0, RECENT)) {
    lines.push(`- [${post.data.title}](${abs(`/${post.id}/index.html.md`)}) (${post.data.date.toISOString().slice(0, 10)})${post.data.description ? `: ${post.data.description.replace(/\n+/g, ' ')}` : ''}`);
  }
  lines.push('');
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
