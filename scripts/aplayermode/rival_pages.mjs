// Renders the six comparison pages from rival_data.mjs.
//   node scripts/aplayermode/rival_pages.mjs           writes the pages
//   node scripts/aplayermode/rival_pages.mjs --check   fails when a page on disk differs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCES, pages } from './rival_data.mjs';
import { stampAsk, storeLinks } from './ask_block.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SITE = 'https://aplayermode.com';
const SPRY = 'https://billionairehighperformancecoach.com';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function ourPrices(root = ROOT) {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'config/aplayermode_plan_prices.json'), 'utf8'));
  const usd = (cents) => `$${(cents / 100).toFixed(2)}`;
  const { chief_of_staff: plan, life_os: suite, autopilot } = cfg.plan_prices;
  const intro = cfg.intro_offers.introductory;
  return {
    intro: usd(intro.monthlyUsdCents),
    std: usd(plan.monthlyUsdCents),
    year: usd(plan.annualUsdCents),
    quarter: usd(intro.monthlyUsdCents * intro.months),
    firstYearMonthly: usd(intro.monthlyUsdCents * intro.months + intro.thenMonthlyUsdCents * (12 - intro.months)),
    laterYearMonthly: usd(plan.monthlyUsdCents * 12),
    suite: usd(suite.monthlyUsdCents),
    auto: usd(autopilot.monthlyUsdCents),
  };
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const shortDate = (iso) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
const longDate = (iso) => `${shortDate(iso)} ${iso.slice(0, 4)}`;

export function source(key, sources = SOURCES) {
  const s = sources[key];
  if (!s?.url?.startsWith('https://') || !/^\d{4}-\d{2}-\d{2}$/.test(s?.readOn ?? '')) throw new Error(`RIVAL_SOURCE_MISSING: ${key} needs an https url and a readOn date`);
  return s;
}

const plain = (text) => text.replace(/\s*\{s:[a-z-]+\}/g, '').replace(/\{a:[^|}]+\|([^}]+)\}/g, '$1');

// A column after ours is a rival's: every cell in it names its source, or the build stops.
export function checkRows(page, table) {
  const rivalFrom = table.columns[1] === 'A Player Mode' ? 2 : 0;
  for (const row of table.rows) {
    if (rivalFrom && table.linkRows?.includes(row[0])) continue;
    const needs = rivalFrom ? row.slice(rivalFrom) : row.slice(-1);
    for (const cell of needs) if (!/\{s:[a-z-]+\}/.test(cell)) throw new Error(`RIVAL_CELL_UNSOURCED: ${page.route} row "${row[0]}": ${cell}`);
  }
}

