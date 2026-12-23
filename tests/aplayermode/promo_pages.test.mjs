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

test('the old-reading warning starts after a week', () => {
  const rival = { name: 'X', route: '/x/', readIso: '2026-12-23' };
  assert.equal(staleFactWarning(rival, new Date('2026-12-30T00:00:00Z')), null);
  assert.match(staleFactWarning(rival, new Date('2026-12-31T00:00:00Z')), /8 days ago/);
});

test('the BetterUp page stays an unpublished draft until a person has read BetterUp', () => {
  const draft = read('data/drafts/aplayermode/betterup-promo-code.html');
  assert.match(draft, /<meta name="robots" content="noindex/);
  // The words must be on the page itself, not only in a comment to the next editor.
  const shown = draft.split('<!--').map((part, i) => (i ? part.slice(part.indexOf('-->') + 3) : part)).join('');
  assert.match(text(shown), /couldn't check/i);
  assert.ok(!Object.keys(pages).some((r) => r.includes('betterup')), 'no route');
  const published = readdirSync(new URL('aplayermode/', ROOT), { recursive: true }).filter((f) => /\.(html|txt|xml|js)$/.test(f));
  assert.ok(published.length > 20, 'the published files were actually read');
  for (const file of published) assert.doesNotMatch(read(`aplayermode/${file}`), /betterup-promo-code/, `${file} points at the draft`);
});
