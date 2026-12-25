// Search pages answer the person who searched and send them to both stores (ranking pass, 23 Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { questionRedirectTarget } from '../../workers/aplayermode-com/src/index.js';

const read = (rel) => fs.readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
const FRIENDS = 'aplayermode/questions/accountability-app-with-friends-free/index.html';
const PAGES = {
  'accountability-app': 'aplayermode/pages/accountability-app.html',
  'founder-daily-routine': 'aplayermode/pages/routines-founder-daily-routine.html',
  'life-os': 'aplayermode/pages/life-os.html',
  'alternatives-motion': 'aplayermode/pages/alternatives-motion.html',
  'alternatives-betterup': 'aplayermode/pages/alternatives-betterup.html',
  'alternatives-daily-planners': 'aplayermode/pages/alternatives-daily-planners.html',
  'akiflow-promo-code': 'aplayermode/pages/akiflow-promo-code.html',
  'accountability-app-with-friends-free': FRIENDS,
};
const OLD = '/questions/accountability-partner-app/';

test('each search page links both stores, under its own Google Play campaign name', () => {
  for (const [campaign, file] of Object.entries(PAGES)) {
    const block = read(file).match(/<div class="btn-row" data-stores>([\s\S]*?)<\/div>/);
    assert.ok(block, `${file} has a store block`);
    assert.match(block[1], /data-store="ios" href="https:\/\/apps\.apple\.com\/us\/app\/a-player-mode\/id6834891654"/, file);
    assert.match(block[1], new RegExp(`data-store="android" href="https://play\\.google\\.com/store/apps/details\\?id=com\\.aplayermode\\.app&amp;referrer=utm_source%3Daplayermode%26utm_campaign%3D${campaign}"`), file);
  }
});

test('the accountability app page answers the partner search, without a free plan or a friends feature', () => {
  const page = read(PAGES['accountability-app']);
  assert.equal(page.match(/<h2[^>]*>([^<]*)<\/h2>/)[1], 'An accountability partner app for one person');
  assert.match(page, /Executive Suite, Autopilot and the Virtual AI Coach plans are sold only in the iPhone and Android apps\./);
  assert.match(page, /Five coaching modes, one tap each\./);
});

test('the friends page says there is no free plan or friends feature and points at the partner page', () => {
  const page = read(FRIENDS);
  const title = 'Free accountability app with friends? Read this first | A Player Mode';
  assert.ok(page.includes(`<title>${title}</title>`));
  for (const meta of ['property="og:title"', 'name="twitter:title"']) assert.ok(page.includes(`content="${title}" ${meta}`), meta);
  assert.match(page, /does not offer a free plan or social accountability with friends/);
  assert.match(page, /Looking for an accountability partner app for one person\? <a href="\/accountability-app\/">Start here<\/a>\./);
});

test('the old partner-app question page is gone: one hop to a real page, and nothing links to it', () => {
  const list = JSON.parse(read('aplayermode/questions/redirects.json'));
  const target = questionRedirectTarget(list, OLD);
  assert.equal(target, '/accountability-app/');
  assert.equal(questionRedirectTarget(list, target), null, 'no second hop');
  assert.ok(!fs.existsSync(new URL(`../../aplayermode${OLD}index.html`, import.meta.url)), 'the old file would be served instead of the redirect');
  for (const file of ['aplayermode/sitemap.xml', 'aplayermode/questions/index.html', ...Object.values(PAGES), 'aplayermode/questions/what-is-the-best-accountability-app-for-android/index.html']) {
    assert.ok(!read(file).includes(OLD), `${file} still links the old address`);
  }
});

test('the founder routine page has the title and a time table built from its six steps', () => {
  const page = read(PAGES['founder-daily-routine']);
  assert.ok(page.includes('<title>Founder daily routine to copy, hour by hour | A Player Mode</title>'));
  const table = page.match(/<table[^>]*>([\s\S]*?)<\/table>/);
  assert.ok(table, 'a table is on the page');
  for (const head of ['Time', 'What to do', 'Why']) assert.match(table[1], new RegExp(`<th[^>]*>${head}</th>`), head);
  assert.equal(table[1].match(/<tbody>([\s\S]*?)<\/tbody>/)[1].match(/<tr>/g).length, 6, 'six steps');
});

test('the chief of staff page states our price and dates every rival price with a nofollow link', () => {
  const page = read('aplayermode/pages/ai-chief-of-staff.html');
  assert.match(page, /<title>AI chief of staff for founders: \$24\.99 a month \| A Player Mode<\/title>/);
  const rivals = page.match(/<section class="section-q" data-rivals>([\s\S]*?)<\/section>/);
  assert.ok(rivals, 'the rival table is on the page');
  assert.match(rivals[1], /23 (Dec|December) 2026/);
  const links = [...rivals[1].matchAll(/<a href="(https:\/\/(?!(?:app\.)?aplayermode\.com)[^"]*)" rel="([^"]*)"/g)];
  assert.deepEqual(links.map((m) => m[1]), ['https://chiefof.life/', 'https://www.lindy.ai/pricing']);
  for (const [, url, rel] of links) assert.match(rel, /\bnofollow\b/, url);
  for (const price of ['$24.99', '$2,500', '$49.99']) assert.ok(rivals[1].includes(price), price);
});
