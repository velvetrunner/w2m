# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**This repo is a fork.** It's a customized copy of [benbalter/word-to-markdown-js](https://github.com/benbalter/word-to-markdown-js) (word2md.com), published at **https://w2m.ivan.place** with its own design, only English and Bulgarian, and none of upstream's analytics, PWA, guide pages, CLI/npm package, or MCP server. Keep `src/` (the converter) close to upstream so merges stay easy; `web/` (the site) is the fork's own. [docs/FORK.md](docs/FORK.md) covers the Cloudflare setup, the weekly upstream-sync workflow (`.github/workflows/upstream-sync.yml`), and how to resolve merge conflicts. Upstream files the fork deleted stay deleted when upstream changes them.

## Commands

```bash
npm run dev          # Astro dev server for the site
npm run build        # Full build: tsc (build:js) then Astro (build:site)
npm run build:js     # Compile the Node library to build/ (tsc)
npm run build:site   # Type-check (.astro) + build the static site to dist/
npm run preview      # Preview the production site build
npm test             # Jest unit/integration tests with coverage
npm run test:e2e     # Playwright end-to-end tests (serves dist/; run `npm run build` first)
npm run lint         # eslint + prettier --check
npm run typecheck    # tsc over the tests (tsconfig.test.json; ts-jest only transpiles) and the browser code (tsconfig.browser.json)
npm run knip         # unused files, exports, and dependencies
npm run fix          # eslint --fix + prettier --write
npm run all          # fix + typecheck + test + build (quick loop; not everything CI runs)
npm run check        # what CI's build job runs: lint + typecheck + knip + build + test + Worker bundle check
```

Run a single unit test: `NODE_OPTIONS=--experimental-vm-modules npx jest src/__tests__/quotes.test.ts`

Run a single e2e spec: `npx playwright test src/__tests__/e2e/i18n.spec.ts`. The preview server uses port 8080; set `E2E_PORT=<port>` to run alongside another checkout's suite (a global setup fails fast if the server on the port isn't serving this checkout's `dist/`).

Node 24.21.0 is pinned (`.nvmrc`, `.tool-versions`, Volta). The `--experimental-vm-modules` flag is required because the project is pure ESM and Jest runs the TS sources via `ts-jest` ESM preset.

## Architecture

Two source directories, owned by two different build tools that must never collide:

- **`src/`** — owned exclusively by `tsc`. Compiles to `build/` (the Node library `build/main.js`, used by the tests; the fork publishes no package or CLI). `src/index.ts` is the _browser_ entry and, with `src/worker-client.ts` and the worker files, is **excluded from tsc** (see `tsconfig.json`) because Astro/Vite bundles it instead. `astro check` doesn't reach `.ts` modules, so `npm run typecheck` checks the browser code through `tsconfig.browser.json`.
- **`web/`** — owned exclusively by Astro (`srcDir: ./web`). Builds the static site to `dist/`. Astro's `publicDir` is `./public`.

This split is deliberate so the two tool-chains don't fight over the same files. When adding code, put converter logic in `src/` and site/UI in `web/`.

### Conversion pipeline (`src/main.ts`)

The core converter is environment-agnostic (accepts a file path string in Node, or an `ArrayBuffer` in the browser). The pipeline:

