// Shape of the user-facing string set. Every locale module implements this
// interface, so adding a key to `en` forces every other locale to supply it —
// the type checker is the completeness guard for translations.

interface FaqEntry {
  q: string;
  a: string;
}

interface Step {
  /** Short title, e.g. "Drop". */
  t: string;
  /** One-line description. */
  d: string;
}

export interface UIStrings {
  // Hero
  /** The page's <h1>, e.g. "Word to Markdown". */
  heading: string;
  /** Plain-language line under the heading (kept literal so it translates cleanly). */
  tagline: string;

  // Converter
  dropzoneTitle: string;
  /**
   * Dropzone title on touch screens, where there's nothing to drag. Also the
   * file input's accessible name on every device.
   */
  dropzoneTitleTouch: string;
  dropzoneBrowsePrefix: string; // "or "
  dropzoneBrowseLink: string; // "click to browse"
  /** Line inside the dropzone: size limit + "never uploaded" reassurance. */
  dropzoneNote: string;
  googleDocHint: string;
  convertSectionAria: string;

  // Results
  convertedLabel: string;
  copyButton: string;
  /** The copy button's label while the Confluence wiki markup box is checked. */
  copyConfluenceButton: string;
  /** Transient confirmation shown on the copy button after a successful copy. */
  copiedButton: string;
  downloadButton: string;
  /** The download button's label while the Confluence box is checked. */
  downloadTxtButton: string;
  /** Transient confirmation shown on the download button after a download. */
  downloadedButton: string;
  /** Label for the button that downloads a .zip of the Markdown + extracted images. */
  downloadZipButton: string;
  /**
   * After converting several files at once: downloads one .zip with every
   * file's Markdown (and each one's images in its own folder).
   */
  downloadAllButton: string;
  /** Transient confirmation shown on the .zip download button after a download. */
  downloadedZipButton: string;
  /** Resets the converter to accept another document. */
  convertAnother: string;
  /**
   * Shown under the result actions when the document has images: they're
   * inline (base64) in the Markdown, and the .zip has them as files.
   */
  imagesNote: string;
  /**
   * Checkbox that switches the result to Confluence wiki markup. "Confluence"
   * is a product name and stays untranslated.
   */
  confluenceToggle: string;
  /**
   * Shown while the box is checked: where to paste it. The menu path
   * (Insert → Markup → Confluence wiki) is kept in English.
   */
  confluenceHint: string;
  /** Replaces `imagesNote` while the box is checked: images link by file name. */
  confluenceImagesNote: string;
  /**
   * Converter warnings, shown after a conversion. `sensitivity` and
   * `confidentiality` contain a literal `{label}` placeholder, replaced with
   * the document's own label/marker text.
   */
  warnings: {
    encrypted: string;
    sensitivity: string;
    confidentiality: string;
    protected: string;
    /** Fallback when the dropped content can't be identified. */
    contentLoss: string;
    /**
     * Dropped content, named by kind. `{items}` is replaced with a localized
     * list (Intl.ListFormat) of the `contentKinds` that apply.
     */
    contentLossItems: string;
    /** Plural nouns for the kinds of dropped content, used in `{items}`. */
    contentKinds: {
      equations: string;
      images: string;
      symbols: string;
      objects: string;
      comments: string;
      headersFooters: string;
      textBoxes: string;
      other: string;
    };
    /** Summary of the disclosure holding the converter's raw messages. */
    technical: string;
  };
  panelMarkdown: string;
  /** The output panel's label while the Confluence box is checked. */
  panelConfluence: string;
  panelPreview: string;

  // How it works — heading, then exactly three steps are expected (paired with the step icons
  // in Home.astro by index). Typed as an array rather than a 3-tuple so the
  // per-locale JSON dictionaries type-check cleanly when imported.
  stepsHeading: string;
  steps: Step[];

  // "What gets converted" reference table. Row labels are translated; the
  // Markdown-output column is universal syntax, kept literal in Home.astro and
  // paired with these rows by index (so both arrays must stay the same length).
  conversionHeading: string;
  conversionColElement: string;
  conversionColOutput: string;
  conversionRows: string[];

  // FAQ
  faqHeading: string;
  faqs: FaqEntry[];

  // Footer
  footer: {
    /**
     * Credit for the upstream project. `{project}` and `{author}` are
     * replaced with links (see Layout.astro); keep both placeholders.
     */
    credit: string;
    terms: string;
    privacy: string;
    /** Link text for this site's own source code on GitHub. */
    source: string;
    /** Accessible name for the footer's language-switcher <nav>. */
    languagesLabel: string;
    /** Accessible name for the footer's site-links <nav>. */
    linksLabel: string;
  };
  homeAria: string;

  // <head> / SEO
  metaTitle: string;
  metaDescription: string;
  schemaDescription: string;
  schemaFeatureList: string[];

  // Converter runtime (injected into the DOM as data-* and read by src/index.ts)
  errorGeneric: string;
  docFileError: string;
  /** A .docx that unpacks to more than the converter's limit (a zip bomb, or a huge document). */
  documentTooLargeError: string;
  /** Shown when a dropped file exceeds the in-browser size limit. */
  fileTooLargeError: string;
  /** Shown when the file can't be read as a .docx (corrupt, or not Word at all). */
  invalidFileError: string;
  /** A file that isn't a Word document at all (e.g. README.md, a PDF). */
  notWordFileError: string;
  /** Shown for password-protected documents and legacy .doc files renamed to .docx. */
  protectedFileError: string;
  /** Shown when the copy button can't write to the clipboard (e.g. permission denied). */
  copyFailed: string;
  /**
   * Status while several files convert one after another. `{current}` and
   * `{total}` are numbers, e.g. "Converting 2 of 5…".
   */
  batchProgress: string;
  /** Accessible name of the list of files converted together. */
  batchListLabel: string;
  /** Tag on a file in that list whose conversion had warnings. */
  batchHasWarnings: string;
  /** Announced when some of the files converted together failed. */
  batchSomeFailed: string;
  /**
   * Shown when more files were given at once than the converter takes;
   * `{max}` is that limit.
   */
  tooManyFiles: string;
  /** Announced to assistive tech (aria-live) when a conversion succeeds. */
  conversionAnnouncement: string;
  /** Announced to assistive tech while a conversion is in progress. */
  convertingStatus: string;
  dismiss: string;
  /**
   * "Also available in <this language>", shown IN this language on the English
   * root when the Worker suggests this locale (see LanguageSuggestion.astro).
   */
  suggestLanguage: string;
}
