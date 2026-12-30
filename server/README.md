# Server side (Cloudflare Pages Functions)

Shared handlers for the owner-only features. A site re-exports them from its own
`functions/api/<name>.js`, e.g. `export * from 'continuum/server/vote.js';`
(Pages bundles functions with esbuild, so package imports resolve from node_modules).

| Feature (`features.*`) | Files | Bindings |
| --- | --- | --- |
| `listen: 'cloud'` | `tts.js` (uses `edge-tts.js`) | `ASSETS` (automatic) |
| `feedback` | `vote.js`, `votes.js`, `collapsed.js`, `read.js` (older pages only) | D1 `DB` with `votes` and `reads` tables, secret `VOTE_TOKEN` |

Schemas: `../migrations/`.

## Markdown negotiation (`markdown.js`)

Serves each page's Markdown copy (`<page>/index.html.md`, built by the theme) to agents that send
`Accept: text/markdown`, labels direct `.html.md` URLs as `text/markdown`, and answers Markdown-seeking
requests for missing pages with a Markdown 404. HTML requests pass through untouched. Enable it with
`functions/_middleware.js`:

```js
export { onRequest } from 'continuum/server/markdown.js';
```

The middleware runs for every request that reaches Pages Functions, so each page view counts as a
Functions invocation.