export function render(page, root = ROOT, sources = SOURCES) {
  const used = new Map();
  const md = (text) => esc(text)
    .replace(/\{s:([a-z-]+)\}/g, (_, key) => {
      const s = source(key, sources);
      used.set(key, s);
      return `<a class="src" href="${esc(s.url)}" rel="nofollow noopener">source, ${shortDate(s.readOn)}</a>`;
    })
    .replace(/\{a:([^|}]+)\|([^}]+)\}/g, '<a href="$1">$2</a>');
  const links = storeLinks(root);
  const prices = ourPrices(root);
  const slug = page.route.replace(/^\/|\/$/g, '').replace(/\//g, '-');
  const url = `${SITE}${page.route}`;
  const modified = [...new Set(Object.values(sources).map((s) => s.readOn))].sort().at(-1);

  const storeRow = (campaign) => `<div class="btn-row" data-stores>
      <a class="store-btn" data-store="ios" href="${links.appStore}" rel="noopener"><span>App Store</span><span class="sub">Download on the App Store</span></a>
      <a class="store-btn" data-store="android" href="${links.googlePlay}&amp;referrer=utm_source%3Daplayermode%26utm_campaign%3D${campaign}" rel="noopener"><span>Google Play</span><span class="sub">Get it on Google Play</span></a>
    </div>`;
  const card = (campaign) => `<aside class="next-step" aria-label="Get A Player Mode">
    <p class="apm-ask-line">${prices.year} a year, or ${prices.intro} a month for 3 months, then ${prices.std} a month.</p>
    ${storeRow(campaign)}
    <p class="small">Renews until you cancel.</p>
  </aside>`;

  const table = (t) => {
    checkRows(page, t);
    return `<table class="phone-cards">
    <thead><tr>${t.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
    <tbody>
${t.rows.map((row) => `      <tr>${row.map((cell, i) => (i ? `<td data-label="${esc(t.columns[i])}">${md(cell)}</td>` : `<td class="row-name">${md(cell)}</td>`)).join('')}</tr>`).join('\n')}
    </tbody>
  </table>`;
  };

  const section = (s, i) => [
    `<section class="section-q" aria-labelledby="q${i}">`,
    `    <h2 id="q${i}">${md(s.h2)}</h2>`,
    s.answer && `    <p class="quick-answer">${md(s.answer)}</p>`,
    s.steps && `    <ol>${s.steps.map((x) => `<li>${md(x)}</li>`).join('')}</ol>`,
    s.bullets && `    <ul>${s.bullets.map((x) => `<li>${md(x)}</li>`).join('')}</ul>`,
    s.table && `    ${table(s.table)}`,
    ...(s.body ?? []).map((x) => `    <p>${md(x)}</p>`),
    s.card && `    ${card(`${slug}-plan`)}`,
    '  </section>',
  ].filter(Boolean).join('\n');

  const lead = [
    `<p class="crumbs"><a href="/">← A Player Mode</a> · ${esc(page.crumb)}</p>`,
    `<h1>${esc(page.h1)}</h1>`,
    `<p class="definition">${md(page.definition)}</p>`,
    page.notAffiliated && `<p class="small notaff">${esc(page.notAffiliated)}</p>`,
    '<!--apm-ask:top--><!--/apm-ask:top-->',
  ].filter(Boolean).join('\n  ');

  const main = [
    `<section class="section-q" aria-labelledby="compare">
    <h2 id="compare">${esc(page.table.h2)}</h2>
    ${page.table.priceLine ? `<p class="price-line">${esc(page.table.priceLine)}</p>\n    ` : ''}${table(page.table)}
    ${(page.table.after ?? []).map((x) => `<p class="small">${md(x)}</p>`).join('\n    ')}
  </section>`,
    card(`${slug}-table`),
    ...page.sections.map(section),
    `<section class="section-q" aria-labelledby="faq">
    <h2 id="faq">Questions</h2>
${page.faqs.map(([q, a]) => `    <details class="faq"><summary>${esc(q)}</summary><p class="faq-answer">${md(a)}</p></details>`).join('\n')}
  </section>`,
  ].join('\n\n  ');

  const sourceList = [...used.values()].map((s) => `    <li><a href="${esc(s.url)}" rel="nofollow noopener">${esc(s.url)}</a>, read ${longDate(s.readOn)}</li>`);
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${SPRY}/spry-labs#organization`, name: 'Spry Labs', url: `${SPRY}/spry-labs`, logo: { '@type': 'ImageObject', url: `${SPRY}/assets/spry-logo.png`, width: 420, height: 96 }, sameAs: ['https://sprylabs.gumroad.com/'] },
      { '@type': 'WebPage', '@id': `${url}#webpage`, url, name: page.title, description: page.description, inLanguage: 'en', isPartOf: { '@id': `${SITE}/#website` }, publisher: { '@id': `${SPRY}/spry-labs#organization` }, datePublished: page.published, dateModified: modified, breadcrumb: { '@id': `${url}#breadcrumb` }, speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.definition', '.quick-answer', '.faq-answer'] }, about: { '@id': `${SITE}/#app` } },
      { '@type': 'Article', '@id': `${url}#article`, headline: page.h1, mainEntityOfPage: { '@id': `${url}#webpage` }, author: { '@type': 'Person', name: 'S.L. Taylor', url: `${SITE}/about/` }, publisher: { '@id': `${SPRY}/spry-labs#organization` }, datePublished: page.published, dateModified: modified, image: `${SITE}/aplayermode/img/og.png` },
      { '@type': 'BreadcrumbList', '@id': `${url}#breadcrumb`, itemListElement: [{ '@type': 'ListItem', position: 1, name: 'A Player Mode', item: `${SITE}/` }, { '@type': 'ListItem', position: 2, name: page.crumb, item: url }] },
      { '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: page.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) },
    ],
  };
  const meta = (name, content, key = 'name') => `<meta ${key}="${name}" content="${esc(content)}">`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(page.title)}</title>
