// The comparison pages against Motion, Akiflow and Sunsama (28 Dec 2026). What a reader, a rival's
// lawyer and our counsel would check: the pages are what the data and our price file say, every
// rival cell has a dated source, our later price sits beside the intro price, and the claims that
// were wrong stay gone. An old reading warns after 45 days; it never fails a build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, checkRows, ourPrices, render, source } from '../../scripts/aplayermode/rival_pages.mjs';
import { SOURCES, pages } from '../../scripts/aplayermode/rival_data.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const PRICES = ourPrices(ROOT);
const BUILT = build(ROOT);
const CONTENT = JSON.parse(read('config/aplayermode_content_pages.json')).pages;
const PROMO = { '/motion-promo-code/': 'Motion', '/akiflow-promo-code/': 'Akiflow', '/sunsama-promo-code/': 'Sunsama' };
const ROUTES = [...Object.keys(PROMO), '/alternatives/daily-planners/', '/alternatives/motion/', '/questions/is-motion-free/'];
const htmlOf = (route) => BUILT.find((b) => b.page.route === route).html;
const mainOf = (html) => html.slice(html.indexOf('<main'), html.indexOf('</main>'));
const llmsLines = () => read('aplayermode/llms.txt').split('\n').filter((l) => ROUTES.some((r) => l.includes(`https://aplayermode.com${r}`)));
const graph = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];

test('the six pages on disk are what rival_data.mjs and the price file render', () => {
  assert.deepEqual(BUILT.map((b) => b.page.route).sort(), [...ROUTES].sort());
  for (const { page, html } of BUILT) {
    const routed = page.route.startsWith('/questions/') ? `aplayermode${page.route}index.html` : CONTENT[page.route]?.replace(/^\//, '');
    assert.equal(routed, page.file, `${page.route} is routed to the file we write`);
    assert.equal(read(page.file), html, `${page.file} is stale: run node scripts/aplayermode/rival_pages.mjs`);
  }
});

test('our prices on the pages come from the price file, not from typing', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'apm-rival-'));
  fs.mkdirSync(path.join(tmp, 'config'));
  fs.mkdirSync(path.join(tmp, 'aplayermode'));
  fs.copyFileSync(path.join(ROOT, 'aplayermode/config.js'), path.join(tmp, 'aplayermode/config.js'));
  const cfg = JSON.parse(read('config/aplayermode_plan_prices.json'));
  Object.assign(cfg.plan_prices.chief_of_staff, { monthlyUsdCents: 3111, annualUsdCents: 31111 });
  cfg.plan_prices.autopilot.monthlyUsdCents = 8111;
  cfg.intro_offers.introductory.monthlyUsdCents = 1111;
  fs.writeFileSync(path.join(tmp, 'config/aplayermode_plan_prices.json'), JSON.stringify(cfg));
  for (const page of pages(ourPrices(tmp))) {
    const said = text(mainOf(render(page, tmp)));
    assert.ok(said.includes('$31.11') || said.includes('$311.11'), `${page.route} shows no price from the file`);
    for (const old of ['$9.99', '$24.99', '$249.99', '$254.88', '$29.97', '$79.99']) {
      assert.ok(!new RegExp(`\\${old}(?![\\d.])`).test(said), `${page.route} still shows ${old} after the price file changed`);
    }
  }
});

test('every rival cell in every table carries a dated source link', () => {
  let cells = 0;
  for (const { page, html } of BUILT) {
    for (const table of mainOf(html).match(/<table[\s\S]*?<\/table>/g) ?? []) {
      if (!table.includes('data-label="A Player Mode"')) continue;
      for (const row of table.match(/<tbody>[\s\S]*<\/tbody>/)[0].match(/<tr>[\s\S]*?<\/tr>/g)) {
        if (page.table.linkRows?.some((name) => row.includes(`<td class="row-name">${name}</td>`))) continue;
        for (const [, who, cell] of row.matchAll(/<td data-label="([^"]*)">([\s\S]*?)<\/td>/g)) {
          if (who === 'A Player Mode') continue;
          cells += 1;
          assert.match(cell, /<a class="src" href="https:\/\/[^"]+" rel="nofollow noopener">source, 28 Dec<\/a>/, `${page.route}: ${who} has an unsourced cell: ${text(cell)}`);
        }
      }
    }
  }
  assert.ok(cells > 40, `only ${cells} rival cells were read`);
});

