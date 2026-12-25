// The pages meant to be quoted (25 Dec 2026): the BetterUp alternative, the missed-day section and the
// coach comparison. Rival facts carry a link and a read date, our prices come from the price config,
// what is visible matches the schema, and a link to a section lands on a section that exists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ROOT = new URL('../../', import.meta.url);
const read = (rel) => readFileSync(new URL(rel.replace(/^\//, ''), ROOT), 'utf8');
const plain = (html) => html.replace(/<[^>]+>/g, ' ')
  .replace(/&rsquo;|’/g, "'").replace(/&ldquo;|&rdquo;|“|”/g, '"').replace(/&mdash;/g, '—').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();
const { pages } = JSON.parse(read('config/aplayermode_content_pages.json'));
const { coaching } = JSON.parse(read('config/aplayermode_plan_prices.json'));
const coachMonthly = `$${(coaching.plans.virtual_coach.monthlyUsdCents / 100).toFixed(2)}`;
const BETTERUP = '/alternatives/betterup/';
const PAGES = [BETTERUP, '/accountability-app/', '/coaching/'];

const JSONLD = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
const questions = (html) => [...html.matchAll(JSONLD)]
  .flatMap((m) => [JSON.parse(m[1])].flat())
  .flatMap((node) => node['@graph'] ?? [node])
  .filter((node) => node['@type'] === 'FAQPage')
  .flatMap((node) => node.mainEntity);

test('the BetterUp page is served, listed in the sitemap and llms.txt, and linked from the home page', () => {
  assert.ok(pages[BETTERUP], 'no route');
  read(pages[BETTERUP]);
  assert.ok(read('aplayermode/sitemap.xml').includes(`<loc>https://aplayermode.com${BETTERUP}</loc>`), 'sitemap');
  assert.ok(read('aplayermode/llms.txt').includes(`https://aplayermode.com${BETTERUP}`), 'llms.txt');
  assert.ok(read('aplayermode/index.html').includes(`href="${BETTERUP}"`), 'home link');
});

test('the BetterUp page answers in its first 60 words, with their own FAQ linked beside the end date', () => {
  const html = read(pages[BETTERUP]);
  const first = plain(html.match(/<\/h1>\s*<p class="definition">([\s\S]*?)<\/p>/)?.[1] ?? '');
  const opening = first.split(' ').slice(0, 60).join(' ');
  for (const part of ['A Player Mode', '$9.99', 'human coach']) assert.ok(opening.includes(part), `the opening does not say ${part}`);
  assert.match(opening, /not a human coach/);
  // The end date is BetterUp's to state: it stands beside the link to their own FAQ, and no other 2027 date appears.
  // Read on their FAQ 5 Dec 2026; the page asked for a sign-in on 25 Dec, when a search copy of it said the same.
  const lead = html.match(/<p class="definition">([\s\S]*?)<\/p>/)[1];
  assert.match(lead, /31 January 2027, says <a href="https:\/\/support\.betterup\.com\//);
  assert.doesNotMatch(plain(html).replaceAll('31 January 2027', ''), /2027|31 Jan|January 31/);
});

test('every rival price row links where it was read, and the page says when', () => {
  const rows = (route, names) => {
    const html = read(pages[route]);
    assert.ok(plain(html).includes('read 25 December 2026') || plain(html).includes('Read 25 December 2026'), `${route} has no read date`);
    for (const name of names) {
      const row = [...html.matchAll(/<tr><td>(?:<b>)?([\s\S]*?)<\/tr>/g)].map((m) => m[1]).find((r) => plain(r).startsWith(name));
      assert.ok(row, `${route}: no row for ${name}`);
      // The link has to sit in the cell that states the price, not somewhere else on the row.
      const priced = row.split(/<td[^>]*>/).filter((cell) => /\$\d/.test(cell));
      assert.ok(priced.length > 0, `${route}: ${name} has no price`);
      assert.match(priced[0], /href="https:\/\/(?!aplayermode|app\.aplayermode)[^"]+"/, `${route}: ${name} price has no source link`);
    }
  };
  rows(BETTERUP, ['A human coach on a marketplace', 'One hour with a coach', 'ChatGPT']);
  rows('/accountability-app/', ['Finch', 'Habitify', 'HabitKit']);
  rows('/coaching/', ['Price']);
});

test('the live voice coach is priced as its own plan wherever BetterUp or a human coach is compared', () => {
  const home = read('aplayermode/index.html');
  const visible = plain(home.match(/<details class="faq"><summary>[^<]*BetterUp[^<]*<\/summary>([\s\S]*?)<\/details>/)?.[1] ?? '');
  const schema = questions(home).find((q) => q.name.includes('BetterUp'))?.acceptedAnswer.text ?? '';
  for (const answer of [visible, schema]) {
    assert.ok(answer.includes(coachMonthly), `the BetterUp answer does not price the voice coach: ${answer}`);
    assert.match(answer, /is extra/);
  }
  for (const route of [BETTERUP, '/coaching/']) assert.ok(plain(read(pages[route])).includes(coachMonthly), `${route} lacks ${coachMonthly}`);
});

test('every question in the schema is on the page with the same answer (BetterUp page and the missed day)', () => {
  const check = (route, wanted) => {
    const html = read(pages[route]);
    // split on the captured schema blocks: the odd pieces are the schema itself, never "visible"
    const shown = plain(html.split(JSONLD).filter((_, i) => i % 2 === 0).join(' '));
    const asked = questions(html).filter(wanted);
    assert.ok(asked.length > 0, `${route}: no question to check`);
    for (const q of asked) {
      assert.ok(shown.includes(plain(q.name)), `${route}: ${q.name} is not visible`);
      assert.ok(shown.includes(plain(q.acceptedAnswer.text)), `${route}: the answer to ${q.name} differs from the page`);
    }
  };
  check(BETTERUP, () => true);
  check('/accountability-app/', (q) => q.name === 'What happens if I miss a day?');
});

test('a link to a section on these pages lands on a section that exists', () => {
  let followed = 0;
  for (const route of PAGES) {
    for (const [, target, id] of read(pages[route]).matchAll(/href="(\/[^"#]*)#([^"]+)"/g)) {
      if (target === '/') continue;
      assert.ok(pages[target], `${route} links to ${target}, which has no page`);
      assert.ok(read(pages[target]).includes(`id="${id}"`), `${route} links to ${target}#${id}, which is not there`);
      followed += 1;
    }
  }
  assert.ok(followed > 0, 'no section link was checked');
});
