// Store links and store status on A Player Mode's public pages. Both apps are listed, so no page may
// say otherwise, the store buttons are real links in the HTML (they work with no JavaScript), and the
// Virtual AI Coach plans, sold only in the two store apps, never send a buyer to the web app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../../', import.meta.url);
const read = (rel) => fs.readFileSync(new URL(rel, root), 'utf8');
const ctx = { window: {} };
vm.runInNewContext(read('aplayermode/config.js'), ctx);
const { appStore, googlePlay } = ctx.window.APM_LINKS.stores;

const walk = (dir, ext) => fs.readdirSync(new URL(dir, root), { withFileTypes: true }).flatMap((d) =>
  d.isDirectory() ? walk(`${dir}${d.name}/`, ext) : d.name.endsWith(ext) ? [dir + d.name] : []);

const PUBLIC = [
  ...walk('aplayermode/', '.html'), ...walk('data/search-loop-aplayermode/drafts/', '.json'),
  'aplayermode/llms.txt', 'aplayermode/data/linkedin/launch-posts.json', 'index.html',
  'search-loop.config.json', 'search-loop.aplayermode.config.json', 'config/entity.json',
];
// Sentences that were live on 22 Dec 2026, after both listings were public.
const STALE = /coming soon|awaiting[^.<]{0,30}approval|store approvals?\b|while apple reviews|not (?:currently )?listed in the app store|not in the google play|listing is (?:coming|still in development)|preparing (?:the google play|to launch the android)|currently working on creating mobile apps|waiting for (?:official approval|the iphone)|check back later|wait(?:ing)? for (?:the )?(?:official )?(?:mobile|android|app releas)|while you wait for|apps? (?:are|is) (?:still )?in development|without waiting for a store download|without needing a native|do not need a native app|standalone web app/i;

const BUTTON_PAGES = ['aplayermode/index.html', 'aplayermode/pages/coaching.html', 'aplayermode/pages/ai-coach.html', 'aplayermode/pages/talk-to-an-ai-coach.html'];
const hrefs = (html) => [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map((m) => m[1]);

test('no public page, draft or content source says an app is missing from its store', () => {
  assert.ok(PUBLIC.length > 100, `only ${PUBLIC.length} files were read`);
  assert.deepEqual(PUBLIC.filter((f) => STALE.test(read(f))), []);
  assert.match('The Google Play listing is coming soon.', STALE, 'the check sees the old sentence');
});

test('both store links are real links in the HTML of the pages that sell', () => {
  for (const page of BUTTON_PAGES) {
    const html = read(page);
    for (const url of [appStore, googlePlay]) assert.ok(hrefs(html).includes(url), `${page} has no link to ${url}`);
    assert.doesNotMatch(html, /data-link="(?:stores\.|beta\.webApp)/, `${page} still has a placeholder button`);
    assert.doesNotMatch(html, /coach-switch|data-coach-soon|data-coach-live/, `${page} still has the retired coach switch`);
  }
});

test('the two Virtual AI Coach plans on the home page buy only in the store apps', () => {
  const home = read('aplayermode/index.html');
  for (const key of ['virtual_coach', 'autopilot_coach']) {
    const start = home.indexOf(`data-coach-plan="${key}"`);
    const card = home.slice(start, home.indexOf('\n      </div>\n', start));
    assert.ok(start > 0 && card.length > 100, `${key} card not found`);
    assert.deepEqual(hrefs(card).sort(), [appStore, googlePlay].sort(), `${key} card links`);
  }
  const offers = [...home.matchAll(/"name": "([^"]*Virtual AI Coach[^"]*)"[\s\S]*?"url": "([^"]+)"/g)];
  assert.equal(offers.length, 2);
  for (const [, name, url] of offers) assert.equal(url, googlePlay, name);
});

// The daily page writer repeats product.facts and product.lacks. Until 25 Dec 2026 one lacks line
// still said the app was in neither store, beside a fact saying it was in both.
test('the page writer is told the stores the way aplayermode/config.js has them', () => {
  const { facts, lacks } = JSON.parse(read('search-loop.aplayermode.config.json')).product;
  const HOW = 'change product.facts and product.lacks in search-loop.aplayermode.config.json to match APM_LINKS.stores in aplayermode/config.js, then correct any page or draft that says otherwise';
  for (const [app, store, url] of [['iPhone app', 'App Store', appStore], ['Android app', 'Google Play', googlePlay]]) {
    const said = facts.some((line) => new RegExp(`the ${app} is on (the )?${store}`, 'i').test(line));
    assert.equal(said, Boolean(url), `${store} is ${url ? 'live' : 'not live'} but product.facts ${said ? 'says' : 'does not say'} "the ${app} is on ${store}": ${HOW}`);
    if (url) assert.deepEqual(lacks.filter((line) => line.includes(store)), [], `${store} is live, yet a lacks line names it: ${HOW}`);
  }
});
