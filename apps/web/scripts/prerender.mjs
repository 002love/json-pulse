import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(__dirname, '..');
const distDir = resolve(appDir, 'dist');
const docs = JSON.parse(readFileSync(resolve(appDir, 'src/lib/docs-content.json'), 'utf8'));
const pkgJson = JSON.parse(readFileSync(resolve(appDir, '../../packages/json-pulse/package.json'), 'utf8'));

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderRootHtml() {
  const formatItems = docs.formats
    .map(
      (f) =>
        `<div class="py-3.5 space-y-1"><dt class="font-mono text-[13px] font-medium text-[var(--fg)]">${escapeHtml(f.label)}</dt><dd class="text-[14px] leading-[1.6] text-[var(--fg-muted)]">${escapeHtml(f.detail)}</dd></div>`,
    )
    .join('\n');

  const stepsHtml = docs.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('\n');
  const limitsHtml = docs.limitations.map((l) => `<li>${escapeHtml(l)}</li>`).join('\n');

  const exampleCards = docs.examples
    .map(
      (ex) => `<a href="/examples/${escapeHtml(ex.slug)}/" class="block p-4 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] no-underline space-y-1.5">
        <div class="text-[14px] font-medium text-[var(--fg)]">${escapeHtml(ex.heading)}</div>
        <p class="text-[13px] leading-[1.55] text-[var(--fg-muted)]">${escapeHtml(ex.summary)}</p>
      </a>`,
    )
    .join('\n');

  const faqHtml = docs.faq
    .map(
      (item) => `<div class="py-4 space-y-1.5">
        <h3 class="text-[15px] font-medium text-[var(--fg)]">${escapeHtml(item.question)}</h3>
        <p class="text-[14px] leading-[1.6] text-[var(--fg-muted)]">${escapeHtml(item.answer)}</p>
      </div>`,
    )
    .join('\n');

  return `<div class="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--fg)]">
  <header class="max-w-[960px] w-full mx-auto px-6 h-14 flex items-center justify-between">
    <div class="flex items-center gap-2.5">
      <a href="/" class="font-mono text-[15px] font-medium tracking-[-0.02em] text-[var(--fg)] no-underline">json-pulse</a>
      <a href="https://www.npmjs.com/package/json-pulse" class="inline-flex items-center px-1.5 py-0.5 rounded-[5px] border border-[var(--border)] bg-[var(--bg-subtle)] font-mono text-[11px] text-[var(--fg-muted)] no-underline">v${escapeHtml(pkgJson.version)}</a>
    </div>
    <nav class="flex items-center gap-3 text-[13px] text-[var(--fg-muted)]">
      <a href="https://github.com/002love/json-pulse" class="hover:text-[var(--fg)]">GitHub</a>
      <a href="/llms.txt" class="font-mono hover:text-[var(--fg)]">/llms.txt</a>
    </nav>
  </header>

  <main class="flex-1 max-w-[960px] w-full mx-auto px-6 space-y-20">
    <section class="pt-14 pb-6 space-y-5">
      <h1 class="max-w-[760px] font-semibold tracking-[-0.025em] leading-[1.12] text-[var(--fg)]" style="font-size: var(--t-xl)">JSON inspector for data that&#39;s still arriving.</h1>
      <p class="max-w-[600px] text-[15px] leading-[1.6] text-[var(--fg-muted)]">Renders partial streams, 100k+ nodes and live diffs in one React component. Zero dependencies, React ≥18.</p>
      <pre class="m-0 p-3 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] font-mono text-[13px]"><code>npm install json-pulse</code></pre>
    </section>

    <section id="documentation" class="max-w-[680px] space-y-10">
      <div class="space-y-3">
        <h2 class="text-[20px] font-semibold tracking-[-0.02em] text-[var(--fg)]">${escapeHtml(docs.overview.heading)}</h2>
        ${docs.overview.paragraphs.map((p) => `<p class="text-[15px] leading-[1.6] text-[var(--fg-muted)]">${escapeHtml(p)}</p>`).join('\n')}
      </div>

      <div class="space-y-4">
        <h3 class="text-[15px] font-semibold text-[var(--fg)]">Input &amp; Output Formats</h3>
        <dl class="divide-y divide-[var(--border)] border-y border-[var(--border)]">${formatItems}</dl>
      </div>

      <div class="space-y-4">
        <h3 class="text-[15px] font-semibold text-[var(--fg)]">${escapeHtml(docs.concreteExample.heading)}</h3>
        <p class="font-mono text-[12px] text-[var(--fg-faint)]">${escapeHtml(docs.concreteExample.inputLabel)}</p>
        <pre class="m-0 p-4 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] overflow-x-auto font-mono text-[13px] leading-[1.6]"><code>${escapeHtml(docs.concreteExample.input)}</code></pre>
        <p class="font-mono text-[12px] text-[var(--fg-faint)]">${escapeHtml(docs.concreteExample.outputLabel)}</p>
        <pre class="m-0 p-4 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] overflow-x-auto font-mono text-[13px] leading-[1.6]"><code>${escapeHtml(docs.concreteExample.output)}</code></pre>
      </div>

      <div class="space-y-3">
        <h3 class="text-[15px] font-semibold text-[var(--fg)]">How to Use</h3>
        <ol class="list-decimal pl-5 space-y-2 text-[14px] leading-[1.6] text-[var(--fg-muted)]">${stepsHtml}</ol>
      </div>

      <div class="space-y-3">
        <h3 class="text-[15px] font-semibold text-[var(--fg)]">Limits &amp; Constraints</h3>
        <ul class="list-disc pl-5 space-y-2 text-[14px] leading-[1.6] text-[var(--fg-muted)]">${limitsHtml}</ul>
      </div>
    </section>

    <section id="examples" class="space-y-5">
      <h2 class="text-[20px] font-semibold tracking-[-0.02em] text-[var(--fg)]">Worked Examples</h2>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">${exampleCards}</div>
    </section>

    <section id="faq" class="max-w-[680px] space-y-5">
      <h2 class="text-[20px] font-semibold tracking-[-0.02em] text-[var(--fg)]">FAQ</h2>
      <div class="divide-y divide-[var(--border)] border-y border-[var(--border)]">${faqHtml}</div>
    </section>
  </main>

  <footer class="max-w-[960px] w-full mx-auto px-6 pt-20 pb-12 text-[13px] text-[var(--fg-muted)]">
    <div class="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-6">
      <span>Built by <a href="https://dentry.rocks/" class="text-[var(--fg)]">dentry.rocks</a></span>
      <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
        <a href="https://github.com/002love/json-pulse">GitHub</a>
        <a href="https://www.npmjs.com/package/json-pulse">npm</a>
        <a href="/r/json-pulse.json">/r/json-pulse.json</a>
        <a href="/llms.txt">/llms.txt</a>
        <a href="/llms-full.txt">/llms-full.txt</a>
        <a href="/sitemap.xml">/sitemap.xml</a>
      </div>
    </div>
  </footer>
</div>`;
}