test('a rival page says who we are not and shows our later price in its table; the Motion code page links the other Motion pages in its text', () => {
  for (const route of [...Object.keys(PROMO), '/alternatives/motion/', '/alternatives/daily-planners/', '/questions/is-motion-free/']) {
    const main = mainOf(htmlOf(route));
    const table = main.match(/<table[\s\S]*?<\/table>/)[0];
    assert.match(text(main.slice(0, main.indexOf('<table'))), /not affiliated/, `${route}: no "not affiliated" line above the table`);
    assert.ok(text(table).includes(PRICES.std), `${route}: the table does not show ${PRICES.std}`);
  }
  // A link in the menu under the page does not count: a reader and a search engine follow the text.
  const prose = mainOf(htmlOf('/motion-promo-code/')).replace(/<nav[\s\S]*?<\/nav>/g, '');
  for (const route of ['/questions/is-motion-free/', '/alternatives/motion/']) {
    assert.ok(prose.includes(`href="${route}"`), `/motion-promo-code/ does not link ${route} in its text`);
  }
});

test('the build stops on an unsourced rival cell, a missing url or a missing read date', () => {
  const page = { route: '/x/' };
  assert.throws(() => checkRows(page, { columns: ['What', 'A Player Mode', 'Motion', 'Akiflow'], rows: [['Price', '$1', '$2 {s:motion-price}', '$3']] }), /RIVAL_CELL_UNSOURCED/);
  assert.throws(() => checkRows(page, { columns: ['Code', 'What it said', 'Source'], rows: [['X', '25% off', 'their site']] }), /RIVAL_CELL_UNSOURCED/);
  assert.throws(() => source('gone', {}), /RIVAL_SOURCE_MISSING/);
  assert.throws(() => source('a', { a: { url: 'https://example.com/' } }), /RIVAL_SOURCE_MISSING/);
  assert.throws(() => source('a', { a: { readOn: '2026-12-28' } }), /RIVAL_SOURCE_MISSING/);
});

test('the accountability and time blocking pages link the Sunsama and Akiflow promo pages in their text', () => {
  for (const file of ['aplayermode/pages/accountability-app.html', 'aplayermode/pages/routines-time-blocking-for-busy-days.html']) {
    const prose = mainOf(read(file)).replace(/<nav[\s\S]*?<\/nav>/g, '');
    for (const route of ['/sunsama-promo-code/', '/akiflow-promo-code/']) {
      assert.ok(prose.includes(`href="${route}"`), `${file} does not link ${route} in its text`);
    }
  }
});

test('every link off our own sites to a rival page is nofollow', () => {
  const hosts = new Set(Object.values(SOURCES).map((s) => new URL(s.url).host));
  let seen = 0;
  for (const { page, html } of BUILT) {
    for (const [tag, url] of html.matchAll(/<a\s[^>]*href="(https:\/\/[^"]+)"[^>]*>/g)) {
      if (!hosts.has(new URL(url).host)) continue;
      seen += 1;
      assert.match(tag, /rel="[^"]*\bnofollow\b/, `${page.route}: ${url}`);
    }
  }
  assert.ok(seen > 40, `only ${seen} rival links were read`);
});

test('a code page answers first: not affiliated and the buttons, then the table with buttons before any long text', () => {
  for (const [route, rival] of Object.entries(PROMO)) {
    const main = mainOf(htmlOf(route));
    const lead = main.slice(main.indexOf('<h1>'), main.indexOf('<section'));
    assert.match(text(lead), new RegExp(`not affiliated with ${rival}`), `${route}: no not-affiliated line above the table`);
    assert.ok(lead.includes('data-stores'), `${route}: no store buttons above the table`);
    assert.ok(lead.indexOf('not affiliated') < lead.indexOf('data-stores'), `${route}: not affiliated comes after the buttons`);
    const first = main.match(/<section[\s\S]*?<\/section>/)[0];
    assert.ok(first.includes('<table') && first.includes(`data-label="${rival}"`), `${route}: the first section is not the comparison table`);
    const after = main.slice(main.indexOf(first) + first.length).trimStart();
    assert.ok(after.startsWith('<aside class="next-step"') && after.slice(0, after.indexOf('</aside>')).includes('data-stores'), `${route}: no buttons straight under the table`);
    assert.match(htmlOf(route).match(/<title>[^<]*<\/title>/)[0], new RegExp(`${rival} promo code`), `${route}: title`);
  }
});

