# Continuum

Continuum is the shared Astro theme for the maxOS reading sites (now `reading`), and the source of the header
and colors that every maxOS site shares (`family.mjs`).
The package is named `continuum`; the GitHub repository is still `jay1803/astro-reading-theme`.
Fix or improve the front end **once here**, then bump the dependency in each site.

## What it provides

- `BaseLayout`, `PostEntry`, `InfiniteFeed`, `ListenButton` components and `lib/*` helpers
- An Astro integration that injects the standard routes: home/pagination, post pages,
  offline page + manifest, PWA manifest, RSS, and optionally stats and author/category/domain browsing
- Per-site differences (name, language, nav, footer, descriptions) via config instead of forks

Sites keep only: `src/content/`, `src/content.config.ts`, `src/pages/about.astro`, `public/`, `astro.config.mjs`.

## Use in a site

```bash
npm i continuum@github:jay1803/astro-reading-theme#v0.11.0
```

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import remarkGfm from 'remark-gfm';
import readingTheme from 'continuum';
import rehypePangu from 'continuum/rehype-pangu';

export default defineConfig({
  site: 'https://example.maxoxo.me',
  integrations: [
    readingTheme({
      name: 'Example',                   // also the big home page title, one word per line
      lang: 'en',                        // <html lang>; 'zh-CN' etc. switches UI labels to Chinese
      description: 'Home page description',
      dek: ['Line one.', 'Line two.'],   // lines under the home page title; defaults to description
      tagline: 'every entry links back to its source', // footer
      nav: [{ label: 'About', href: '/about/' }],
      footerLink: { label: 'Archive', href: '/' },
      // Optional: shared bar for a family of sites. Left side = network brand + tabs (same list on every
      // site, `current` marks this one); the site's own nav, RSS and theme toggle move to the right.
      // network: { brand: { label: 'Home', href: 'https://example.com/' },
      //            links: [{ label: 'Blog', href: 'https://example.com/' }, { label: 'Example', href: '/', current: true, sep: true }] },
      // `sep: true` draws a faint divider before that tab, e.g. between the main site's tabs and sibling sites.
      // Optional: share the light/dark choice with sibling sites through a parent-domain cookie
      // ('light' | 'dark' | 'system'); it wins over this site's localStorage and the toggle writes it.
      // sharedTheme: { cookie: 'site-theme', domain: 'example.com' },
      features: { stats: false, category: true, author: true, domain: true, listen: true },
      overrides: {}, // see below
    }),
  ],
  markdown: { gfm: false, remarkPlugins: [[remarkGfm, { singleTilde: false }]], rehypePlugins: [rehypePangu] },
  build: { inlineStylesheets: 'always' },
});
```

In a site's own pages (e.g. `about.astro`):
`import BaseLayout from 'continuum/layouts/BaseLayout.astro';`

A site-owned file in `src/pages/` wins over an injected route with the same pattern.

## Overriding theme files

When a site needs different markup (e.g. `oddly`'s `PostEntry` and post page), keep its own copy
under `src/overrides/` and register it. Keys are paths relative to the theme's `src/`, values are
paths relative to the site root:

```js
readingTheme({
  name: 'oddly',
  overrides: {
    'components/PostEntry.astro': 'src/overrides/components/PostEntry.astro',
    'pages/[...slug].astro': 'src/overrides/pages/[...slug].astro',
    'lib/feed.ts': 'src/lib/feed.ts',
  },
});
```

This replaces both injected routes and the theme's own relative imports (so `InfiniteFeed`
picks up the site's `PostEntry`). Inside override files import theme code via the package, e.g.
`import { base } from 'continuum/lib/base.ts'`. A wrong key fails the build immediately.
Keep overrides to a minimum: each one is a copy that will not receive theme fixes.

## Releasing a change

1. Branch, pull request, squash merge. Set the version in `package.json` and add a changelog line below.
2. Tag the merge commit `vX.Y.Z` and push the tag. Sites install tags, never a branch or a bare commit.
3. In each site that uses the theme: `npm i continuum@github:jay1803/astro-reading-theme#vX.Y.Z`, build, push.
   If page markup changed, bump the cache names in the site's `public/sw.js`.
4. `npm run check:family` once the sites are live.

## Local development against a site

```bash
cd ../astro-reading-theme && npm install
cd ../some-site && npm install --no-save ../astro-reading-theme && npm run dev
```