function renderExamplePageHtml(example, cssHref) {
  const canonicalUrl = `https://json.dentry.rocks/examples/${example.slug}/`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: 'json-pulse',
        description: example.description,
        url: canonicalUrl,
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Web',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'json-pulse', item: 'https://json.dentry.rocks/' },
          { '@type': 'ListItem', position: 2, name: example.heading, item: canonicalUrl },
        ],
      },
    ],
  };

  const otherExamples = docs.examples
    .filter((other) => other.slug !== example.slug)
    .map(
      (other) =>
        `<li><a href="/examples/${escapeHtml(other.slug)}/" class="text-[var(--fg)] hover:underline underline-offset-4">${escapeHtml(other.heading)}</a> — ${escapeHtml(other.summary)}</li>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="en" class="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(example.title)}</title>
    <meta name="description" content="${escapeHtml(example.description)}" />
    <link rel="canonical" href="${canonicalUrl}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="json-pulse" />
    <meta property="og:url" content="${canonicalUrl}" />
    <meta property="og:title" content="${escapeHtml(example.title)}" />
    <meta property="og:description" content="${escapeHtml(example.description)}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${escapeHtml(example.title)}" />
    <meta name="twitter:description" content="${escapeHtml(example.description)}" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500&family=Geist:wght@400;500;600&display=swap" rel="stylesheet" />
    ${cssHref ? `<link rel="stylesheet" crossorigin href="${cssHref}" />` : ''}
    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
    <script>
      (() => {
        try {
          const saved = localStorage.getItem('jp-demo-theme');
          const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
          document.documentElement.classList.toggle('dark', saved ? saved === 'dark' : prefersDark);
        } catch {}
      })();
    </script>
  </head>
  <body class="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
    <div class="min-h-screen flex flex-col">
      <header class="max-w-[960px] w-full mx-auto px-6 h-14 flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <a href="/" class="font-mono text-[15px] font-medium tracking-[-0.02em] text-[var(--fg)] no-underline">json-pulse</a>
          <span class="font-mono text-[12px] text-[var(--fg-faint)]">/ examples / ${escapeHtml(example.slug)}</span>
        </div>
        <nav class="flex items-center gap-3 text-[13px] text-[var(--fg-muted)]">
          <a href="/?tab=${escapeHtml(example.tab)}" class="inline-flex items-center h-8 px-3 rounded-[6px] border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--fg)] no-underline hover:border-[var(--border-strong)]">Open in playground →</a>
        </nav>
      </header>

      <main class="flex-1 max-w-[960px] w-full mx-auto px-6 py-12 space-y-10">
        <article class="max-w-[680px] space-y-8">
          <header class="space-y-3">
            <h1 class="text-[28px] sm:text-[34px] font-semibold tracking-[-0.025em] leading-[1.15] text-[var(--fg)]">${escapeHtml(example.heading)}</h1>
            <p class="text-[15px] leading-[1.6] text-[var(--fg-muted)]">${escapeHtml(example.summary)}</p>
          </header>

          <section class="space-y-2.5">
            <h2 class="text-[16px] font-semibold text-[var(--fg)]">Input</h2>
            <pre class="m-0 p-4 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] overflow-x-auto font-mono text-[13px] leading-[1.6]"><code>${escapeHtml(example.input)}</code></pre>
          </section>

          <section class="space-y-2.5">
            <h2 class="text-[16px] font-semibold text-[var(--fg)]">Output</h2>
            <pre class="m-0 p-4 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] overflow-x-auto font-mono text-[13px] leading-[1.6]"><code>${escapeHtml(example.output)}</code></pre>
          </section>

          <section class="space-y-2.5">
            <h2 class="text-[16px] font-semibold text-[var(--fg)]">React Code</h2>
            <pre class="m-0 p-4 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] overflow-x-auto font-mono text-[13px] leading-[1.6]"><code>${escapeHtml(example.code)}</code></pre>
          </section>

          <section class="space-y-2.5">
            <h2 class="text-[16px] font-semibold text-[var(--fg)]">Behavior Notes</h2>
            <ul class="list-disc pl-5 space-y-2 text-[14px] leading-[1.6] text-[var(--fg-muted)]">
              ${example.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('\n')}
            </ul>
          </section>

          <section class="space-y-2.5 pt-4 border-t border-[var(--border)]">
            <h2 class="text-[16px] font-semibold text-[var(--fg)]">More Examples</h2>
            <ul class="list-disc pl-5 space-y-2 text-[14px] leading-[1.6] text-[var(--fg-muted)]">
              ${otherExamples}
            </ul>
          </section>
        </article>
      </main>

      <footer class="max-w-[960px] w-full mx-auto px-6 py-10 text-[13px] text-[var(--fg-muted)]">
        <div class="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-6">
          <a href="/" class="text-[var(--fg)] hover:underline underline-offset-4">← Back to json-pulse</a>
          <div class="flex items-center gap-4 font-mono">
            <a href="/llms.txt">/llms.txt</a>
            <a href="/sitemap.xml">/sitemap.xml</a>
            <a href="https://dentry.rocks/">dentry.rocks</a>
          </div>
        </div>
      </footer>
    </div>
  </body>
</html>
`;
}

