# Server side (Cloudflare Pages Functions)

Shared handlers for the owner-only features. A site re-exports them from its own
`functions/api/<name>.js`, e.g. `export * from 'astro-reading-theme/server/read.js';`
(Pages bundles functions with esbuild, so package imports resolve from node_modules).

| Feature (`features.*`) | Files | Bindings |
| --- | --- | --- |
| `listen: 'cloud'` | `tts.js` (uses `edge-tts.js`) | `ASSETS` (automatic) |
| `markRead` | `read.js`, `collapsed.js` | D1 `DB` with `reads` table, secret `VOTE_TOKEN` |
| `feedback` | `vote.js`, `votes.js`, `collapsed.js` | D1 `DB` with `votes` table, secret `VOTE_TOKEN` |

Schemas: `../migrations/`.

## Markdown negotiation (`markdown.js`)

Serves each page's Markdown copy (`<page>/index.html.md`, built by the theme) to agents that send
`Accept: text/markdown`, labels direct `.html.md` URLs as `text/markdown`, and answers Markdown-seeking
requests for missing pages with a Markdown 404. HTML requests pass through untouched. Enable it with
`functions/_middleware.js`:

```js
export { onRequest } from 'astro-reading-theme/server/markdown.js';
```

The middleware runs for every request that reaches Pages Functions, so each page view counts as a
Functions invocation.