(`--no-save` keeps the local link out of the site's `package.json`.)

## Sites

| Site | Repository | Front end | Published by |
| --- | --- | --- | --- |
| read.maxoxo.me | `reading` | this theme, no overrides | push to `main`, Cloudflare Pages |
| maxoxo.me | `new.maxoxo.me` | own Astro front end | merge to `main`, Cloudflare Workers |
| recipes.maxoxo.me | `recipes` | own Astro front end | merge to `main`, Cloudflare Workers |
| work.maxoxo.me | `MaxAI` | own MkDocs theme | a release (`VERSION` change) that the owner asks for |

agent.maxoxo.me (`agent-learning`, archived) was retired on 2026-12-27. A Cloudflare redirect rule sends every address to the
same path on read.maxoxo.me, which has all of its entries, so keep those entry addresses unchanged there.

Screen designs for these sites are in the private repository `jay1803/ContinuumDesignScreens`.

### Shared header and colors

`family.mjs` holds the header tabs, the neutral colors and the light/dark cookie of the four sites with the
shared header. Sites on this theme import it:

```js
import { familyNetwork, familyTheme } from 'continuum/family';
readingTheme({ network: familyNetwork('阅读'), sharedTheme: familyTheme });
```

The other three keep a copy, because their front ends are not built on this theme:
`src/config/site.ts` (maxoxo.me), `src/components/Topbar.astro` (recipes), `theme/main.html` (MaxAI).
To change a tab or a color, change `family.mjs` first, then run `npm run check:family`: it reads the live
sites and lists what each one still has to change. It also checks the tags a shared link needs
(description, canonical, Open Graph).

## Changelog

- 0.11.0: two owner marks replace 👍, 👎 and 「标记已读」: 「标记已读」 (finished it, interested) and 「不感兴趣」, on feed entries
  and post pages. A post has one mark at most. `features.markRead` is gone; `features.feedback` turns on both.
- 0.10.0: the feed index fills the screen below the top bar; for the owner, unread entries are dark and heavier with a dot, read ones plain grey.
- 0.9.0: `noindex: true` keeps a whole site out of search results. Off by default.
- 0.8.1: long domain names in page titles wrap at the dot on narrow phones.
- 0.8.0: `continuum/family` (shared header tabs, colors, light/dark cookie) and `npm run check:family`;
  domain, author, category and tag pages have a description.
- 0.3.0: new default design (monochrome, sans-serif, left-aligned).
  - Feed entries get a large entry number, a sticky side rail on wide screens (source, author, length,
    saved date, section list, source link) and a second top-bar row that tracks the entry being read
    and opens an index of loaded entries. Post pages number their `##` sections and get the same rail.
  - Stats page: summary tiles, domain/author breakdown with share and latest title.
  - New config: `dek`. UI labels follow `lang` (`zh*` → Chinese, otherwise English).
  - The integration now appends `rehype-reading` to the site's rehype plugins: it marks bold runs that
    open a line as labels (`strong.lead-in`, plain bold) so inline bold gets a highlight, keeps short
    single-token table cells on one line, and wraps tables for horizontal scroll.
  - No web fonts: Inter if installed, else the system UI font; Chinese uses PingFang / YaHei / Noto Sans.
  - Removed the scroll-progress bar; the refresh button is an icon and its status is a transient toast.
  - Upgrading a site: the old CSS variable names (`--paper`, `--accent`, `--ink-soft`, `--font-mono`, …)
    still resolve, but overrides of `PostEntry`, `[...page]` or `[...slug]` keep the 0.2 markup and
    should be compared against the new files. Sites that cache pages in a service worker should bump
    the page cache name so readers get the new HTML. Locally, delete `node_modules/.astro` once so
    Astro re-renders markdown with the new plugin.
- 0.2.1: deterministic ordering (date ties broken by id; stats ties by name) via `lib/sort.ts`.
- 0.2.0: `overrides` option; `features.browse` split into `category`/`author`/`domain`; `features.listen`;
  offline manifest follows `nav` instead of hard-coding `/stats/`.
- 0.1.0: initial extraction.

## Search and agents

On by default (turn parts off with `agents: { sitemap, robots, llms, markdown }`):

- Every page has a canonical URL, Open Graph and Twitter meta; posts are `og:type=article` with a
  published time. Set `ogImage` (and `ogImageLarge` for a wide card) for a share image.
- `noindex: true` (default `false`) puts `<meta name="robots" content="noindex, follow">` on every page, to keep
  the whole site out of search results. `/robots.txt` still allows crawling: a crawler that is blocked never sees the tag.
- JSON-LD: WebSite + Blog on the home page, an Article on each post that `isBasedOn` the source.
  Set `owner: { name, url }` to name the person behind the site.
- `/sitemap-index.xml` (via @astrojs/sitemap, the offline page excluded) and `/robots.txt` pointing to it.
- `/llms.txt` with wording from `llms: { summary, use, notes }`, plus generated reading paths and entries.
- A Markdown copy of the home page (`/index.html.md`) and of every post (`/<slug>/index.html.md`), linked as
  `rel=alternate type=text/markdown`. To serve them for `Accept: text/markdown`, re-export
  `continuum/server/markdown.js` from `functions/_middleware.js` (see server/README.md).
- Fonts: only Geist's Latin subset is downloaded, preloaded, with `font-display: optional`, so text
  never jumps when the font arrives; CJK uses the system fonts.
