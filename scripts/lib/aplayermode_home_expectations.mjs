/**
 * What the aplayermode.com home page must declare, in ONE place.
 *
 * Read by the post-deploy live check (scripts/diagnostics/check_aplayermode_live.mjs) on the
 * served page, and by tests/aplayermode/home_expectations.test.mjs on the committed
 * aplayermode/index.html, so a page edit that drops one of these fails the PR, not the deploy
 * (8 Dec 2026: the redesign in #296 dropped three and only the live check saw it).
 *
 * Returns a list of failure messages; an empty list means every expectation holds.
 */
export const HOME_JSONLD_TYPES = ['Organization', 'WebSite', 'WebPage', 'SoftwareApplication', 'Product', 'FAQPage'];
export const HOME_META_TAGS = [
  'property="og:description"',
  'property="og:type" content="website"',
  'property="og:site_name" content="A Player Mode"',
  'name="twitter:title"',
  'name="twitter:description"',
  'property="og:image" content="https://aplayermode.com/aplayermode/img/og.png"',
  'property="og:image:width" content="1200"',
];

export function homePageFailures(html) {
  const failures = [];
  const text = typeof html === 'string' ? html : '';
  if (!/<meta name="robots" content="index, follow">/.test(text) || /<meta[^>]*noindex/i.test(text)) failures.push('/ is not index, follow');
  const ld = text.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  let types = null;
  try { types = JSON.parse(ld[1])['@graph'].map((n) => n['@type']); } catch { failures.push('/ has no parseable JSON-LD @graph'); }
  if (types) for (const t of HOME_JSONLD_TYPES) if (!types.includes(t)) failures.push(`/ JSON-LD lacks ${t}`);
  for (const tag of HOME_META_TAGS) if (!text.includes(tag)) failures.push(`/ lacks <meta ${tag}>`);
  if (!text.includes('"aplayermode.com":"yvtytxiv27"')) failures.push('/ Clarity loader does not resolve on aplayermode.com (yvtytxiv27)');
  if (!/data-definition>A Player Mode is /.test(text)) failures.push('/ lacks the "A Player Mode is ..." definition');
  if (!/href="\/about\/"/.test(text)) failures.push('/ does not link the About page');
  return failures;
}
