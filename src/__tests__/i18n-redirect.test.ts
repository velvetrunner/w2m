import {
  pickLocale,
  pickSuggestion,
  SUPPORTED_LOCALES,
} from '../../worker/index.js';

// Unit tests for the Accept-Language matching used by the Cloudflare Worker
// edge redirect (worker/index.js). The Worker itself runs on the CF runtime,
// but the locale-selection logic is pure and worth pinning down. The site has
// English at the root and Bulgarian at /bg/.

describe('pickLocale', () => {
  it('returns null when English ranks highest (stay on the root)', () => {
    expect(pickLocale('en-US,en;q=0.9')).toBeNull();
    expect(pickLocale('en')).toBeNull();
  });

  it('matches Bulgarian by its base tag', () => {
    expect(pickLocale('bg-BG,bg;q=0.9,en;q=0.8')).toBe('bg');
    expect(pickLocale('bg')).toBe('bg');
  });

  it('honors q-value priority over list order', () => {
    expect(pickLocale('en;q=0.5,bg;q=0.9')).toBe('bg');
    expect(pickLocale('bg;q=0.3,en;q=0.9')).toBeNull();
  });

  it('treats q=0 as "not acceptable", not as a low preference', () => {
    expect(pickLocale('bg;q=0')).toBeNull();
    expect(pickLocale('bg;q=0, en;q=0.5')).toBeNull();
  });

  it('skips unsupported languages', () => {
    expect(pickLocale('fa,he;q=0.9')).toBeNull();
    expect(pickLocale('de-DE,de;q=0.9')).toBeNull();
    expect(pickLocale('ru,bg;q=0.8')).toBe('bg');
  });

  it('handles empty / missing / wildcard input', () => {
    expect(pickLocale('')).toBeNull();
    expect(pickLocale(null)).toBeNull();
    expect(pickLocale(undefined)).toBeNull();
    expect(pickLocale('*')).toBeNull();
  });

  it('only lists non-default locales (English stays at the root)', () => {
    expect(SUPPORTED_LOCALES).toEqual(['bg']);
  });
});

describe('pickSuggestion', () => {
  it('suggests Bulgarian when it is listed after English', () => {
    expect(pickSuggestion('en-US,en;q=0.9,bg;q=0.8', undefined)).toBe('bg');
  });

  it("falls back to the visitor's country", () => {
    expect(pickSuggestion('en-US,en;q=0.9', 'BG')).toBe('bg');
    expect(pickSuggestion(null, 'BG')).toBe('bg');
  });

  it('suggests nothing without a signal', () => {
    expect(pickSuggestion('en-US,en;q=0.9', 'US')).toBeNull();
    expect(pickSuggestion('en-US,en;q=0.9', undefined)).toBeNull();
    expect(pickSuggestion('en,fa;q=0.8', 'IR')).toBeNull();
    expect(pickSuggestion(null, null)).toBeNull();
  });

  it('never suggests a language the browser marks q=0', () => {
    expect(pickSuggestion('en, bg;q=0')).toBeNull();
  });

  it('respects a visitor who chose English over a preferred language', () => {
    // A browser that prefers Bulgarian is redirected on its first visit, so
    // one still on the English root picked English.
    expect(pickSuggestion('bg-BG,bg;q=0.9,en;q=0.8', 'BG')).toBeNull();
  });
});
