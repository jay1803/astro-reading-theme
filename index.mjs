// astro-reading-theme: shared integration for reading-log sites.
// Usage (astro.config.mjs):
//   import readingTheme from 'astro-reading-theme';
//   export default defineConfig({ integrations: [readingTheme({ name: 'Readar', ... })] });
import { fileURLToPath } from 'node:url';
import { realpathSync } from 'node:fs';
import path from 'node:path';
import rehypeReading from './src/lib/rehype-reading.mjs';
import remarkCjkFriendly from 'remark-cjk-friendly';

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
 * @property {{brand:{label:string, href:string}, links:{label:string, href:string, current?:boolean, lang?:string}[]}} [network]
 *           Optional shared bar for a family of sites: the masthead's left side shows the network brand and
 *           its tabs (absolute URLs, the same list on every site); `current: true` marks this site's tab.
 *           The site's own `nav`, RSS and theme toggle stay on the right. `name` still names the site in
 *           <title>, the home page, manifest and RSS.
 * @property {{stats?:boolean, tags?:boolean, category?:boolean, author?:boolean, domain?:boolean, listen?:boolean|'cloud', feedback?:boolean, markRead?:boolean}} [features]
 *           stats page; tags = /tags/ index + per-tag feeds + tag links on entries (frontmatter `tags: string[]`);
 *           category/author/domain browse pages; read-aloud on post pages (true = browser voices,
 *           'cloud' = neural voice via the site's `POST /api/tts`, see ListenCloud.astro);
 *           feedback = owner-only 👍/👎; markRead = owner-only 「标记已读」 that collapses posts in the feed.
 *           Server side for listen:'cloud' / feedback / markRead: re-export `astro-reading-theme/server/*`
 *           from the site's `functions/api/` (see server/README.md).
 * @property {Record<string,string>} [overrides]  Replace theme files with site files. Keys are paths relative to
 *           the theme's `src/` (e.g. 'components/PostEntry.astro', 'pages/[...slug].astro', 'lib/feed.ts'),
 *           values are site paths relative to the project root. Works for injected routes and for
 *           relative imports inside the theme.
 */

/** @param {ThemeConfig} user */
export function resolveConfig(user) {
  if (!user?.name) throw new Error('[astro-reading-theme] `name` is required');
  return {
    lang: 'en',
    description: '',
    tagline: 'every entry links back to its source',
    rssDescription: user.description ?? user.name,
    manifestDescription: user.description ?? user.name,
    nav: [{ label: 'About', href: '/about/' }],
    footerLink: { label: 'Archive', href: '/' },
    overrides: {},
    ...user,
    dek: [user.dek ?? user.description ?? []].flat().filter(Boolean),
    features: { stats: false, tags: false, category: true, author: true, domain: true, listen: true, feedback: false, markRead: false, ...(user.features ?? {}) },
  };
}

const VIRTUAL = 'virtual:astro-reading-theme/config';

/** @param {ThemeConfig} user */
export default function readingTheme(user) {
  const config = resolveConfig(user);
  const themeSrc = path.join(realpathSync(fileURLToPath(new URL('.', import.meta.url))), 'src');
  return {
    name: 'astro-reading-theme',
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
        updateConfig({
          // Appended after the site's own plugins (Astro concatenates arrays on merge).
          // remark-cjk-friendly: let **…** open/close next to CJK punctuation, e.g. 称为**「X」**：
          // (plain CommonMark refuses because 「 sits between a letter and the delimiter).
          markdown: { remarkPlugins: [remarkCjkFriendly], rehypePlugins: [rehypeReading] },
          vite: {
            plugins: [
              {
                name: 'astro-reading-theme-config',
                enforce: 'pre',
                resolveId(source, importer) {
                  if (source === VIRTUAL) return '\0' + VIRTUAL;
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
        if (f.tags) {
          routes.push(['/tags', 'tags.astro']);
          routes.push(['/tags/[tag]/[...page]', 'tags/[tag]/[...page].astro']);
        }
        if (f.category) routes.push(['/category/[category]/[...page]', 'category/[category]/[...page].astro']);
        if (f.author) routes.push(['/author/[author]/[...page]', 'author/[author]/[...page].astro']);
        if (f.domain) routes.push(['/domain/[domain]/[...page]', 'domain/[domain]/[...page].astro']);
        for (const [pattern, file] of routes) injectRoute({ pattern, entrypoint: page(file) });
      },
    },
  };
}
