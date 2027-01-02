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

const between = (from, to) => {
  const a = home.indexOf(from);
  const b = home.indexOf(to, a + from.length);
  assert.ok(a > 0 && b > a, `${from} is on the page`);
  return home.slice(a, b);
};
const AUTOPILOT = /Autopilot[\s\S]{0,60}data-price="autopilot\.monthly">\$79\.99</;
const ROUNDTABLE = /Executive Roundtable, <span data-price="founding100\.monthly">\$9\.99<\/span>\/month[\s\S]*Executive Roundtable, <span data-price="introductory\.monthly">\$9\.99<\/span>\/month for 3 months, then \$24\.99/;

test('under the hero buttons the page says which plan has live voice and which plan Join buys', () => {
  const hero = home.match(/<div class="btn-row hero-ctas">[\s\S]*?<\/div>\s*<p class="coach-status[^>]*>([\s\S]*?)<\/p>/);
  assert.ok(hero, 'the status line sits directly under the Join button');
  assert.match(hero[1], AUTOPILOT);
  assert.match(hero[1], /The Join button buys/);
  assert.match(hero[1], ROUNDTABLE);
  assert.match(hero[1], /no live voice/i);
});

// The first phone screen had no button: it started at 859 px under two long paragraphs (walk, 23 Dec 2026).
test('the main button comes straight after the headline, before the long paragraphs', () => {
  assert.match(home, /<\/h1>\s*<div class="btn-row hero-ctas">\s*<a class="btn btn-primary" href="https:\/\/app\.aplayermode\.com\/join"/);
});

test('every button that goes to the Join page names the plan it buys', () => {
  const buttons = [...home.matchAll(/<a class="btn[^"]*" href="https:\/\/app\.aplayermode\.com\/join"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => m[1]);
  assert.equal(buttons.length, 3, 'top bar, hero and Roundtable card');
  for (const label of buttons) assert.match(label, /Roundtable/, label);
  for (const span of buttons[1].match(/<span data-join-\w+[^>]*>(?:[^<]|<span data-price[^>]*>[^<]*<\/span>)*<\/span>/g)) {
    assert.match(span, /Executive Roundtable/, span);
  }
});

test('each feature the page sells names its plan and that plan\'s price beside it', () => {
  assert.match(between('<div class="call-top">', '</div>'), AUTOPILOT, 'example call');
  assert.match(between('<p class="small muted hero-roles-note">', '</p>'), AUTOPILOT, 'Cindy under the hero');
  assert.match(between('id="five-roles"', '</section>'), ROUNDTABLE, 'five roles');
  assert.match(between('id="coach-modes"', '</section>'), ROUNDTABLE, 'the modes');
  assert.match(between('id="your-game"', '</section>'), ROUNDTABLE, 'your game');
  assert.match(between('id="why-not-chatgpt"', '</section>'), ROUNDTABLE, 'the chatbot comparison');
});

test('the web app line names every plan that is sold only in the phone apps', () => {
  assert.match(between('On a computer?', '</p>'), /Executive Suite, Autopilot and the Virtual AI Coach plans are sold only in the iPhone and Android apps\./);
});

test('narrow phones have their own top-bar rule, so no top link is cut off at 320 px', () => {
  const css = fs.readFileSync(new URL('../../aplayermode/aplayermode.css', import.meta.url), 'utf8');
  const narrow = css.match(/@media \(max-width: 374px\) \{([\s\S]*?)\n\}/);
  assert.ok(narrow, 'a rule for phones narrower than 375 px');
  assert.match(narrow[1], /\.topbar \.toc \{ font-size: 12px;/);
  assert.match(narrow[1], /\.topbar \.toc a\.nav-digital-product \{ margin-left: 0;/);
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

// The web app does not sell these two plans: its plan links open "Not sold from this link yet" (walk, 23 Dec 2026).
test('nothing on the Executive Suite and Autopilot cards or offers leads to the web app, which does not sell them', () => {
  const graph = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const offers = graph.flatMap((n) => [n.offers ?? []].flat());
  for (const [plan, offered] of [['Executive Suite', /^Executive Suite$/], ['Autopilot &middot;', /^Autopilot \(/]]) {
    const links = [...card(plan).matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
    assert.deepEqual(links, STORES, `${plan} card links the two stores and nothing else`);
    const offer = offers.find((o) => offered.test(o.name));
    assert.ok(offer, `${plan} is in the structured data`);
    assert.ok(STORES.includes(offer.url), `${plan} structured data points at a store: ${offer.url}`);
  }
});

// The team is five AI roles, and a line that counts them as persons says AI, so nobody
// reads it as five hired humans. Both places an AI or a search engine takes the definition from.
test('both home definitions call it a five-person AI executive team', () => {
  const structured = [...home.matchAll(/"description": "([^"]*)"/g)].map((m) => m[1]).filter((d) => /executive team/.test(d));
  const visible = home.match(/data-definition>([\s\S]*?)<\/p>/)[1];
  assert.ok(structured.length >= 1, 'the structured data describes the team');
  for (const text of [...structured, visible]) assert.match(text, /five-person AI executive team/);
});

// A mindset role that sounds clinical: the card itself says it is not therapy (her ruling, 23 Dec 2026).
test('the Cognitive Mindset Coach card says it is not therapy', () => {
  assert.match(home, /<b>Cognitive Mindset Coach<\/b><span>[^<]*Not therapy\.<\/span>/);
});

// The headline and kicker sit above the $9.99 Join button, and $9.99 has no talking coach
// (customer walk, 1 Jan 2027). They lead with her settled line and say the team is AI.
test('the headline above the $9.99 button promises the executive team, says it is AI, and no coach you talk to', () => {
  const h1 = home.match(/<h1>([\s\S]*?)<\/h1>/)[1];
  const kicker = home.match(/<p class="kicker">([\s\S]*?)<\/p>\s*<h1>/)[1];
  assert.equal(h1, 'Billionaires have an executive team. Now you do too.');
  assert.match(kicker, /\bAI\b/);
  assert.match(kicker, /five-person/i);
  assert.doesNotMatch(`${kicker} ${h1}`, /\btalk|\bvoice|\bcall|Cindy/i);
});
