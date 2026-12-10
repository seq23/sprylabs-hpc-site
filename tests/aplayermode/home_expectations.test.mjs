// The committed aplayermode.com home page meets every expectation the post-deploy live check
// holds it to (one list: scripts/lib/aplayermode_home_expectations.mjs). Before this test the
// only check was the live one, so the 7 Dec redesign (#296) dropped the Product JSON-LD, the
// og.png share card and the "A Player Mode is ..." definition and main went red after deploy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { homePageFailures, HOME_JSONLD_TYPES, HOME_META_TAGS } from '../../scripts/lib/aplayermode_home_expectations.mjs';

const home = fs.readFileSync(new URL('../../aplayermode/index.html', import.meta.url), 'utf8');

test('the committed home page meets every live-check expectation', () => {
  assert.deepEqual(homePageFailures(home), []);
});

test('the Product node is the $49 digital product, priced as the Gumroad listing and /digital-product/', () => {
  const graph = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const product = graph.find((n) => n['@type'] === 'Product');
  assert.equal(product.offers.price, '49.00');
  assert.equal(product.offers.priceCurrency, 'USD');
  assert.match(product.offers.url, /^https:\/\/sprylabs\.gumroad\.com\/l\/billionaire-high-performance-coach/);
});

test('each expectation fails when the page drops it', () => {
  const ldBlock = home.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/)[0];
  const graph = JSON.parse(ldBlock.replace(/^<script[^>]*>|<\/script>$/g, ''));
  for (const t of HOME_JSONLD_TYPES) {
    const g = { ...graph, '@graph': graph['@graph'].filter((n) => n['@type'] !== t) };
    const page = home.replace(ldBlock, `<script type="application/ld+json">${JSON.stringify(g)}</script>`);
    assert.ok(homePageFailures(page).includes(`/ JSON-LD lacks ${t}`), t);
  }
  for (const tag of HOME_META_TAGS) {
    assert.ok(homePageFailures(home.split(tag).join('property="x"')).includes(`/ lacks <meta ${tag}>`), tag);
  }
  assert.ok(homePageFailures(home.replace('data-definition>', '>')).includes('/ lacks the "A Player Mode is ..." definition'));
  assert.ok(homePageFailures(home.replace('<meta name="robots" content="index, follow">', '<meta name="robots" content="noindex">')).includes('/ is not index, follow'));
  assert.ok(homePageFailures(home.replace(ldBlock, '<script type="application/ld+json">{not json</script>')).includes('/ has no parseable JSON-LD @graph'));
});

test('an empty or missing page is refused, never passed', () => {
  assert.ok(homePageFailures('').length > 0);
  assert.ok(homePageFailures(undefined).length > 0);
});

test('no expectation the live check held on 8 Dec 2026 has been dropped from the list', () => {
  for (const t of ['Organization', 'WebSite', 'WebPage', 'SoftwareApplication', 'Product', 'FAQPage']) assert.ok(HOME_JSONLD_TYPES.includes(t), t);
  for (const tag of ['property="og:image" content="https://aplayermode.com/aplayermode/img/og.png"', 'property="og:image:width" content="1200"', 'property="og:description"', 'name="twitter:title"']) assert.ok(HOME_META_TAGS.includes(tag), tag);
});
