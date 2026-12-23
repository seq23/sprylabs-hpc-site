// The home page sells live voice coach Cindy above a $9.99 button, and $9.99 has no live voice
// (app walk, 23 Dec 2026). Wherever the page makes the claim, it says which plan has it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const home = fs.readFileSync(new URL('../../aplayermode/index.html', import.meta.url), 'utf8');
const STORES = [
  'https://apps.apple.com/us/app/a-player-mode/id6834891654',
  'https://play.google.com/store/apps/details?id=com.aplayermode.app',
];

const card = (plan) => {
  const from = home.indexOf(`<h3>${plan}`);
  assert.ok(from > 0, `${plan} card is on the page`);
  return home.slice(from, home.indexOf('<h3>', from + 4));
};

test('beside the hero button the page says which plan has live voice and that the Join plan has none', () => {
  const hero = home.match(/<p class="coach-status[^>]*>([\s\S]*?)<\/p>\s*<div class="btn-row hero-ctas">/);
  assert.ok(hero, 'the status line sits directly above the Join button');
  assert.match(hero[1], /Autopilot/);
  assert.match(hero[1], /data-price="autopilot\.monthly">\$79\.99</);
  assert.match(hero[1], /no live voice/i);
});

test('every search and share description says live voice is not in the $9.99 plan', () => {
  const metas = [...home.matchAll(/<meta (?:name="description"|property="og:description"|name="twitter:description") content="([^"]*)"/g)].map((m) => m[1]);
  const graph = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const all = [...metas, ...graph.filter((n) => n['@type'] === 'WebPage').map((n) => n.description)];
  assert.equal(all.length, 4, 'meta, og, twitter and WebPage descriptions');
  for (const text of all) {
    assert.match(text, /\$79\.99/, text);
    assert.match(text, /\$9\.99\/mo, without live voice/, text);
  }
});

test('the Executive Suite and Autopilot cards say where the plan is sold and link both stores', () => {
  for (const plan of ['Executive Suite', 'Autopilot &middot;']) {
    const html = card(plan);
    assert.match(html, /Sold in the iPhone and Android apps\./, plan);
    for (const url of STORES) assert.ok(html.includes(`href="${url}"`), `${plan} links ${url}`);
  }
});

// A bare app.aplayermode.com link opened the front page with no plan, and join sold $9.99 (walk, 23 Dec 2026).
test('the Executive Suite and Autopilot web links, button and structured data, name their own plan', () => {
  const graph = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const offers = graph.flatMap((n) => [n.offers ?? []].flat());
  for (const [name, id] of [['Executive Suite', 'suite'], ['Autopilot (', 'autopilot']]) {
    const link = `https://app.aplayermode.com/join?plan=${id}`;
    const html = card(name === 'Autopilot (' ? 'Autopilot &middot;' : name);
    assert.deepEqual([...html.matchAll(/href="(https:\/\/app\.aplayermode\.com[^"]*)"/g)].map((m) => m[1]), [link], name);
    const offer = offers.find((o) => o.name === name || (name === 'Autopilot (' && o.name?.startsWith(name)));
    assert.equal(offer?.url, link, `${name} structured data`);
  }
});