function renderExampleMarkdown(example) {
  const canonicalUrl = `https://json.dentry.rocks/examples/${example.slug}/`;
  return `# ${example.heading}

> ${example.summary}

- Canonical URL: ${canonicalUrl}
- Interactive Playground: https://json.dentry.rocks/?tab=${example.tab}
- Full Reference: https://json.dentry.rocks/llms-full.txt

## Input

\`\`\`json
${example.input}
\`\`\`

## Output

\`\`\`text
${example.output}
\`\`\`

## React Code

\`\`\`tsx
${example.code}
\`\`\`

## Behavior Notes

${example.notes.map((n) => `- ${n}`).join('\n')}
`;
}

// 1. Inject prerendered SSR HTML into dist/index.html
const indexPath = resolve(distDir, 'index.html');
const indexHtml = readFileSync(indexPath, 'utf8');
const cssMatch = indexHtml.match(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+\.css)"/);
const cssHref = cssMatch ? cssMatch[1] : '';

if (!indexHtml.includes('<div id="root"></div>')) {
  throw new Error('Expected <div id="root"></div> in dist/index.html');
}

const prerenderedIndex = indexHtml.replace(
  '<div id="root"></div>',
  `<div id="root">${renderRootHtml()}</div>`,
);
writeFileSync(indexPath, prerenderedIndex, 'utf8');

// 2. Generate deterministic example pages (HTML + Markdown)
for (const example of docs.examples) {
  const outDir = resolve(distDir, 'examples', example.slug);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(resolve(outDir, 'index.html'), renderExamplePageHtml(example, cssHref), 'utf8');
  writeFileSync(resolve(outDir, 'index.md'), renderExampleMarkdown(example), 'utf8');
}

console.log(`Prerendered dist/index.html and ${docs.examples.length} example pages.`);
