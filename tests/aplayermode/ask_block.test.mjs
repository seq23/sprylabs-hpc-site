// The app ask on aplayermode.com (scripts/aplayermode/ask_block.mjs): every page wanted in search,
// read from the sitemap as committed, asks right after the answer and again at the end.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { askConfig, askRoutes, storeLinks, stampAsk } from '../../scripts/aplayermode/ask_block.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const sitemap = [...read('aplayermode/sitemap.xml').matchAll(/<loc>https:\/\/aplayermode\.com(\/[^<]*)<\/loc>/g)].map((m) => m[1]);
const routes = askRoutes(ROOT);
const cfg = askConfig(ROOT);
const links = storeLinks(ROOT);

// No ask is required here. Everything else in the sitemap must ask early.
const NO_ASK = {
  '/disclaimer/': 'legal page: no sales ask',
  '/crisis/': 'safety page: a person in trouble reads it, so no sales ask',
  '/digital-product/': 'sells a different product (BHPC): its own buy button is the ask',
};
const OURS = /href="(https:\/\/apps\.apple\.com\/[^"]*a-player-mode[^"]*|https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.aplayermode\.app[^"]*|https:\/\/app\.aplayermode\.com\/join[^"]*)"/;
const ANY_STORE = /href="https:\/\/(apps\.apple\.com|play\.google\.com\/store)\/[^"]*"/g;

const mainOf = (html) => {
  let main = /<main[\s\S]*<\/main>/.exec(html)?.[0] ?? '';
  // Until nothing changes, so a removal can never leave a new script or comment behind.
  for (let before = ''; before !== main;) {
    before = main;
    main = main.replace(/<(script|style)[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g, '');
  }
  return main;
};
const words = (s) => (s.replace(/<[^>]+>/g, ' ').match(/\S+/g) ?? []).length;
const fileOf = (route) => {
  assert.ok(routes[route], `${route} is in the sitemap but askRoutes() does not know its file`);
  return routes[route];
};
const stamped = sitemap.filter((r) => !cfg.skip[r]);
const TOP = /<!--apm-ask:top-->[\s\S]*?<!--\/apm-ask:top-->/;

test('the sitemap pages are really read', () => {
  assert.ok(sitemap.length >= 60, `only ${sitemap.length} pages in the sitemap`);
  assert.ok(stamped.length >= 55, `only ${stamped.length} pages carry the block`);
});

test('every page wanted in search offers the app in the first 30% of its words, before any rival store link', () => {
  const late = [];
  for (const route of sitemap) {
    if (NO_ASK[route]) continue;
    const main = mainOf(read(fileOf(route)));
    const ours = OURS.exec(main);
    if (!ours) { late.push(`${route}: no app link`); continue; }
    const at = words(main.slice(0, main.lastIndexOf('<', ours.index))) / words(main);
    if (at > 0.3) late.push(`${route}: first app link at ${Math.round(at * 100)}%`);
    const rival = [...main.matchAll(ANY_STORE)].find((m) => !OURS.test(m[0]));
    if (rival && rival.index < ours.index) late.push(`${route}: a rival's store link comes before ours`);
  }
  assert.deepEqual(late, []);
});

test('each stamped page asks after the answer and at the end, with both stores, a price and its own line', () => {
  const seen = new Map();
  for (const route of stamped) {
    const html = read(fileOf(route));
    const top = TOP.exec(html)?.[0];
    assert.ok(top, `${route}: no ask after the answer`);
    const end = /<aside[^>]*data-apm-ask="end"[\s\S]*?<\/aside>/.exec(html)?.[0];
    assert.ok(end, `${route}: no ask at the end`);
    assert.ok(html.indexOf(top) < html.indexOf(end), `${route}: the end ask is above the first`);
    for (const [name, block] of [['top', top], ['end', end]]) {
      assert.ok(block.includes(links.appStore), `${route}: ${name} ask has no App Store link`);
      assert.ok(block.includes(links.googlePlay), `${route}: ${name} ask has no Google Play link`);
      // Two coach pages quote no price of their own (safety check: coach offer); they link to the plans.
      if (cfg.pages[route]?.price === 'linked') assert.ok(block.includes('#pricing'), `${route}: ${name} ask links to no price`);
      else assert.match(block, /\$\d/, `${route}: ${name} ask shows no price`);
      assert.match(block, /[Cc]ancel|Renews/, `${route}: ${name} ask says nothing about cancelling`);
    }
    assert.match(top, /utm_campaign%3D[a-z0-9-]+/, `${route}: the Play link lost its campaign tag`);
    const campaigns = (block) => [...block.matchAll(/utm_campaign%3D([a-z0-9-]+)/g)].map((m) => m[1]);
    assert.ok(!campaigns(top).some((c) => campaigns(end).includes(c)), `${route}: top and end share a campaign tag`);
    const line = /<p class="apm-ask-line">([^<]+)<\/p>/.exec(top)?.[1];
    assert.ok(line, `${route}: no line for this reader`);
    assert.ok(!seen.has(line), `${route} says the same line as ${seen.get(line)}`);
    seen.set(line, route);
  }
});

test('a coaching page says it is AI before the store buttons, and a coach page offers no web join', () => {
  const ai = stamped.filter((r) => cfg.pages[r]?.ai);
  assert.ok(ai.length >= 10, `only ${ai.length} coaching pages read`);
  for (const route of ai) {
    const top = TOP.exec(read(fileOf(route)))[0];
    const said = top.indexOf('not a human coach, therapist or licensed advisor');
    assert.ok(said >= 0 && said < top.indexOf('data-store='), `${route}: AI disclosure missing or below the buttons`);
    if (cfg.pages[route].price) assert.ok(!top.includes(links.join), `${route}: offers the web for a voice sold only in the apps`);
  }
});

test('a legal page and the excluded product page carry no ask block', () => {
  for (const route of Object.keys(NO_ASK)) assert.ok(!read(fileOf(route)).includes('data-apm-ask'), route);
});

test('the committed pages are exactly what the stamper writes', () => {
  const r = spawnSync(process.execPath, ['scripts/aplayermode/ask_block.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /OK: \d{2,} pages read, 0 written/);
});

test('a new search question page gets the ask with a line from its question, once', () => {
  const page = '<html><body><main><h1>How do I plan a week?</h1><p class="direct-answer">Start with one thing.</p><p class="page-dates">Updated today</p><section><p>More.</p></section><p class="site-action"><a class="button" href="https://aplayermode.com/#plans">See the plans</a></p></main></body></html>';
  const once = stampAsk(page, '/questions/not-in-the-config/', ROOT);
  assert.match(once, /apm-ask-line">For “How do I plan a week\?”/);
  assert.ok(once.indexOf('data-apm-ask="top"') > once.indexOf('class="page-dates"'));
  assert.ok(once.indexOf('data-apm-ask="top"') < once.indexOf('<section>'));
  assert.ok(once.includes('href="https://aplayermode.com/#plans"'), 'the plans link stays');
  assert.equal(stampAsk(once, '/questions/not-in-the-config/', ROOT), once);
});

test('a page that cannot be given its own ask is refused, not skipped', () => {
  assert.throws(() => stampAsk('<main><p class="definition">x</p></main>', '/a-new-page/', ROOT), /ASK_NO_LINE/);
  assert.throws(() => stampAsk('<main><h1>Q</h1></main>', '/questions/no-answer/', ROOT), /ASK_NO_PLACE/);
});
