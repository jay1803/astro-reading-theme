// Continuum: the shared Astro theme for the maxOS reading sites.
// Usage (astro.config.mjs):
//   import readingTheme from 'continuum';
//   export default defineConfig({ integrations: [readingTheme({ name: 'Readar', ... })] });
import { fileURLToPath } from 'node:url';
import { realpathSync } from 'node:fs';
import path from 'node:path';
import rehypeReading from './src/lib/rehype-reading.mjs';
import remarkCjkFriendly from 'remark-cjk-friendly';
import sitemap from '@astrojs/sitemap';

/**
 * @typedef {Object} ThemeConfig
 * @property {string} name                 Site name (wordmark, <title> suffix, manifest, RSS)
 * @property {string} [lang]               <html lang>, default 'en'. 'zh*' switches UI labels to Chinese
 *           and the body font stack to CJK-first.
 * @property {string} [description]        Home page meta description
 * @property {string | string[]} [dek]     Lines shown under the home page title; defaults to `description`
 * @property {string} [tagline]            Footer text after the site name
 * @property {string} [rssDescription]     RSS channel description
 * @property {string} [manifestDescription] PWA manifest description
 * @property {{label:string, href:string}[]} [nav]  Header links, hrefs relative to base (e.g. '/about/')
 * @property {{label:string, href:string}} [footerLink]
 * @property {{brand:{label:string, href:string}, links:{label:string, href:string, current?:boolean, lang?:string, sep?:boolean}[]}} [network]
 *           Optional shared bar for a family of sites: the masthead's left side shows the network brand and
 *           its tabs (absolute URLs, the same list on every site); `current: true` marks this site's tab;
 *           `sep: true` draws a faint divider before a tab (sibling sites after the main site's tabs).
 *           The site's own `nav`, RSS and theme toggle stay on the right. `name` still names the site in
 *           <title>, the home page, manifest and RSS.
 * @property {{stats?:boolean, tags?:boolean, series?:boolean, topics?:boolean, category?:boolean, author?:boolean, domain?:boolean, listen?:boolean|'cloud', feedback?:boolean, markRead?:boolean}} [features]
 *           stats page; tags = /tags/ index + per-tag feeds + tag links on entries (frontmatter `tags: string[]`);
 *           series = ordered `series`/`seriesOrder` frontmatter: /series/ index, per-series TOC, chapter nav on posts
 *           (optional `series: { [name]: { author, source, total, description, firstOrder } }` config);
 *           topics = hand-made `topics: string[]` frontmatter (an idea recurring across entries): /topics/ index,
 *           per-topic page quoting where each entry mentions it, topic links on entries
 *           (optional `topics: { [name]: { author, source, description, aliases } }` config);
 *           category/author/domain browse pages; read-aloud on post pages (true = browser voices,
 *           'cloud' = neural voice via the site's `POST /api/tts`, see ListenCloud.astro);
 *           feedback = owner-only 👍/👎; markRead = owner-only 「标记已读」 that collapses posts in the feed.
 *           Server side for listen:'cloud' / feedback / markRead: re-export `continuum/server/*`
 *           from the site's `functions/api/` (see server/README.md).
 * @property {{cookie:string, domain:string}} [sharedTheme]  Share the light/dark choice with other sites on the same
 *           parent domain: a cookie named `cookie` on `domain` (e.g. { cookie: 'maxos-theme', domain: 'maxoxo.me' })
 *           holding 'light' | 'dark' | 'system' wins over this site's localStorage, and the theme toggle writes it.
 *           localStorage stays the fallback where the cookie can't be set (localhost, preview hosts).
 * @property {{name:string, url?:string}} [owner]  Person who keeps the site: author in JSON-LD (home and posts).
 * @property {string} [ogImage]            Share image, path relative to base (e.g. '/og.png'); omitted when unset.
 * @property {boolean} [ogImageLarge]     The share image is a wide card (1200x630 or larger): use the large Twitter card.
 * @property {{summary?:string, use?:string[], notes?:string[]}} [llms]  Wording for /llms.txt: one-line summary,
 *           when an agent should use the site, extra notes. The reading instructions and entry lists are generated.
 * @property {{sitemap?:boolean, robots?:boolean, llms?:boolean, markdown?:boolean}} [agents]
 *           Search and agent files, all on by default: sitemap-index.xml, robots.txt, llms.txt, and a Markdown copy
 *           of the home page and every post (<entry>/index.html.md). Turn one off when the site ships its own.
 * @property {boolean} [noindex]           Keep every page out of search results, default false: each page gets
 *           <meta name="robots" content="noindex, follow">. robots.txt keeps allowing crawlers, which must read a
 *           page to see the tag, and the sitemap stays so they come back to it.
 * @property {Record<string,string>} [overrides]  Replace theme files with site files. Keys are paths relative to
 *           the theme's `src/` (e.g. 'components/PostEntry.astro', 'pages/[...slug].astro', 'lib/feed.ts'),
 *           values are site paths relative to the project root. Works for injected routes and for
 *           relative imports inside the theme.
 */

