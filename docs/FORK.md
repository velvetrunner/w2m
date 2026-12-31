# Running the w2m fork

## Deploying to Cloudflare (w2m.ivan.place)

The site is a static Astro build served by a small Cloudflare Worker (`worker/index.js`, configured in `wrangler.jsonc`). The Worker only redirects first-time Bulgarian-speaking visitors from `/` to `/bg/`, shows the "also available in Bulgarian" hint, and answers `Accept: text/markdown` with each page's Markdown twin. Everything else is static assets.

One-time setup, in the Cloudflare dashboard of the account that holds the `ivan.place` zone:

1. **Workers & Pages → Create → Import a repository.** Authorize GitHub for `velvetrunner/w2m` (the Cloudflare GitHub app needs access to this repo).
2. Build settings:
   - **Build command:** `npm run build && npm test`
   - **Deploy command:** `npx wrangler deploy` (the default)
   - **Production branch:** `main`
3. Deploy. The `routes` entry in `wrangler.jsonc` (`w2m.ivan.place`, `custom_domain: true`) makes Cloudflare create the DNS record and TLS certificate for the subdomain on the first deploy. There's nothing to add by hand in DNS, as long as no other record already uses `w2m.ivan.place`.
4. Optional: under the Worker's **Settings → Builds**, turn on builds for non-production branches. Each branch then gets a preview URL running the real Worker.

From then on, **every push to `main` deploys production**. A failing Jest test stops the deploy (the build command runs `npm test`); lint and e2e failures don't, so run `npm run check` and `npm run test:e2e` before merging.

Check after the first deploy:

```bash
curl -sI https://w2m.ivan.place/ | head -1                                    # 200
curl -sI -H 'Accept-Language: bg-BG,bg;q=0.9' https://w2m.ivan.place/ | grep -i location   # /bg/
curl -s -H 'Accept: text/markdown' https://w2m.ivan.place/ | head -1          # # Word to Markdown (w2m)
```

## Merging upstream updates

`upstream` is [benbalter/word-to-markdown-js](https://github.com/benbalter/word-to-markdown-js). Its full history is part of this repository, so new versions merge in with ordinary git.

The **Upstream sync** workflow (`.github/workflows/upstream-sync.yml`) runs every Monday, and on demand from the Actions tab:

- If upstream has new commits that merge without conflicts, it runs `npm run check` on the merged tree and opens (or updates) a pull request from the `upstream-sync` branch, with the result in the description. A pull request opened by a workflow doesn't start the CI workflow itself, so to run the e2e tests too, check out the branch and run `npm run test:e2e`, or push any commit to it.
- It resolves two kinds of conflict by itself: files this fork deleted stay deleted, and `package-lock.json` keeps this fork's version, which the check step's `npm install` then updates for the merged `package.json`.
- If any other file conflicts, it opens an issue listing the conflicting files. With Issues turned off, the run fails instead and lists them in its summary; GitHub emails you about the failed run. Then merge by hand (below).

For pull requests from Actions to work, enable **Settings → Actions → General → Allow GitHub Actions to create and approve pull requests** once.

By hand:

```bash
git remote add upstream https://github.com/benbalter/word-to-markdown-js.git   # once
git fetch upstream main
git switch -c upstream-sync origin/main
git merge upstream/main
```

How to resolve the usual conflicts:

| Where | Keep |
| --- | --- |
| `src/` (the converter) | Upstream's version, then re-apply this fork's two small changes to `src/index.ts`: no `recordConversion` calls (anonymous counter) and no `registerWebMcpTools` / `convertForAgent` (WebMCP). |
| Files this fork deleted (other locales' `web/i18n/*.json`, `web/pwa/`, `web/content/guides/`, `src/cli.ts`, `src/mcp.ts`, promo …) | Keep them deleted: `git rm <file>`. |
| `web/components/`, `web/layouts/`, `web/styles/`, `web/pages/` | This fork's version (`git checkout --ours <file>`), then port any behavior upstream added (a new element id the converter script needs, a new string key). |
| `web/i18n/en.json`, `web/i18n/types.ts` | This fork's version, plus any new keys upstream added. Add each new key to `web/i18n/bg.json` too: `src/__tests__/i18n-completeness.test.ts` fails until every locale has every key. |
| `package.json`, `package-lock.json` | This fork's `package.json` (name `w2m`, private, no `bin`), with upstream's new version numbers and this fork's `overrides` (they patch vulnerable transitive dependencies); then `npm install` to regenerate the lockfile. |
| `uses:` / `image:` lines in `.github/workflows/` | This fork's SHA or digest pin (`actions/checkout@<sha> # v7`). Dependabot bumps the pins weekly. A new step upstream adds by tag gets pinned the same way; zizmor's `hash-pin` policy (`.github/zizmor.yml`) flags any that slip through. |
| `wrangler.jsonc`, `astro.config.mjs` | This fork's domain, fonts and CSP; take upstream's other changes. |

Then run `npm run check` and `npm run test:e2e`, and merge the pull request.
