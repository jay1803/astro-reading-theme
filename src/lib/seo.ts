// Structured data (JSON-LD) and Markdown copies for search engines and agents.
// Only facts that also appear on the site go here.

interface SiteFacts {
  name: string;
  lang: string;
  description?: string;
  owner?: { name: string; url?: string };
}

/** Serialises JSON-LD for an inline script element. */
export function jsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/** Home page graph: the site (WebSite + Blog) and, when configured, the person who keeps it. */
export function siteStructuredData(site: SiteFacts, origin: string | URL, base = '') {
  const url = new URL(`${base}/`, origin).href;
  const person = site.owner
    ? { '@type': 'Person', '@id': `${url}#owner`, name: site.owner.name, ...(site.owner.url ? { url: site.owner.url } : {}) }
    : undefined;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite', '@id': `${url}#website`, name: site.name, url, inLanguage: site.lang,
        ...(site.description ? { description: site.description } : {}),
        ...(person ? { publisher: { '@id': person['@id'] } } : {}),
      },
      {
        '@type': 'Blog', '@id': `${url}#blog`, name: site.name, url, inLanguage: site.lang,
        ...(site.description ? { description: site.description } : {}),
        ...(person ? { author: { '@id': person['@id'] } } : {}),
      },
      ...(person ? [person] : []),
    ],
  };
}

interface PostFacts {
  title: string;
  date: Date;
  description?: string;
  source?: string;
  author?: string;
  tags?: string[];
}

/**
 * A post is a summary of someone else's work: the Article is written by the site owner
 * and isBasedOn the original (its URL and author), so the source gets the credit.
 */
export function articleStructuredData(site: SiteFacts, post: PostFacts, pageUrl: string, showSource: boolean) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${pageUrl}#article`,
    headline: post.title,
    url: pageUrl,
    mainEntityOfPage: pageUrl,
    inLanguage: site.lang,
    datePublished: post.date.toISOString(),
    ...(post.description ? { description: post.description } : {}),
    ...(post.tags?.length ? { keywords: post.tags.join(', ') } : {}),
    ...(site.owner ? { author: { '@type': 'Person', name: site.owner.name, ...(site.owner.url ? { url: site.owner.url } : {}) } } : {}),
    publisher: { '@type': 'Organization', name: site.name, url: new URL('/', pageUrl).href },
    ...(post.source && showSource
      ? { isBasedOn: { '@type': 'CreativeWork', url: post.source, ...(post.author ? { author: { '@type': 'Person', name: post.author } } : {}) } }
      : {}),
  };
}

/** Markdown copy of a post: a small header with the facts, then the post body as written. */
export function postMarkdown(post: PostFacts & { body?: string }, pageUrl: string, showSource: boolean) {
  const lines = [`# ${post.title}`, ''];
  const facts = [
    `- URL: ${pageUrl}`,
    `- Date: ${post.date.toISOString().slice(0, 10)}`,
    ...(post.source && showSource ? [`- Source: ${post.source}`] : []),
    ...(post.author ? [`- Original author: ${post.author}`] : []),
    ...(post.tags?.length ? [`- Tags: ${post.tags.join(', ')}`] : []),
  ];
  lines.push(...facts, '');
  if (post.description) lines.push(`> ${post.description.replace(/\n+/g, ' ')}`, '');
  lines.push((post.body ?? '').trim(), '');
  return lines.join('\n');
}