test('wherever the intro price or its three-month total is said, the later price is said beside it', () => {
  const hasIntro = (s) => [PRICES.intro, PRICES.quarter].some((p) => new RegExp(`\\${p}(?![\\d.])`).test(s));
  let seen = 0;
  const check = (where, said) => {
    if (!hasIntro(said)) return;
    seen += 1;
    assert.ok(said.includes(PRICES.std), `${where} gives the intro price without ${PRICES.std}: ${said.slice(0, 140)}`);
  };
  for (const { page, html } of BUILT) {
    const main = mainOf(html);
    check(`${page.route} title`, html.match(/<title>([^<]*)<\/title>/)[1]);
    for (const [, content] of html.matchAll(/<meta [^>]*content="([^"]*)"/g)) check(`${page.route} meta`, content);
    check(`${page.route} opening`, text(main.slice(main.indexOf('<h1>'), main.indexOf('<section'))));
    // A heading is read on its own: the later price in the text under it does not count.
    for (const [heading] of main.matchAll(/<h([1-3])[\s>][\s\S]*?<\/h\1>/g)) check(`${page.route} heading`, text(heading));
    for (const [block] of main.matchAll(/<(section|aside)[\s\S]*?<\/\1>/g)) check(`${page.route} block`, text(block));
    for (const q of graph(html).find((n) => n['@type'] === 'FAQPage').mainEntity) check(`${page.route} FAQ`, q.acceptedAnswer.text);
  }
  assert.equal(llmsLines().length, ROUTES.length, 'llms.txt has one line per page');
  for (const line of llmsLines()) check('llms.txt', line);
  check('the students free-app answer', text(read('aplayermode/questions/daily-routine-app-free-for-students/index.html').match(/<p class="direct-answer">[\s\S]*?<\/p>/)[0]));
  assert.ok(seen > 30, `only ${seen} intro prices were read`);
});

test('a rival cheaper by the year is said to be: its yearly price sits beside ours', () => {
  for (const [route, theirYear] of [['/akiflow-promo-code/', '$194'], ['/sunsama-promo-code/', '$204']]) {
    const sections = mainOf(htmlOf(route)).match(/<section[\s\S]*?<\/section>/g).map(text);
    assert.ok(sections.some((s) => s.includes(theirYear) && s.includes(PRICES.year)), `${route}: nowhere says ${theirYear} a year against our ${PRICES.year}`);
  }
});

test('no page says "same features" or "independent", and our column claims no mail reading', () => {
  for (const [where, said] of [...BUILT.map((b) => [b.page.route, b.html]), ['llms.txt', llmsLines().join('\n')]]) {
    assert.doesNotMatch(said, /same features|\bindependent\b/i, where);
    for (const [, cell] of said.matchAll(/<td data-label="A Player Mode">([\s\S]*?)<\/td>/g)) assert.doesNotMatch(cell, /e-?mail|inbox/i, where);
  }
});

test('the claims that were wrong stay gone, and the search loop refuses to write them again', () => {
  const published = fs.readdirSync(path.join(ROOT, 'aplayermode'), { recursive: true })
    .filter((f) => /\.(html|txt)$/.test(f))
    .map((f) => [`aplayermode/${f}`, read(`aplayermode/${f}`)]);
  assert.ok(published.length > 40, 'the published files were read');
  const gate = JSON.parse(read('search-loop.aplayermode.config.json')).gate.banned_patterns.map((p) => new RegExp(p, 'i'));
  for (const claim of ['No human reads your data.', 'No one reads your personal data.', 'No person ever reads your messages.', 'Your entries are never read by staff.', 'Nothing you type is read by any human.']) {
    assert.ok(gate.some((re) => re.test(claim)), `the writer's gate would publish: ${claim}`);
  }
  for (const [file, body] of published) {
    assert.doesNotMatch(body, /\bno\s+(?:human|person|one)\b[^.]{0,30}\b(?:reads|sees|reviews)\b|\bread by any human\b|\bnever\s+read\s+by\b/i, file);
    assert.doesNotMatch(body, /planner you fill in yourself/i, `${file}: Akiflow schedules for you`);
    assert.doesNotMatch(body, /Plus: dropped promises/, `${file}: the rivals follow up too (Motion deadline alerts, Aki reminders)`);
  }
  const assistant = read('aplayermode/pages/compare-ai-vs-human-executive-assistant.html');
  assert.doesNotMatch(assistant, /inbox follow-ups|less than two hours/i);
});

