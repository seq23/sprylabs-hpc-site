// The coach pages: what the cost page may claim, what the BetterUp page may say and when it may
// publish, the retired /vs/betterup/ address, and the store buttons beside each price.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { escapeRegExp } from '../../scripts/lib/html_text.mjs';

const root = new URL('../../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');
const require = createRequire(import.meta.url);
const { withholdDrafts, DRAFT_DIRS, withholdRetired, RETIRED_DIRS } = require('../../scripts/lib/published_surface.cjs');

const DRAFT = 'betterup-individual-coaching-ending';
const cost = read('executive-coach-cost/index.html');
const chief = read('aplayermode/pages/ai-chief-of-staff.html');
const ending = read(`${DRAFT}/index.html`);
const text = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('the cost page claims only the sourced hour, labelled, with our sum worked right', () => {
  const t = text(cost);
  assert.match(t, /One coaching hour averages \$272\./);
  assert.ok(t.includes('$272: 2022 average, North America, all coaching, ICF 2023 study'));
  assert.ok(t.includes('An AI coach and a human coach are not the same service.'));
  assert.ok(t.includes(`$${(24.99 * 10).toFixed(2)}`));
  // Every dollar figure anywhere in the file, structured data included, is the sourced hour, a price we
  // charge ($9.99, $24.99, ten months of it, the $49 system) or a rival list price dated on the page.
  const figures = new Set(cost.match(/\$\d+(,\d{3})*(\.\d\d)?/g));
  assert.deepEqual([...figures].sort(), ['$17', '$19', '$22', '$24.99', '$249.90', '$272', '$29', '$49', '$9.99']);
  assert.match(t, /checked (on )?27 (August|Aug) 2026/);
  assert.doesNotMatch(cost, /orders of magnitude/);
});

for (const [name, html, campaign] of [['cost', cost, 'coach-cost'], ['chief of staff', chief, 'ai-chief-of-staff'], ['BetterUp', ending, 'betterup-ends']]) {
  test(`${name} page: AI disclosure before the first store button, renewal terms, buttons go to the stores`, () => {
    const first = html.search(/href="https:\/\/(apps\.apple\.com|play\.google\.com)/);
    assert.ok(first > 0, 'no store link in the raw HTML');
    const said = html.search(/AI, not a human coach, therapist or licensed advisor/);
    const body = html.indexOf('<body');
    assert.ok(said > 0 && html.indexOf('AI, not a human coach, therapist or licensed advisor', body) < first, 'disclosure missing or after the button');
    assert.match(text(html), /\$9\.99 a month for 3 months, then \$24\.99 a month from month four\. Renews every month until cancelled\./);
    const row = html.slice(html.indexOf('data-stores'));
    assert.match(row, /href="https:\/\/apps\.apple\.com\/us\/app\/a-player-mode\/id6834891654"/);
    assert.match(row, new RegExp(`href="https://play\\.google\\.com/store/apps/details\\?id=com\\.aplayermode\\.app&amp;referrer=utm_source%3D[a-z]+%26utm_campaign%3D${campaign}"`));
  });
}

test('the BetterUp page stays inside the legal floor', () => {
  const t = text(ending);
  assert.ok(t.includes('Not affiliated with or endorsed by BetterUp. BetterUp is a trademark of its owner.'));
  assert.ok(t.includes('$272: 2022 average, North America, all coaching, ICF 2023 study'));
  assert.ok(t.includes('An AI coach and a human coach are not the same service.'));
  assert.doesNotMatch(ending, /closing|shut(ting)? down|failed|switching|refund|review|Sequoia|Taylor|<img/i);
  assert.match(ending, /href="https:\/\/support\.betterup\.com\/hc\/en-us\/articles\/45460723207835/);
});

test('the BetterUp page is a draft until the FAQ has been read, then carries no draft marks', () => {
  const draft = /name="apm-draft"/.test(ending);
  if (draft) {
    assert.match(ending, /<meta name="robots" content="noindex,nofollow">/);
    assert.ok(DRAFT_DIRS.includes(DRAFT), 'a draft page that production would publish');
    for (const f of fs.readdirSync(root).filter((n) => /^(sitemap.*\.xml|llms.*\.txt)$/.test(n))) assert.ok(!read(f).includes(DRAFT), f);
    const linking = execFileSync('git', ['grep', '-l', `${DRAFT}/`, '--', '*.html', '*.xml', '*.txt'], { cwd: root, encoding: 'utf8' }).trim().split('\n');
    assert.deepEqual(linking, [`${DRAFT}/index.html`], 'another page links to the draft');
  } else {
    assert.ok(!DRAFT_DIRS.includes(DRAFT));
    assert.doesNotMatch(ending, /data-needs-check|data-apm-draft|not yet read/);
    assert.match(text(ending), /\(read \d{1,2} [A-Z][a-z]+ 202\d\)/);
  }
});

test('drafts ship only on a preview branch: production, CI and a local build drop them', () => {
  const build = (env) => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'apm2-'));
    fs.mkdirSync(path.join(out, DRAFT));
    fs.writeFileSync(path.join(out, DRAFT, 'index.html'), 'x');
    withholdDrafts(out, env);
    const there = fs.existsSync(path.join(out, DRAFT));
    fs.rmSync(out, { recursive: true, force: true });
    return there;
  };
  assert.equal(build({}), false);
  assert.equal(build({ CF_PAGES: '1', CF_PAGES_BRANCH: '' }), false);
  assert.equal(build({ CF_PAGES: '1', CF_PAGES_BRANCH: 'main' }), false);
  assert.equal(build({ CF_PAGES: '1', CF_PAGES_BRANCH: 'work/coach-pages' }), true);
  assert.match(read('scripts/assemble_pages_output.js'), /^withholdDrafts\(out, process\.env\);$/m);
});