0. `rewriteDocx` edits the `.docx` before Mammoth (one JSZip read and write, each pass best-effort). `labelCompoundNumbering` (`src/numbering.ts`): Mammoth's numbering model has no level text, start values, or list identity, so a list with a level like `%1.%2` (or `w:isLgl`) is written out as literal text (`## 1. Scope`, `1.1 Purpose`) with its numbering switched off. Ordinary lists stay Markdown lists, but an item Word numbers other than 1 gets a `<token><n>Z` marker run, which `applyListStarts` (first thing in `processHtml`) turns into its `<ol start>` and removes, so a list Mammoth restarts after an interruption continues from Word's number. A heading (style `heading 1`–`6`) in an ordinary list gets its number as text too. Counters are per list definition (`w:abstractNum`), as Word counts them; a list's `w:startOverride` applies once, at its first paragraph of that level. `numberedLists: 'bullets'` skips the pass. Then `extractEquations` (`src/equations.ts`) — Mammoth drops Office Math, so unless `equations: 'strip'`, each `<m:oMath>`/`<m:oMathPara>` is converted to LaTeX and swapped in the `.docx` for a plain-text placeholder run; `restoreEquations` puts it back as `$…$` (or a `$$` block when alone on its line) after step 5, so Turndown never escapes it
1. **mammoth** — `.docx` → HTML. A `transformDocument` tags wholly-monospace paragraphs (Word's usual code-block encoding) with a synthetic style, which a style map — alongside the real `Preformatted Text`/`HTML Preformatted` styles — maps to `<pre><code>` so code fences verbatim (no Markdown escaping of `[] {} <> * -`)
2. `processHtml` — single-pass DOM fixups: apply list-start markers, replace a list whose one item holds only a list (Mammoth's empty parent for an orphaned sub-item) with that list unless a same-kind list is adjacent, unwrap single-cell `<pre>` code tables (Word wraps code blocks in a shaded 1×1 table), expand merged cells (`colspan`/`rowspan`) into a full grid so every row matches the header, flatten lists and headings in cells into `<br>`-separated lines (so the table stays a GFM table instead of raw HTML), rewrite links to Word bookmarks (`#_Toc…`) to the target heading's GitHub slug (via `github-slugger`) or unwrap them, promote a table's first row to `<th>` (Turndown needs a header row), strip Unicode bullets from `<li>`, and (with `numberedLists: 'bullets'`) rename `<ol>` to `<ul>`, skipping Mammoth's footnote/endnote list
3. **Turndown** (`@joplin/turndown` + gfm plugin) — HTML → Markdown, with `addFootnoteRules` turning Mammoth's footnote/endnote markup into GFM `[^1]` footnotes (unless `footnotes: 'preserve'`)
4. `normalizeText` (strip non-breaking spaces, smart quotes → ASCII)
5. **markdownlint** `applyFixes` → **prettier** (markdown parser)

`markdownToConfluence()` (`src/confluence.ts`, loaded by a dynamic import so plain conversions skip its parser) turns the finished Markdown into Confluence wiki markup with remark's mdast, after the pipeline rather than as a stage of it, so every fix above carries over and the web page's **Confluence wiki markup** checkbox (`web/scripts/converter/format.ts`) re-renders a result without converting again.

`convertHtml()` runs steps 2–5 on an HTML string (rich text pasted onto the page; the worker accepts `{ id, html }` messages), after stripping Word and Google Docs clipboard markup. `convert()` returns just the markdown string; `convertWithWarnings()` additionally calls `extractDocumentProperties()` (reads the `.docx` zip via JSZip to detect encryption, MIP/sensitivity labels, confidentiality markers, document protection) and returns a `ConvertResult`: `{ markdown, warnings, warningDetails, images? }`, where `warningDetails` gives each warning a machine-readable `kind` and `images` is set only with `images: 'extract'`. The web UI uses `convertWithWarnings`. Typed error classes (`UnsupportedFileError`, `FileNotFoundError`, `InvalidFileError`, `FilePermissionError`, `DocumentTooLargeError`, `ConversionError`) are thrown for user-facing messaging — preserve them when refactoring.

### Browser entry (`src/index.ts`)

Privacy is a core constraint: **all conversion happens client-side; nothing is uploaded.** The heavy deps are **loaded lazily** so the landing page paints without them (its own script is ~8KB gzipped). Keep these imports lazy:

- The converter (mammoth, turndown, jszip, domino, prettier, markdownlint, ~355KB gzipped) runs in a Web Worker (`src/converter.worker.ts`, driven by `src/worker-client.ts`), started on user intent or browser idle. A main-thread copy (`import('./main.js')`) loads only if the worker can't start (it doesn't say it's ready within `WORKER_READY_TIMEOUT`). A worker can die mid-conversion without an error event (out of memory), so the page watches for silence rather than total time: the worker posts `{ type: 'progress', stage }` as each pipeline stage starts (the internal `src/progress.ts` hook, not exported from the package) and as each request arrives, and `WORKER_SILENCE_TIMEOUT` (2 minutes, sized from measured worst-stage times; see its comment) without any message while a conversion is pending fails it as `timeout` and logs the last stage heard to the console. There's no overall cap, so a slow document that keeps reporting finishes however long it takes. A new stage that can run long should report progress.
- The preview renderer (unified/remark/rehype, ~52KB gzipped) runs on the main thread and loads when a conversion starts (`web/scripts/converter/preview.ts`).

`src/index.ts` wires the page's events to the conversion; the UI pieces (alerts, warnings, downloads, preview, strings) live in `web/scripts/converter/`, Astro-owned like the rest of the site and so outside tsc.

### i18n

Two locales: English at the root (`prefixDefaultLocale: false`) and Bulgarian under `/bg/`. The Bulgarian copy addresses the reader with informal "ти". `web/pages/index.astro` (English) and the dynamic `web/pages/[locale]/index.astro` (Bulgarian, via `getStaticPaths`) render the shared `web/components/Home.astro`; components read the locale from `Astro.currentLocale`, not a prop. UI strings are per-locale JSON in `web/i18n/`, typed by `web/i18n/types.ts`.

**`web/i18n/locales.ts` is the single source of truth for locales** (codes, `htmlLang`, `ogLocale`, sitemap tag, endonym). `astro.config.mjs` (routing + sitemap), `web/i18n/index.ts`, `worker/index.js`, and the tests all derive from it; keep it pure data, since the Astro config, the Worker bundle, and Jest all import it. To add a language: add an entry there, add `web/i18n/<locale>.json` and its import in the `dictionaries` record in `web/i18n/index.ts` (a missing one is a type error), then run `npm run build:site && npm run gen:og` to create `public/og/<locale>.png`. `src/__tests__/i18n-completeness.test.ts` enforces that every locale has every key (astro check can't see missing JSON keys), and `i18n-locale-sync.test.ts` that each locale has its dictionary and OG image. `i18n-redirect.test.ts` uses `fa`/`he`/`el` as "unsupported" languages and asserts they stay that way. To bulk-add locales, `scripts/translate-i18n.mjs` generates structure-preserving `web/i18n/<locale>.json` files (see `scripts/README.md`).

### Deployment

The site deploys to **Cloudflare Workers (Static Assets)** via `wrangler deploy` (`wrangler.jsonc`, Worker `w2m`, custom domain `w2m.ivan.place`), serving `dist/`. `worker/index.js` runs **only on `/` and the English pages with a Markdown twin** (`run_worker_first`). A request whose `Accept` prefers `text/markdown` gets the page's twin (see _Agents_ below). Otherwise it 302-redirects first-time visitors on `/` to `/bg/` when `Accept-Language` prefers Bulgarian (a `lang` cookie, set by localized pages only, makes it fire at most once). There is no analytics: the fork removed upstream's `/api/event` conversion counter (an Analytics Engine beacon). `runConversion` in `src/index.ts` keeps its `_source` parameter so upstream merges apply cleanly. Visitors who stay on the English root can instead get a dismissible "also available in …" banner: `pickSuggestion` picks a supported language listed after English, else one mapped to their `request.cf.country` (`countries` in `locales.ts`), and the Worker tags `<html data-suggest-locale>` via HTMLRewriter for `web/components/home/LanguageSuggestion.astro` to reveal. Location only ever suggests, never redirects; a `hint=off` cookie ends it. Every other path is served straight from assets; unknown paths get `dist/404.html` (`not_found_handling`). Response headers (security headers, immutable caching for `/_astro/*`) live in `public/_headers`.

**Every push to `main` deploys production** (once the Cloudflare side is set up as in docs/FORK.md). Cloudflare's Git integration (Workers Builds) builds and deploys w2m.ivan.place from each commit on `main` without waiting for CI; its build command is `npm run build && npm test`, so a Jest failure stops a deploy but lint, knip, and e2e failures don't. Every other branch gets a Worker Previews build (`npm run build && npm test`, then `npx wrangler preview`) with a preview URL, the only place the Worker runs before production. The `workers.dev` route is off (`workers_dev: false`). Before pushing or merging to `main`, run `npm run check` (lint, typecheck, knip, build, test, and the Worker bundle check, as CI's `build` job runs them), plus `npm run test:e2e` for site changes. `npm run all` is a quicker fix-and-test loop that skips knip and the Worker bundle check; neither runs e2e or `npm audit`, which CI also runs. Never run `wrangler deploy` yourself.

**No offline support:** the fork drops upstream's service worker and web manifest. The e2e config still blocks service workers.

**CSP:** every page carries a Content-Security-Policy `<meta>` generated by Astro (`security.csp` in `astro.config.mjs`), with hashes for inline scripts/styles and `connect-src 'self'`. Don't use `style="…"` attributes in markup — they're blocked (set styles via classes, or via `element.style` from JS, which CSP allows). Two traps: Astro only hashes scripts it processes, so **never use `<script is:inline>`** (a server-side condition goes in a `data-*` attribute the processed script reads); and a boolean `data-*` prop renders `{false}` as `"false"`, so pass `undefined` to omit it. `src/__tests__/e2e/csp.spec.ts` fails on any reported violation.

### Agents and crawlers

`web/agent/markdown.ts` builds Markdown for machines from the same sources the HTML renders (`web/i18n/en.json`, the `legal` collection): `/llms.txt` and `/llms-full.txt` (`web/pages/llms*.txt.ts`) and a Markdown twin of every English page (`web/pages/[page].md.ts`: `/index.md`, `/privacy.md`, …). Layout advertises a page's twin with `<link rel="alternate" type="text/markdown">` (the `markdownPath` prop), and the Worker serves it for `Accept: text/markdown`. A new English page with a twin goes in `agentPages()` and in `run_worker_first` in `wrangler.jsonc`; `src/__tests__/agent-markdown.test.ts` checks the two agree. `public/robots.txt` sets `Content-Signal: search=yes, ai-input=yes, ai-train=yes`, a deliberate choice to welcome AI use.

### Build artifacts (`build/`, `dist/`)

Both `build/` (the tsc library output) and `dist/` (the site) are **gitignored** — neither is committed. CI rebuilds them and uploads `dist/` for the e2e job to serve instead of rebuilding.

### Releasing

Nothing is released: the fork publishes no npm package, CLI, or MCP bundle, and deploys only through Cloudflare from `main`. Push branches with `git push --no-follow-tags`.

### Local e2e in a container

Playwright's config uses the `chrome` channel; where that isn't installed, set `CHROMIUM_PATH` to a Chromium binary (e.g. `CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:e2e`). `npm run gen:og` honors the same variable.