test('each page is linked, in the sitemap and in llms.txt, and the Akiflow page tells one story', () => {
  const sitemap = read('aplayermode/sitemap.xml');
  const home = read('aplayermode/index.html');
  for (const route of ROUTES) {
    assert.ok(sitemap.includes(`<loc>https://aplayermode.com${route}</loc>`), `${route} is not in the sitemap`);
    assert.ok(llmsLines().some((l) => l.includes(route)), `${route} is not in llms.txt`);
    const inbound = BUILT.filter((b) => b.page.route !== route && b.html.includes(`href="${route}"`));
    assert.ok(inbound.length >= 2, `${route} is linked from ${inbound.length} of the others`);
  }
  for (const route of Object.keys(PROMO)) assert.ok(home.includes(`href="${route}"`), `the home page does not link ${route}`);
  const akiflow = htmlOf('/akiflow-promo-code/');
  const faq = graph(akiflow).find((n) => n['@type'] === 'FAQPage').mainEntity;
  const line = llmsLines().find((l) => l.includes('/akiflow-promo-code/'));
  for (const code of ['THANKYOU25', '1HOUR']) {
    for (const [where, said] of [['title', akiflow.match(/<title>[^<]*<\/title>/)[0]], ['first FAQ', faq[0].acceptedAnswer.text], ['llms.txt', line]]) {
      assert.ok(said.includes(code), `the ${where} does not name ${code}`);
    }
  }
  assert.match(text(akiflow), /did not test/i, 'codes we did not try are said to be untested');
});

const WARN_AFTER_DAYS = 45;
const staleWarning = (readOn, today) => {
  const age = Math.floor((today - new Date(`${readOn}T00:00:00Z`)) / 86400000);
  return age > WARN_AFTER_DAYS ? `rival pages were read ${age} days ago (${readOn}); read them again in a browser and re-date rival_data.mjs` : null;
};

test('an old rival reading warns after 45 days and never fails', () => {
  assert.equal(staleWarning('2026-12-28', new Date('2027-02-11T00:00:00Z')), null);
  assert.match(staleWarning('2026-12-28', new Date('2027-02-12T00:00:00Z')), /46 days ago/);
  const warning = staleWarning(Object.values(SOURCES).map((s) => s.readOn).sort()[0], new Date());
  if (!warning) return;
  console.warn(`WARNING: ${warning}`);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `WARNING: ${warning}\n`);
});

test('the accountability and founder routine pages show the real app screen and lead to the plans', () => {
  assert.match(read('aplayermode/index.html'), /<section[^>]* id="plans"/, 'the home page has the pricing part we link to');
  for (const route of ['/accountability-app/', '/routines/founder-daily-routine/']) {
    const html = read(CONTENT[route].replace(/^\//, ''));
    const first = html.match(/<\/h1>\s*<p class="definition">[\s\S]*?<\/p>(?:\s*<p class="plan-link">[\s\S]*?<\/p>)?/)?.[0] ?? '';
    assert.ok(first.includes('href="/#plans"'), `${route}: the opening does not lead to the plans`);
    const img = html.match(/<img[^>]*src="\/aplayermode\/img\/app-screen\.webp"[^>]*>/)?.[0] ?? '';
    assert.match(img, /alt="[^"]{40,}"/, `${route}: no app screenshot with a description`);
  }
});

test('the BetterUp promo code page stays an unpublished draft until a person has read BetterUp', () => {
  const draft = read('data/drafts/aplayermode/betterup-promo-code.html');
  assert.match(draft, /<meta name="robots" content="noindex/);
  // The words must be on the page itself, not only in a comment to the next editor.
  const shown = draft.split('<!--').map((part, i) => (i ? part.slice(part.indexOf('-->') + 3) : part)).join('');
  assert.match(text(shown), /couldn't check/i);
  assert.deepEqual(Object.keys(CONTENT).filter((r) => r.includes('betterup')), ['/alternatives/betterup/']);
  assert.ok(!Object.values(CONTENT).some((f) => f.includes('betterup-promo-code')), 'no route serves the draft');
  const published = fs.readdirSync(path.join(ROOT, 'aplayermode'), { recursive: true }).filter((f) => /\.(html|txt|xml|js)$/.test(f));
  assert.ok(published.length > 20, 'the published files were actually read');
  for (const file of published) assert.doesNotMatch(read(`aplayermode/${file}`), /betterup-promo-code/, `${file} points at the draft`);
});
