// Markdown for machines: the home page's Markdown twin and the legal pages'
// source Markdown, which llms.txt / llms-full.txt and
// the `.md` routes (web/pages/[page].md.ts) serve to crawlers and AI agents.
//
// Everything is built from the sources the HTML pages render — the English
// i18n dictionary and the `legal` content collection — so the Markdown can't
// drift from the site. English only: the localized home pages say the same
// thing, and agents read English fine.
import { getCollection } from 'astro:content';
import { useTranslations } from '../i18n';
import { conversionOutputs } from '../components/home/conversion-outputs';

const SITE_NAME = 'Word to Markdown (w2m)';
const UPSTREAM_URL = 'https://github.com/benbalter/word-to-markdown-js';
const SOURCE_URL = 'https://github.com/velvetrunner/w2m';

export interface AgentPage {
  /** The HTML page's path, e.g. "/" or "/privacy/". */
  path: string;
  /** Route param for web/pages/[page].md.ts: "index" serves /index.md. */
  slug: string;
  title: string;
  description: string;
  markdown: string;
}

/** `/` → `/index.md`, `/privacy/` → `/privacy.md`. */
function markdownPath(page: Pick<AgentPage, 'slug'>): string {
  return `/${page.slug}.md`;
}

// A table cell holding literal Markdown: code-format it so it shows as
// syntax, and escape pipes, which end a GFM cell even inside backticks. A
// code span containing backticks needs a longer fence, padded with spaces
// when the text starts or ends with one (CommonMark §6.1).
function codeCell(text: string): string {
  const longestRun = Math.max(
    0,
    ...(text.match(/`+/g) ?? []).map((r) => r.length),
  );
  const fence = '`'.repeat(longestRun + 1);
  const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : '';
  return `${fence}${pad}${text.replaceAll('|', '\\|')}${pad}${fence}`;
}

/** The home page as Markdown, from the same English strings it renders. */
function homeMarkdown(site: URL): string {
  const t = useTranslations('en');
  const steps = t.steps
    .map((s, i) => `${i + 1}. **${s.t}:** ${s.d}`)
    .join('\n');
  const rows = t.conversionRows
    .map((row, i) => `| ${row} | ${codeCell(conversionOutputs[i])} |`)
    .join('\n');
  const faqs = t.faqs.map((f) => `### ${f.q}\n\n${f.a}`).join('\n\n');
  return `# ${SITE_NAME}

> ${t.tagline}

Convert at ${site.href}

## ${t.stepsHeading}

${steps}

${t.googleDocHint}

## ${t.conversionHeading}

| ${t.conversionColElement} | ${t.conversionColOutput} |
| --- | --- |
${rows}

## ${t.faqHeading}

${faqs}
`;
}

/** Every page with a Markdown twin, in llms.txt order. */
export async function agentPages(site: URL): Promise<AgentPage[]> {
  const t = useTranslations('en');
  const legal = await getCollection('legal');
  // A legal page's Markdown source is its twin.
  const fromEntry = (entry: (typeof legal)[number]) => ({
    path: `/${entry.id}/`,
    slug: entry.id,
    title: entry.data.title,
    description: entry.data.description,
    markdown: `${(entry.body ?? '').trim()}\n`,
  });
  return [
    {
      path: '/',
      slug: 'index',
      title: t.metaTitle,
      description: t.metaDescription,
      markdown: homeMarkdown(site),
    },
    ...legal.sort((a, b) => a.id.localeCompare(b.id)).map(fromEntry),
  ];
}

/** llms.txt (https://llmstxt.org): a short index pointing at the Markdown. */
export async function llmsTxt(site: URL): Promise<string> {
  const t = useTranslations('en');
  const pages = await agentPages(site);
  const links = pages
    .map(
      (p) =>
        `- [${p.title}](${new URL(markdownPath(p), site).href}): ${p.description}`,
    )
    .join('\n');
  return `# ${SITE_NAME}

> ${t.metaDescription}

w2m runs entirely client-side: the web page converts documents in the browser and never sends them to a server. The interface is in English and Bulgarian (${new URL('/bg/', site).href}). Every page has a Markdown version at the URLs below, also served for \`Accept: text/markdown\`. The full text of all of them is at ${new URL('/llms-full.txt', site).href}.

## Pages

${links}

## Optional

- [Source code](${SOURCE_URL}): this site's complete source, public on GitHub.
- [Upstream project](${UPSTREAM_URL}): w2m is based on the open-source word-to-markdown-js project by Ben Balter (Apache 2.0).
`;
}

/** llms-full.txt: every page's Markdown, one after another. */
export async function llmsFullTxt(site: URL): Promise<string> {
  const pages = await agentPages(site);
  return pages
    .map((p) => `<!-- ${new URL(p.path, site).href} -->\n\n${p.markdown}`)
    .join('\n---\n\n');
}
