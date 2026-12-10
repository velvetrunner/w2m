# w2m: Word to Markdown

Converts Word (.docx) documents to clean, GitHub-flavored Markdown, entirely in the browser. Live at **[w2m.ivan.place](https://w2m.ivan.place)**, in English and Bulgarian (`/bg/`).

w2m is a customized fork of [word-to-markdown-js](https://github.com/benbalter/word-to-markdown-js) by Ben Balter (Apache License 2.0, see [LICENSE](LICENSE)). The converter itself (`src/`) follows upstream; the site (`web/`) is this fork's own.

## What differs from upstream

| Area | Upstream (word2md.com) | This fork |
| --- | --- | --- |
| Domain | word2md.com | w2m.ivan.place |
| Languages | 21 | English (root) and Bulgarian (`/bg/`) |
| Design | Fraunces / Hanken Grotesk, navy and chartreuse | Sofia Sans (Lettersoup), Markdown-marker gutter, cool grey/teal |
| Analytics | Cloudflare Web Analytics and an anonymous conversion count | None |
| Extras | PWA, guides, CLI, npm package, MCP server, WebMCP, promo | Removed |

## Development

Node 24 (see `.nvmrc`).

```bash
npm ci
npm run dev          # Astro dev server
npm run build        # tsc (library) + Astro (site → dist/)
npm test             # Jest unit tests
npm run test:e2e     # Playwright e2e tests (serves dist/; build first)
npm run check        # lint + typecheck + knip + build + test + Worker bundle check
npm run gen:og       # regenerate public/og/<locale>.png after copy changes (build first)
```

If Playwright's own Chrome isn't installed, point the e2e suite and `gen:og` at any Chromium with `CHROMIUM_PATH=/path/to/chromium`.

## Deployment and upstream updates

See [docs/FORK.md](docs/FORK.md): deploying to Cloudflare Workers at w2m.ivan.place, and merging new versions of upstream.

## Credits

The conversion pipeline (mammoth, Turndown, markdownlint, Prettier) and almost all of `src/` are the work of Ben Balter and the word-to-markdown-js contributors. The original project's history is preserved in this repository.
