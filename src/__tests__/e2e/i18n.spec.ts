import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const bg = JSON.parse(
  readFileSync(new URL('../../../web/i18n/bg.json', import.meta.url), 'utf8'),
);

// Verifies the i18n foundation: English at the root and Bulgarian at /bg/
// render, each page advertises its language and a complete self-referential
// hreflang cluster, and the converter works (and reports errors) in Bulgarian.
// Mirrors the Layout invariants (single <h1>, footer navs present).

const SITE = 'https://w2m.ivan.place';

test.describe('Internationalization', () => {
  test('English home advertises a self-referential hreflang cluster', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${SITE}/`,
    );

    for (const [hreflang, href] of [
      ['en', `${SITE}/`],
      ['bg', `${SITE}/bg/`],
      ['x-default', `${SITE}/`],
    ]) {
      await expect(
        page.locator(`link[rel="alternate"][hreflang="${hreflang}"]`),
      ).toHaveAttribute('href', href);
    }
  });

  test('Bulgarian home renders translated content at /bg/', async ({
    page,
  }) => {
    await page.goto('/bg/');

    await expect(page.locator('html')).toHaveAttribute('lang', 'bg');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${SITE}/bg/`,
    );
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute(
      'content',
      'bg_BG',
    );
    await expect(page.getByText(bg.faqHeading)).toBeVisible();

    // Exactly one <h1> (Layout invariant), the translated heading.
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toContainText(bg.heading);
  });

  test('converter works on the Bulgarian page', async ({ page }) => {
    await page.goto('/bg/');

    await page
      .locator('#file')
      .setInputFiles(
        new URL('../../__fixtures__/h1.docx', import.meta.url).pathname,
      );

    await expect(page.locator('#results')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#output')).toContainText('# Heading 1', {
      timeout: 10000,
    });
    await expect(page.locator('#copy-label')).toHaveText(bg.copyButton);
  });

  test("conversion errors are localized, not the library's English", async ({
    page,
  }) => {
    await page.goto('/bg/');
    // A .docx name with non-ZIP bytes: the worker throws InvalidFileError.
    await page.locator('#file').setInputFiles({
      name: 'povreden.docx',
      mimeType:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: Buffer.from('not a zip file'),
    });

    const error = page.locator('#error-message');
    await expect(error).toBeVisible({ timeout: 10000 });
    await expect(error).toHaveText(bg.invalidFileError);
  });

  test('password-protected (OLE) files get the localized message', async ({
    page,
  }) => {
    await page.goto('/bg/');
    // The OLE/CFB signature marks encrypted .docx and legacy .doc files; the
    // worker throws UnsupportedFileError for it.
    const ole = Buffer.alloc(512);
    Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]).copy(ole);
    await page.locator('#file').setInputFiles({
      name: 'zashtiten.docx',
      mimeType:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: ole,
    });

    const error = page.locator('#error-message');
    await expect(error).toBeVisible({ timeout: 10000 });
    await expect(error).toHaveText(bg.protectedFileError);
  });

  test('footer navs carry localized accessible names', async ({ page }) => {
    await page.goto('/bg/');
    await expect(
      page.locator(`nav[aria-label="${bg.footer.languagesLabel}"]`),
    ).toBeVisible();
    await expect(
      page.locator(`nav[aria-label="${bg.footer.linksLabel}"]`),
    ).toBeVisible();
  });

  test('legal pages carry no hreflang', async ({ page }) => {
    await page.goto('/privacy/');
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(
      0,
    );
  });

  test('language nav lists both languages by endonym and marks the current one', async ({
    page,
  }) => {
    await page.goto('/');
    const switcher = page.locator('nav[aria-label="Language"]');
    await expect(switcher).toBeVisible();

    // Endonyms, no flags. The current locale is a non-link with aria-current.
    await expect(switcher.locator('[aria-current="page"]')).toHaveText(
      'English',
    );
    await switcher.getByRole('link', { name: 'Български' }).click();
    await expect(page).toHaveURL('/bg/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'bg');
  });

  test('the header links to the other language', async ({ page }) => {
    await page.goto('/bg/');
    await page.locator('header').getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL('/');
  });

  test('localized pages advertise their own URL and social card', async ({
    page,
  }) => {
    await page.goto('/bg/');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      `${SITE}/og/bg.png`,
    );
    const jsonLd = JSON.parse(
      (await page
        .locator('script[type="application/ld+json"]')
        .textContent()) ?? '{}',
    );
    const app = jsonLd['@graph'].find(
      (n: { '@type': string }) => n['@type'] === 'WebApplication',
    );
    expect(app.url).toBe(`${SITE}/bg/`);
    expect(app.image).toBe(`${SITE}/og/bg.png`);
    expect(app.inLanguage).toBe('bg');
  });

  test('only localized pages record a language choice in the cookie', async ({
    page,
    context,
  }) => {
    // English-only pages (legal, 404) must not pin a first-time visitor to
    // English, or the edge redirect to their language never happens.
    await page.goto('/privacy/');
    expect(
      (await context.cookies()).find((c) => c.name === 'lang'),
    ).toBeUndefined();

    await page.goto('/bg/');
    expect(
      (await context.cookies()).find((c) => c.name === 'lang')?.value,
    ).toBe('bg');
  });
});
