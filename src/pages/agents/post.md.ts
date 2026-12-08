// Markdown copy of every post at /<slug>/index.html.md, for agents (linked from the post's
// <head> as rel=alternate type=text/markdown, and served for `Accept: text/markdown`).
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { base } from '../../lib/base';
import { getDomain, isPrivateSourceDomain } from '../../lib/domain';
import { postMarkdown } from '../../lib/seo';

export async function getStaticPaths() {
  const posts = await getCollection('posts');
  return posts.map((post) => ({ params: { slug: post.id }, props: { post } }));
}

export const GET: APIRoute = ({ props, site, url }) => {
  const { post } = props as { post: any };
  const pageUrl = new URL(`${base}/${post.id}/`, site ?? url).href;
  const domain = post.data.source ? getDomain(post.data.source) : null;
  const showSource = Boolean(domain && !isPrivateSourceDomain(domain));
  return new Response(postMarkdown({ ...post.data, body: post.body }, pageUrl, showSource), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