${meta('description', page.description)}
<!-- ${page.route} — written by scripts/aplayermode/rival_pages.mjs from rival_data.mjs: edit there. Rival pages read ${longDate(modified)}. -->
<meta name="robots" content="index,follow">
<link rel="canonical" href="${url}">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/aplayermode/img/favicon-32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/aplayermode/img/favicon-16.png">
<link rel="apple-touch-icon" href="/aplayermode/img/apple-touch-icon.png">
<link rel="manifest" href="/aplayermode/site.webmanifest">
${meta('og:type', 'article', 'property')}
${meta('og:site_name', 'A Player Mode', 'property')}
${meta('og:url', url, 'property')}
${meta('og:title', page.title, 'property')}
${meta('og:description', page.description, 'property')}
${meta('og:image', `${SITE}/aplayermode/img/og.png`, 'property')}
${meta('og:image:width', '1200', 'property')}
${meta('og:image:height', '630', 'property')}
${meta('twitter:card', 'summary_large_image')}
<script type="application/ld+json">${JSON.stringify(ld, null, 1).replace(/</g, '\\u003c')}</script>
<meta name="color-scheme" content="light dark">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#E9E5DE">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#1B1916">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito+Sans:wght@400;600;700&family=Outfit:wght@600;700&display=swap">
<link rel="stylesheet" href="/aplayermode/aplayermode.css">
<script defer src="/assets/domain-context.js"></script>
<script defer src="/aplayermode/config.js"></script>
<script defer src="/aplayermode/app.js"></script>
<script defer src="/aplayermode/preview-links.js"></script>
</head>
<body>
<header class="topbar">
  <div class="wrap">
    <a class="brand" href="/"><span class="apm-mark" aria-hidden="true"></span><span class="brand-word">A Player Mode</span></a>
    <a class="btn btn-ghost btn-join-top" href="${links.join}" rel="noopener">Join</a>
  </div>
</header>
<main id="top" class="section content-page rival-page">
<div class="wrap narrow">
  ${lead}

  ${main}

  <aside class="next-step" data-apm-ask="end" aria-label="Get A Player Mode">
    <h2>Get A Player Mode</h2>
  </aside>

  <section class="sources" aria-labelledby="sources">
    <h2 id="sources">Sources</h2>
    <ul>
${sourceList.join('\n')}
    </ul>
    <p class="small tm-note">Motion, Akiflow and Sunsama are names of their owners, used here to compare. We did not buy or test their codes. Check the price at their checkout before you pay.</p>
  </section>

  <nav class="related" aria-label="Related">
    <h2>Related</h2>
    <ul class="arrow-list">
${page.related.map(([href, label]) => `      <li><a href="${href}">${esc(label)} ›</a></li>`).join('\n')}
    </ul>
  </nav>
  <p class="byline">By S.L. Taylor · Published by Spry Labs · Published ${longDate(page.published)} · Updated ${longDate(modified)} · <a href="/about/">About</a></p>
</div>
</main>
<footer class="footer">
  <div class="wrap">
    <p><b>A Player Mode</b> and <b>Billionaire High Performance Coach</b> are products of Spry Labs. Developed by S.L. Taylor through Spry Labs. <a href="/about/">About Spry Labs and A Player Mode</a>.</p>
    <p>A Player Mode does not provide medical, psychological, legal, financial or therapeutic advice. Results are examples, not guarantees.</p>
    <nav aria-label="Legal" class="legal-links"><a href="https://app.aplayermode.com/terms">Terms of Service</a> <a href="https://app.aplayermode.com/privacy">Privacy Policy</a> <a href="/disclaimer/">Disclaimer</a></nav>
    <p class="small">&copy; 2026 Spry Labs. All rights reserved.</p>
  </div>
</footer>
</body>
</html>
`;
}

export function build(root = ROOT) {
  return pages(ourPrices(root)).map((page) => ({ page, html: stampAsk(render(page, root), page.route, root) }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const checking = process.argv.includes('--check');
  let stale = 0;
  const built = build();
  for (const { page, html } of built) {
    const file = path.join(ROOT, page.file);
    const had = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    if (had === html) continue;
    stale += 1;
    if (checking) console.error(`RIVAL_PAGE_STALE: ${page.file}`);
    else {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, html);
    }
  }
  console.log(`rival pages: ${built.length} rendered, ${stale} ${checking ? 'stale' : 'written'}`);
  process.exit(checking && stale ? 1 : 0);
}