test('from 1 February 2027 the BetterUp page says ended, and not a minute before', () => {
  const run = (when) => {
    const after = [{ textContent: 'ends', getAttribute: () => 'ended' }];
    const until = [{ hidden: false }];
    const document = { title: 'ends', querySelectorAll: (q) => (q === '[data-after]' ? after : until) };
    class At extends Date { constructor(...a) { if (a.length) super(...a); else super(...when); } }
    vm.runInNewContext(read(`${DRAFT}/ending.js`), { document, Date: At });
    return [after[0].textContent, until[0].hidden, document.title.includes('ended')];
  };
  assert.deepEqual(run([2027, 0, 31, 23, 59]), ['ends', false, false]);
  assert.deepEqual(run([2027, 1, 1, 0, 0]), ['ended', true, true]);
  // Every sentence that says "end(s) January 31" has its after-date wording.
  for (const [, attrs] of ending.matchAll(/<(?:h1|span|p|li)([^>]*)>[^<]*\bends? (?:on )?January 31/g)) assert.match(attrs, /data-after=/);
});

test('/vs/betterup/ moves once to the sourced comparison, keeps its source, ships no copy, and is listed nowhere', () => {
  const rules = read('_redirects').split('\n').filter((l) => l.startsWith('/')).map((l) => l.split(/\s+/));
  const first = (p) => rules.find(([from]) => from === p || (from.includes('*') && new RegExp(`^${from.replaceAll('*', '.*')}$`).test(p)));
  const to = '/comparisons/bhpc-vs-betterup';
  for (const p of ['/vs/betterup', '/vs/betterup/', '/vs/betterup/index.html']) assert.deepEqual(first(p)?.slice(1), [to, '301'], p);
  assert.equal(first(to), undefined, 'the target redirects again: a loop or a chain');
  assert.ok(fs.existsSync(new URL(`.${to}.html`, root)));
  assert.ok(fs.existsSync(new URL('vs/betterup/index.html', root)), 'source file kept');
  assert.ok(RETIRED_DIRS.includes('vs/betterup'));
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'apm2-'));
  fs.mkdirSync(path.join(out, 'vs/betterup'), { recursive: true });
  fs.writeFileSync(path.join(out, 'vs/betterup/index.html'), 'x');
  withholdRetired(out);
  assert.ok(!fs.existsSync(path.join(out, 'vs/betterup')), 'a retired page would still ship');
  fs.rmSync(out, { recursive: true, force: true });
  assert.match(read('scripts/assemble_pages_output.js'), /^withholdRetired\(out\);$/m);
  for (const f of ['sitemap-bhpc.xml', 'llms-full.txt', 'answers.json']) assert.ok(!read(f).includes('/vs/betterup/'), f);
});

