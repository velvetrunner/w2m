// Generate the social cards (2400×1260, shown at 1200×630): one per locale,
// public/og/<locale>.png.
//
//   npm run build:site && npm run gen:og   (OG_PORT=… if 4329 is taken)
//   npm run gen:og -- bg                   (only these locales)
//
// Serves the built site (dist/) from a tiny static server, opens each
// locale's home page in Chromium so the card uses the page's own self-hosted
// fonts and color tokens, swaps the page body for the card, and screenshots
// it. The outputs are committed, not built in CI. Review them after
// regenerating, especially for overflow in long translations.
/* global document */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
// Needs --experimental-strip-types on Node 22 (see the gen:og npm script).
import { defaultLocale, locales } from '../web/i18n/locales.ts';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const outDir = path.join(root, 'public/og');
const port = Number(process.env.OG_PORT) || 4329;
const base = `http://localhost:${port}`;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function escapeHtml(s) {
  return s.replace(
    /[&<>"]/g,
    (c) => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`,
  );
}

function card({ heading, tagline }) {
  return `
<div id="card">
  <div class="top">w2m</div>
  <h1><span class="mark">#</span>${escapeHtml(heading)}</h1>
  <p class="tagline">${escapeHtml(tagline)}</p>
  <div class="bottom">w2m.ivan.place</div>
</div>
<style>
  html, body { margin: 0; background: var(--desk); }
  #card {
    box-sizing: border-box; width: 1200px; height: 630px;
    padding: 56px 72px 56px 150px; position: relative;
    display: flex; flex-direction: column; justify-content: center;
    background: var(--desk); color: var(--ink); font-family: var(--font-sans);
  }
  .top, .bottom {
    position: absolute; left: 150px; font-family: var(--font-display);
    font-weight: 800; font-size: 34px;
  }
  .top { top: 48px; }
  .bottom {
    bottom: 48px; font-family: var(--font-mono); font-weight: 500;
    font-size: 24px; color: var(--markup);
  }
  h1 {
    position: relative; margin: 0; font-family: var(--font-display);
    font-weight: 800; font-size: 150px; line-height: .9; color: var(--ink);
  }
  .mark {
    position: absolute; right: calc(100% + 22px); top: .42em;
    font-family: var(--font-mono); font-weight: 500; font-size: .42em;
    color: var(--markup);
  }
  .tagline {
    margin: 30px 0 0; max-width: 900px; font-size: 32px; line-height: 1.35;
    color: var(--graphite);
  }
</style>`;
}

const server = createServer((req, res) => {
  const url = new URL(req.url, base);
  let file = path.join(dist, decodeURIComponent(url.pathname));
  if (!file.startsWith(dist)) return res.writeHead(403).end();
  if (existsSync(file) && statSync(file).isDirectory()) {
    file = path.join(file, 'index.html');
  }
  if (!existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
  });
  createReadStream(file).pipe(res);
});

if (!existsSync(path.join(dist, 'index.html'))) {
  throw new Error('dist/ is missing: run `npm run build:site` first.');
}
await new Promise((resolve) => server.listen(port, resolve));

const wanted = process.argv.slice(2);
const targets = wanted.length
  ? locales.filter((l) => wanted.includes(l))
  : locales;

try {
  // CHROMIUM_PATH points at an already-installed Chromium, if the one
  // Playwright downloads isn't there.
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  // bypassCSP: the card's <style> is injected, and the page's CSP (rightly)
  // refuses inline styles it didn't hash.
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
    bypassCSP: true,
  });
  await mkdir(outDir, { recursive: true });
  for (const locale of targets) {
    const url = locale === defaultLocale ? '/' : `/${locale}/`;
    await page.goto(`${base}${url}`);
    const strings = await import(`../web/i18n/${locale}.json`, {
      with: { type: 'json' },
    });
    await page.evaluate((html) => {
      document.body.innerHTML = html;
    }, card(strings.default));
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(() => {
      const el = document.getElementById('card');
      return (
        el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth
      );
    });
    if (overflow) console.warn(`${locale}: the card overflows; check it.`);
    await page.locator('#card').screenshot({
      path: path.join(outDir, `${locale}.png`),
    });
    console.log(`public/og/${locale}.png`);
  }
  await browser.close();
} finally {
  server.close();
}
