import {
  defineConfig,
  fontProviders,
  passthroughImageService,
} from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import checks from '@nuasite/checks';
import { defaultLocale, localeMeta, locales } from './web/i18n/locales.ts';

// The site is deployed to Cloudflare Workers (Static Assets) at the custom
// domain w2m.ivan.place, which serves from the root, so `base` stays `/`. Output stays `static` (no SSR adapter); the only edge logic
// is worker/index.js, which locale-redirects "/". See docs/cloudflare-migration.md.
//
// Astro owns `web/` (srcDir) so it never collides with `src/`, which is
// owned exclusively by `tsc` for the library, CLI, and server.
export default defineConfig({
  site: 'https://w2m.ivan.place',
  base: '/',
  srcDir: './web',
  outDir: './dist',
  publicDir: './public',
  output: 'static',
  // i18n: English stays at the root (prefixDefaultLocale: false) so existing,
  // indexed URLs (/, /privacy/, /terms/) are unchanged; other locales live under
  // a prefix (/id/, …). The locale list comes from web/i18n/locales.ts.
  i18n: {
    defaultLocale,
    locales,
    routing: { prefixDefaultLocale: false },
  },
  // Every route is a directory index (/de/, /privacy/), so pin trailing slashes
  // to keep canonical, hreflang, and sitemap URLs in one consistent form.
  trailingSlash: 'always',
  // Inline all stylesheets into the HTML to remove the render-blocking CSS
  // request — the landing page paints sooner (especially now that the converter
  // JS is code-split and no longer the gate).
  build: { inlineStylesheets: 'always' },
  // Content-Security-Policy, emitted per page as a <meta http-equiv> tag with
  // hashes for Astro's inline scripts and styles. "Nothing is uploaded" is a
  // promise: connect-src is limited to the same origin, and this fork loads no
  // analytics. `'self'` in script-src covers the code-split /_astro/ chunks
  // and the module Web Worker. Style *attributes* are
  // blocked once hashes are present, so markup must not use style="…".
  // frame-ancestors can't be set from a <meta> tag; it's in public/_headers.
  // Shiki highlights with inline style attributes, which the CSP blocks, and
  // the only Markdown (the legal pages) has no code blocks.
  markdown: { syntaxHighlight: false },
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data: blob:",
        "font-src 'self'",
        "connect-src 'self'",
        "worker-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      scriptDirective: {
        resources: ["'self'"],
      },
      styleDirective: { resources: ["'self'"] },
    },
  },
  integrations: [
    // Generate sitemap-index.xml / sitemap-0.xml for the pages (uses `site`).
    // The `i18n` block makes the sitemap emit <xhtml:link rel="alternate">
    // hreflang entries per localized page — Astro's top-level i18n config does
    // NOT propagate here, so it is derived from the same locale module.
    //
    // No <lastmod>: it was the build timestamp, identical on every URL and
    // changing on every build, which search engines learn to ignore.
    sitemap({
      i18n: {
        defaultLocale,
        locales: Object.fromEntries(
          locales.map((l) => [l, localeMeta[l].sitemapLocale]),
        ),
      },
    }),
    // Build-time SEO / accessibility / performance / GEO validation. Output is
    // clean (0 errors), so errors fail the build; warnings are advisory.
    checks({
      mode: 'essential',
      seo: true,
      performance: true,
      accessibility: true,
      geo: true,
      failOnError: true,
      failOnWarning: false,
    }),
  ],
  // We use astro:assets only for the Fonts API, not image optimization, so opt
  // out of the default sharp image service (avoids a hard sharp dependency).
  image: { service: passthroughImageService() },
  // Self-hosted fonts, read from the @fontsource-variable packages in
  // node_modules at build time (npm provider, remote: false), so builds need
  // no network and pages make no third-party request. Sofia Sans is by the
  // Bulgarian foundry Lettersoup and carries Bulgarian Cyrillic forms (picked
  // by `lang="bg"` through the font's `locl` feature). Each `cssVariable` is
  // consumed by the Tailwind @theme tokens in global.css. A generic last
  // fallback turns on Astro's size-adjusted fallback face, softening the swap.
  fonts: [
    {
      provider: fontProviders.npm({ remote: false }),
      name: 'Sofia Sans Variable',
      cssVariable: '--font-sofia',
      weights: ['1 1000'],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'],
      fallbacks: ['system-ui', 'sans-serif'],
      display: 'swap',
      options: { package: '@fontsource-variable/sofia-sans' },
    },
    {
      provider: fontProviders.npm({ remote: false }),
      name: 'Sofia Sans Extra Condensed Variable',
      cssVariable: '--font-sofia-xc',
      weights: ['1 1000'],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'],
      fallbacks: ['Arial Narrow', 'sans-serif'],
      display: 'swap',
      options: { package: '@fontsource-variable/sofia-sans-extra-condensed' },
    },
    {
      provider: fontProviders.npm({ remote: false }),
      name: 'JetBrains Mono Variable',
      cssVariable: '--font-jetbrains',
      weights: ['100 800'],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext', 'cyrillic'],
      fallbacks: ['ui-monospace', 'monospace'],
      display: 'swap',
      options: { package: '@fontsource-variable/jetbrains-mono' },
    },
  ],
  vite: {
    plugins: [tailwindcss()],
    // Bundle the conversion Web Worker (src/converter.worker.ts) as ES modules
    // rather than Vite's default IIFE. The worker is already created with
    // `{ type: 'module' }`, and the heavy CJS deps (markdownlint, domino) rely on
    // Rollup's ESM interop `require` shim — under IIFE output those free `require`
    // references stay bare globals and throw "require is not defined" in the
    // worker (the main-thread bundle is ESM and gets the shim, which is why the
    // fallback path works). ES output matches it, so the worker converts for real.
    // Safe compatibility-wise: the worker is already created as a module worker
    // (`{ type: 'module' }`), so ES output doesn't narrow browser support.
    worker: { format: 'es' },
    optimizeDeps: {
      // The converter UI's client <script> imports src/index.ts, which pulls
      // in heavy deps (mammoth, jszip, turndown). Point Vite's cold-start
      // dependency scanner at that real entry so it doesn't try to parse the
      // .astro pages as JS (which fails: "Expected '>' but found 'title'").
      entries: ['src/index.ts'],
    },
  },
});