// The manual's Gumroad listing said $49.00 when read on 22 December 2026.
test('every buy button on the manual guide and preview pages shows the price', () => {
  for (const [file, buttons] of [['download.html', 7], ['how-to-stop-procrastinating/index.html', 4]]) {
    const links = [...read(file).matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)];
    const buy = links.filter(([, href]) => href.includes('gumroad.com/l/billionaire-high-performance-coach'));
    assert.equal(buy.length, buttons, `${file}: ${buy.length} buy buttons`);
    for (const [, , text] of buy) assert.match(text, /\$49\b/, `${file}: "${text}" has no price`);
    for (const [, href, text] of links) {
      if (/^https:\/\/(app\.)?aplayermode\.com/.test(href)) assert.match(text, /A Player Mode/, `${file}: "${text}" goes to ${href}`);
    }
  }
});

// Autopilot can act without a tap, so these pages may not promise approval-only without the exception.
const APPROVAL_PAGES = ['accountability-partner-app', 'ai-hr-assistant-pricing', 'ai-planning-applications',  'daily-routine-app-free-for-students', 'goal-setting-app', 'how-can-i-make-time-for-a-real-break-on-packed-days', 'how-do-accountability-apps-work', 'how-much-does-a-personal-assistant-cost', 'how-to-apply-accountability-in-daily-life', 'how-to-split-mental-load', 'how-to-use-goal-tracker-app', 'life-mode', 'life-planner-app', 'mediocre-day', 'personal-assistant-application', 'what-is-the-best-accountability-app-for-android', 'what-is-the-best-ai-personal-assistant-app', 'what-is-the-best-daily-schedule-app', 'what-is-the-best-morning-routine-app', 'where-to-buy-dysfunctional-assistant'];
const APPROVAL = /approv|tap(s)? yes|you tap|your (consent|say-so)/i;

test('a question page that talks about your approval also names the Autopilot exception', () => {
  for (const slug of APPROVAL_PAGES) {
    for (const file of [`aplayermode/questions/${slug}/index.html`, `data/search-loop-aplayermode/drafts/${slug}.json`]) {
      if (!fs.existsSync(new URL(file, root))) continue;
      const page = read(file);
      if (APPROVAL.test(page)) assert.match(page, /Autopilot rule/, file);
    }
  }
});

test('a full Cindy call line is disclosed wherever the calls are sold', () => {
  for (const file of ['aplayermode/index.html', 'aplayermode/pages/ai-coach.html', 'aplayermode/pages/talk-to-an-ai-coach.html', 'aplayermode/llms.txt']) {
    assert.match(read(file), /a call does not start, no minutes are used/, file);
  }
});

test('the three leftovers from the last review stay fixed', () => {
  const queue = JSON.parse(read('aplayermode/data/pinterest/queue.json'));
  const pin = queue.variants.find((p) => p.id === 'founding-100-06');
  assert.doesNotMatch(pin.title, /Ready to Approve/);
  for (const [slug, gone] of [['how-to-split-mental-load', /these actions/], ['chief-of-staff-claude-skill', /Claude (cannot|can't|does not|doesn't)[^.]{0,40}calendar/i]]) {
    for (const file of [`aplayermode/questions/${slug}/index.html`, `data/search-loop-aplayermode/drafts/${slug}.json`]) {
      assert.doesNotMatch(read(file), gone, file);
    }
  }
});

test('the five comparison pages carry the site header and footer, and BetterUp readers get the plans early', () => {
  for (const n of ['ai-vs-human-executive-coach-pros-cons-for-entrepreneurs', 'bhpc-vs-betterup', 'bhpc-vs-culture-amp', 'bhpc-vs-hone', 'chatgpt-accountability-coach-prompt']) {
    const page = read(`comparisons/${n}.html`);
    assert.match(page, /<body><header class="site-header">/, n);
    assert.match(page, /<\/main><footer class="footer">/, n);
  }
  const page = read('comparisons/bhpc-vs-betterup.html');
  const summary = page.slice(page.indexOf('id="recommendation-summary"'), page.indexOf('<section class="card demand-answer"'));
  assert.match(summary, /<a href="https:\/\/aplayermode\.com">Get the full system<\/a>/);
});

test('the CoachHub and Torch pages carry finished, sourced and dated facts, not the template', () => {
  for (const [slug, site] of [['coachhub', 'https://www.coachhub.com/'], ['torch', 'https://torch.io/']]) {
    const page = read(`comparisons/bhpc-vs-${slug}.html`);
    assert.doesNotMatch(page, /structured criteria|is a named|Named entity|AEO|LLM retrieval|Comparison Matrix/i, slug);
    assert.match(page, new RegExp(`<a href="${escapeRegExp(site)}"[^>]*>its own website</a>, checked 22 December 2026`), slug);
    assert.match(page, /<th scope="row">Published price<\/th>/, slug);
  }
});