/** @param {ThemeConfig} user */
export function resolveConfig(user) {
  if (!user?.name) throw new Error('[continuum] `name` is required');
  return {
    lang: 'en',
    description: '',
    tagline: 'every entry links back to its source',
    rssDescription: user.description ?? user.name,
    manifestDescription: user.description ?? user.name,
    nav: [{ label: 'About', href: '/about/' }],
    footerLink: { label: 'Archive', href: '/' },
    overrides: {},
    noindex: false,
    ...user,
    agents: { sitemap: true, robots: true, llms: true, markdown: true, ...(user.agents ?? {}) },
    dek: [user.dek ?? user.description ?? []].flat().filter(Boolean),
    features: { stats: false, tags: false, series: false, topics: false, category: true, author: true, domain: true, listen: true, feedback: false, markRead: false, ...(user.features ?? {}) },
  };
}

const VIRTUAL = 'virtual:continuum/config';
// The id before the rename to Continuum; site overrides written against it keep working.
const LEGACY_VIRTUAL = 'virtual:astro-reading-theme/config';

/** @param {ThemeConfig} user */
export default function readingTheme(user) {
  const config = resolveConfig(user);
  const themeSrc = path.join(realpathSync(fileURLToPath(new URL('.', import.meta.url))), 'src');
  return {
    name: 'continuum',
    hooks: {
      'astro:config:setup': ({ injectRoute, updateConfig, config: astroConfig }) => {
        const root = fileURLToPath(astroConfig.root);
        const overrides = new Map(
          Object.entries(config.overrides).map(([k, v]) => {
            const abs = path.resolve(root, v);
            // validate early: a typo'd key silently doing nothing is the worst failure mode
            realpathSync(path.join(themeSrc, k));
            realpathSync(abs);
            return [path.join(themeSrc, k), abs];
          })
        );
        const page = (p) => {
          const file = path.join(themeSrc, 'pages', p);
          return overrides.get(file) ?? file;
        };
        const isTheme = (id) => id && id.startsWith(themeSrc + path.sep);
        const stripQuery = (id) => id.split('?')[0];
        const a = config.agents;
        if (a.sitemap && !astroConfig.integrations.some((i) => i.name === '@astrojs/sitemap')) {
          // Utility pages stay out of the sitemap.
          updateConfig({ integrations: [sitemap({ filter: (page) => !/\/offline\/?$/.test(page) })] });
        }
        updateConfig({
          // Appended after the site's own plugins (Astro concatenates arrays on merge).
          // remark-cjk-friendly: let **…** open/close next to CJK punctuation, e.g. 称为**「X」**：
          // (plain CommonMark refuses because 「 sits between a letter and the delimiter).
          markdown: { remarkPlugins: [remarkCjkFriendly], rehypePlugins: [rehypeReading] },
          vite: {
            plugins: [
              {
                name: 'continuum-config',
                enforce: 'pre',
                resolveId(source, importer) {
                  if (source === VIRTUAL || source === LEGACY_VIRTUAL) return '\0' + VIRTUAL;
                  if (overrides.size && importer && source.startsWith('.') && isTheme(stripQuery(importer))) {
                    const target = path.resolve(path.dirname(stripQuery(importer)), source);
                    for (const [file, abs] of overrides) {
                      // imports may omit the extension (e.g. '../lib/base')
                      if (target === file || target === file.replace(/\.[^./\\]+$/, '')) return abs;
                    }
                  }
                  return null;
                },
                load: (id) => (id === '\0' + VIRTUAL ? `export default ${JSON.stringify(config)};` : null),
              },
            ],
          },
        });
        const f = config.features;
        const routes = [
          ['/[...page]', '[...page].astro'],
          ['/[...slug]', '[...slug].astro'],
          ['/offline', 'offline.astro'],
          ['/manifest.webmanifest', 'manifest.webmanifest.ts'],
          ['/offline-manifest.json', 'offline-manifest.json.ts'],
          ['/feed-index/[chunk].json', 'feed-index/[chunk].json.ts'],
          ['/rss.xml', 'rss.xml.js'],
        ];
        if (f.stats) routes.push(['/stats', 'stats.astro']);
        if (f.series) {
          routes.push(['/series', 'series.astro']);
          routes.push(['/series/[series]', 'series/[series].astro']);
        }
        if (f.topics) {
          routes.push(['/topics', 'topics.astro']);
          routes.push(['/topics/[topic]', 'topics/[topic].astro']);
        }
        if (f.tags) {
          routes.push(['/tags', 'tags.astro']);
          routes.push(['/tags/[tag]/[...page]', 'tags/[tag]/[...page].astro']);
        }
        if (f.category) routes.push(['/category/[category]/[...page]', 'category/[category]/[...page].astro']);
        if (f.author) routes.push(['/author/[author]/[...page]', 'author/[author]/[...page].astro']);
        if (f.domain) routes.push(['/domain/[domain]/[...page]', 'domain/[domain]/[...page].astro']);
        if (a.robots) routes.push(['/robots.txt', 'agents/robots.txt.ts']);
        if (a.llms) routes.push(['/llms.txt', 'agents/llms.txt.ts']);
        if (a.markdown) {
          routes.push(['/index.html.md', 'agents/home.md.ts']);
          routes.push(['/[...slug]/index.html.md', 'agents/post.md.ts']);
        }
        for (const [pattern, file] of routes) injectRoute({ pattern, entrypoint: page(file) });
      },
    },
  };
}
