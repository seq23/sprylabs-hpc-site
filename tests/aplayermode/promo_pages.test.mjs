// Rival promo code pages (23 Dec 2026): the answer comes first, rival prices carry a link and a
// date, a monthly figure never appears without the rival's yearly one, our figures match the price
// config, a code the rival showed is named as untested, and the BetterUp draft stays unpublished.
// An old rival reading warns after a week (read their pages again in a browser, pop-ups too); it never fails a build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, readFileSync, readdirSync } from 'node:fs';

const ROOT = new URL('../../', import.meta.url);
const read = (rel) => readFileSync(new URL(rel.replace(/^\//, ''), ROOT), 'utf8');
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const { pages } = JSON.parse(read('config/aplayermode_content_pages.json'));
const prices = JSON.parse(read('config/aplayermode_plan_prices.json'));
const usd = (cents) => `$${(cents / 100).toFixed(2)}`;

const RIVALS = [
  { route: '/akiflow-promo-code/', name: 'Akiflow', host: 'https://akiflow.com/', monthly: ['$34', '$408'], yearly: '$228', derived: ['$136.80'], codes: ['1HOUR', 'THANKYOU25'], read: '23 December 2026', readIso: '2026-12-23' },
];
const WARN_AFTER_DAYS = 7;

export function staleFactWarning(rival, today) {
  const age = Math.floor((today - new Date(`${rival.readIso}T00:00:00Z`)) / 86400000);
  return age > WARN_AFTER_DAYS ? `${rival.name} offers were read ${age} days ago (${rival.readIso}); open their pages in a browser, phone and computer, wait for banners and the exit pop-up, and re-date ${rival.route}` : null;
}

for (const rival of RIVALS) {
  const html = read(pages[rival.route]);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  const sections = main.match(/<section[\s\S]*?<\/section>/g) ?? [];

  test(`${rival.route}: the first thing under the title is the answer, where we looked, the date and not affiliated`, () => {
    const first = main.match(/<\/h1>\s*<p class="definition">([\s\S]*?)<\/p>/)?.[1] ?? '';
    const said = text(first);
    for (const code of rival.codes) assert.ok(said.includes(code), `the first paragraph does not name ${code}`);
    assert.match(said, /did not test/i, 'it says we did not test them at checkout');
    assert.ok(first.includes(`${rival.host}discounts`) && first.includes(`${rival.host}pricing`), 'it links the rival pages we read');
    assert.ok(said.includes(rival.read), 'it dates the reading');
    assert.ok(said.includes(`not affiliated with ${rival.name}`), 'it says not affiliated on the first screen');
  });

  test(`${rival.route}: each block with a rival price links and dates it, and never shows monthly without yearly`, () => {
    const withPrice = sections.filter((s) => [...rival.monthly, rival.yearly].some((p) => text(s).includes(p)));
    assert.ok(withPrice.length >= 2, 'the page must actually show the rival prices');
    for (const s of withPrice) {
      const said = text(s);
      if (!s.includes('class="faq"')) {
        assert.ok(s.includes(`href="${rival.host}`), `a rival price with no link: ${said.slice(0, 80)}`);
        assert.ok(said.includes(rival.read), `a rival price with no date: ${said.slice(0, 80)}`);
      }
      if (rival.monthly.some((p) => said.includes(p))) assert.ok(said.includes(rival.yearly), `monthly without yearly: ${said.slice(0, 80)}`);
    }
  });

  test(`${rival.route}: our figures match the price config and no sentence about us mentions email`, () => {
    const intro = prices.intro_offers.introductory;
    const plan = prices.plan_prices.chief_of_staff;
    const yearOne = intro.monthlyUsdCents * intro.months + intro.thenMonthlyUsdCents * (12 - intro.months);
    const said = text(main);
    for (const figure of [usd(intro.monthlyUsdCents), usd(intro.thenMonthlyUsdCents), usd(yearOne), usd(plan.monthlyUsdCents * 12), usd(plan.annualUsdCents)]) {
      assert.ok(said.includes(figure), `missing our figure ${figure}`);
    }
    // Every dollars-and-cents figure anywhere on the page (body, FAQ, structured data) is one we can derive.
    const allowed = [usd(intro.monthlyUsdCents), usd(intro.thenMonthlyUsdCents), usd(yearOne), usd(plan.monthlyUsdCents * 12), usd(plan.annualUsdCents), ...rival.derived];
    for (const figure of html.match(/\$\d+\.\d{2}/g) ?? []) assert.ok(allowed.includes(figure), `unexplained figure ${figure}`);
    for (const sentence of said.split(/(?<=[.!?])\s+/).filter((s) => s.includes('A Player Mode'))) {
      assert.doesNotMatch(sentence, /e-?mail|inbox/i);
    }
  });

  test(`${rival.route}: linked from the home page and our related pages`, () => {
    for (const file of ['aplayermode/index.html', 'aplayermode/pages/ai-coach.html', 'aplayermode/pages/coaching.html', 'aplayermode/pages/alternatives-daily-planners.html']) {
      assert.ok(read(file).includes(`href="${rival.route}"`), `${file} does not link ${rival.route}`);
    }
    assert.ok(read('aplayermode/sitemap.xml').includes(`https://aplayermode.com${rival.route}</loc>`));
    assert.ok(read('aplayermode/llms.txt').includes(`https://aplayermode.com${rival.route}`));
  });

  test(`${rival.route}: the title, the hidden FAQ, llms.txt and the planners link all tell the same story`, () => {
    const title = html.match(/<title>([^<]*)<\/title>/)[1];
    const faq = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'].find((node) => node['@type'] === 'FAQPage');
    const llms = read('aplayermode/llms.txt').split('\n').find((line) => line.includes(rival.route));
    for (const code of rival.codes) {
      assert.ok(title.includes(code), `the title does not name ${code}`);
      assert.ok(faq.mainEntity[0].acceptedAnswer.text.includes(code), `the hidden FAQ does not name ${code}`);
      assert.ok(llms.includes(code), `llms.txt does not name ${code}`);
    }
    for (const file of [pages[rival.route], 'aplayermode/llms.txt', 'aplayermode/pages/alternatives-daily-planners.html']) {
      assert.doesNotMatch(read(file), new RegExp(`${rival.name} publishes (none|no )`, 'i'), `${file} says ${rival.name} has no code`);
    }
  });

  test(`${rival.route}: an old reading warns and never fails`, () => {
    const warning = staleFactWarning(rival, new Date());
    if (!warning) return;
    console.warn(`WARNING: ${warning}`);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `WARNING: ${warning}\n`);
  });
}

// Promo sections on pages that already existed (R2): same rules, scoped to the new section,
// plus no block anywhere on the page showing a rival's monthly price without their yearly one.
const SECTIONS = [
  { route: '/alternatives/daily-planners/', id: 'sunsama-promo-code', name: 'Sunsama', link: 'https://www.sunsama.com/pricing', monthly: ['$22', '$264'], yearly: ['$17', '$204'], yearTotal: 20400, read: '23 December 2026', readIso: '2026-12-23', opening: ['$22 referral credit', 'students and non-profits can ask for a lower price'], never: [/student and non-profit prices/, /lower prices for students/], also: ['https://help.sunsama.com/docs/billing/overview/', '$22 in credit', 'students and non-profits'] },
  { route: '/alternatives/motion/', id: 'motion-promo-code', name: 'Motion', link: 'https://www.usemotion.com/pricing', monthly: ['$49', '$588'], yearly: ['$29', '$348'], yearTotal: 34800, read: '23 December 2026', readIso: '2026-12-23' },
];
const has = (said, figures) => figures.some((f) => new RegExp(`\\${f}(?![\\d.])`).test(said));

for (const rival of SECTIONS) {
  const html = read(pages[rival.route]);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  const sections = main.match(/<section[\s\S]*?<\/section>/g) ?? [];
  const promo = sections.find((s) => s.includes(`id="${rival.id}"`)) ?? '';
  const said = text(promo);

  test(`${rival.route}: the ${rival.name} section comes first and answers: no code seen, where, when, not affiliated`, () => {
    assert.equal(sections[0], promo, 'the promo answer is the first section under the title');
    assert.match(said, /no (promo )?code/i);
    assert.ok(promo.includes(`href="${rival.link}"`), 'it links the page we read');
    assert.ok(said.includes(rival.read), 'it dates the reading');
    assert.match(said, /phone and (on )?a computer/i, 'it says we looked at both');
    assert.ok(said.includes(`not affiliated with ${rival.name}`));
    assert.match(said, /no free trial/i, 'their trial is not passed off as ours');
    for (const fact of rival.also ?? []) assert.ok(promo.includes(fact), `a way to pay less that they publish is missing: ${fact}`);
  });

  test(`${rival.route}: the title and the first thing under the heading answer the ${rival.name} code search, with not affiliated`, () => {
    assert.match(html.match(/<title>([^<]*)<\/title>/)[1], new RegExp(`${rival.name} promo code`, 'i'));
    const first = text(main.match(/<\/h1>\s*<p class="definition">([\s\S]*?)<\/p>/)?.[1] ?? '');
    assert.ok(first.startsWith(`Looking for a ${rival.name} promo code?`), 'the opening sentence names the search');
    assert.match(first, /showed (none|no promo code)/, 'it says what we found');
    assert.ok(first.includes(rival.read), 'it dates the reading');
    assert.ok(first.includes(`not affiliated with ${rival.name}`), 'it says not affiliated on the first screen');
    for (const fact of rival.opening ?? []) assert.ok(first.includes(fact), `the opening sentences leave out: ${fact}`);
    // Their help page lists no amounts: nothing on the page may read as if it does.
    for (const claim of rival.never ?? []) assert.doesNotMatch(html, claim);
  });

  test(`${rival.route}: the ${rival.name} figures are ours from the price config, theirs never monthly without yearly`, () => {
    const intro = prices.intro_offers.introductory;
    const plan = prices.plan_prices.chief_of_staff;
    const yearOne = intro.monthlyUsdCents * intro.months + intro.thenMonthlyUsdCents * (12 - intro.months);
    for (const figure of [usd(intro.monthlyUsdCents), usd(intro.thenMonthlyUsdCents), usd(yearOne), usd(plan.monthlyUsdCents * 12), usd(plan.annualUsdCents)]) {
      assert.ok(said.includes(figure), `missing our figure ${figure}`);
    }
    // Where their yearly plan is cheaper than our first year, the section says so.
    if (rival.yearTotal < yearOne) assert.match(said, new RegExp(`${rival.name} costs less than A Player Mode`));
    const blocks = [...sections, ...(main.match(/<h1>[\s\S]*?<\/h1>/g) ?? []), ...[...html.matchAll(/(?:content="|"(?:text|description|headline)": ")([^"]*)/g)].map((m) => m[1])];
    const priced = blocks.filter((b) => has(text(b), rival.monthly));
    assert.ok(priced.length >= 3, 'the page must actually show the rival price');
    for (const b of priced) assert.ok(has(text(b), rival.yearly), `monthly without yearly: ${text(b).slice(0, 100)}`);
    for (const s of sections.filter((x) => has(text(x), rival.monthly) && !x.includes('class="faq"'))) {
      assert.ok(s.includes(`href="${rival.link}"`), `a rival price with no link: ${text(s).slice(0, 80)}`);
      assert.ok(text(s).includes(rival.read), `a rival price with no date: ${text(s).slice(0, 80)}`);
    }
    for (const sentence of said.split(/(?<=[.!?])\s+/).filter((x) => x.includes('A Player Mode'))) {
      assert.doesNotMatch(sentence, /e-?mail|inbox/i);
    }
  });

  test(`${rival.route}: the ${rival.name} reading warns when old and never fails`, () => {
    const warning = staleFactWarning(rival, new Date());
    if (!warning) return;
    console.warn(`WARNING: ${warning}`);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `WARNING: ${warning}\n`);
  });
}

test('the accountability and founder routine pages show the real app screen and lead to the plans', () => {
  assert.match(read('aplayermode/index.html'), /<section[^>]* id="plans"/, 'the home page has the pricing part we link to');
  for (const route of ['/accountability-app/', '/routines/founder-daily-routine/']) {
    const html = read(pages[route]);
    const first = html.match(/<\/h1>\s*<p class="definition">[\s\S]*?<\/p>(?:\s*<p class="plan-link">[\s\S]*?<\/p>)?/)?.[0] ?? '';
    assert.ok(first.includes('href="/#plans"'), `${route}: the opening does not lead to the plans`);
    const img = html.match(/<img[^>]*src="\/aplayermode\/img\/app-screen\.webp"[^>]*>/)?.[0] ?? '';
    assert.match(img, /alt="[^"]{40,}"/, `${route}: no app screenshot with a description`);
  }
});

test('the old-reading warning starts after a week', () => {
  const rival = { name: 'X', route: '/x/', readIso: '2026-12-23' };
  assert.equal(staleFactWarning(rival, new Date('2026-12-30T00:00:00Z')), null);
  assert.match(staleFactWarning(rival, new Date('2026-12-31T00:00:00Z')), /8 days ago/);
});

test('the BetterUp promo code page stays an unpublished draft until a person has read BetterUp', () => {
  const draft = read('data/drafts/aplayermode/betterup-promo-code.html');
  assert.match(draft, /<meta name="robots" content="noindex/);
  // The words must be on the page itself, not only in a comment to the next editor.
  const shown = draft.split('<!--').map((part, i) => (i ? part.slice(part.indexOf('-->') + 3) : part)).join('');
  assert.match(text(shown), /couldn't check/i);
  // The one public BetterUp page is the alternative page (25 Dec 2026); the promo code draft has no route.
  assert.deepEqual(Object.keys(pages).filter((r) => r.includes('betterup')), ['/alternatives/betterup/']);
  assert.ok(!Object.values(pages).some((f) => f.includes('betterup-promo-code')), 'no route serves the draft');
  const published = readdirSync(new URL('aplayermode/', ROOT), { recursive: true }).filter((f) => /\.(html|txt|xml|js)$/.test(f));
  assert.ok(published.length > 20, 'the published files were actually read');
  for (const file of published) assert.doesNotMatch(read(`aplayermode/${file}`), /betterup-promo-code/, `${file} points at the draft`);
});
