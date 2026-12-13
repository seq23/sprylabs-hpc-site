import { readFileSync, readdirSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { excluded } from '../lib/published_surface.cjs';
import { escapeRegExp, stripTags } from '../lib/html_text.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = file => readFileSync(join(root, file), 'utf8');
const { coaching, plan_prices } = JSON.parse(read('config/aplayermode_plan_prices.json'));
const plans = { ...coaching.plans, autopilot: plan_prices.autopilot };
const landing = 'aplayermode/pages/ai-coach.html';
const home = 'aplayermode/index.html';
const llms = 'aplayermode/llms.txt';
const companion = 'aplayermode/pages/talk-to-an-ai-coach.html';
const display = cents => (cents / 100).toFixed(2);
const terms = {
  monthlyUsdCents: ['P1M', /(?:\/|\s+(?:a|per|every)\s+)month\b/i],
  annualUsdCents: ['P1Y', /(?:\/|\s+(?:a|per|every)\s+)year\b/i],
  sixMonthUsdCents: ['P6M', /\s+(?:every|per)\s+6\s+months\b/i],
};
const expected = Object.fromEntries(Object.entries(plans).map(([key, plan]) => [
  key, Object.entries(terms).filter(([field]) => field in plan)
    .map(([field, [duration, wording]]) => ({ amount: display(plan[field]), duration, wording })),
]));

const retiredName = new RegExp(coaching.retiredNames.map(name =>
  `\\b${escapeRegExp(name).replace(/-/g, '[-‐‑– ]').replace(/ /g, '\\s+')}\\b`
).join('|'), 'i');
const retiredPrice = new RegExp(`(?<![\\d,])(?:${coaching.retiredUsdCents.map(cents =>
  escapeRegExp(display(cents)).replace(/(?<=\d)(?=\d{3}\\\.)/, ',?')
).join('|')})(?!\\d)`);
// Catch named coaching claims in prose as well as explicit name slots in the markup.
const personalName = "[A-Z][a-z]+(?:[-'][A-Z][a-z]+)? [A-Z][a-z]+(?:[-'][A-Z][a-z]+)?";
const namedCoach = new RegExp(
  `(?:\\b(?:AI|voice) coach (${personalName})\\b|\\b(${personalName}) is (?:an?|the|our|your) (?:fictional )?AI coach\\b)`, 'g'
);
const coachCount = /\b(?:six|6|all (?:two|three|four|five|[2-5]))\s+(?:(?:ai|live|voice|selectable)\s+)*coaches\b/i;
const text = html => stripTags(html, '').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ').trim();
const amounts = value => [...value.matchAll(/\$\s*([\d,]+(?:\.\d{2})?)(?![\d,])/g)].map(match => match[1].replaceAll(',', ''));
const sameAmounts = (value, list) =>
  JSON.stringify(amounts(value).sort()) === JSON.stringify(list.map(price => price.amount).sort());

const issues = [];
const fail = (file, message) => issues.push(`${file}: ${message}`);
const scannedTypes = new Set(['.htm', '.html', '.txt', '.xml', '.json', '.js', '.mjs', '.svg', '.webmanifest']);
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (dir === root && excluded(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (!entry.isFile() || !scannedTypes.has(extname(entry.name))) continue;
    const file = relative(root, full);
    const html = read(file);
    const visible = text(html);
    const retired = [retiredName, retiredPrice, coachCount]
      .map(pattern => pattern.exec(html)?.[0] ?? pattern.exec(visible)?.[0]).filter(Boolean);
    if (retired.length) fail(file, `retired A Player Mode offer (${retired.join(', ')})`);
    for (const [, before, after] of visible.replaceAll('A Player Mode', '').matchAll(namedCoach)) {
      const name = before ?? after;
      if (name !== coaching.coachName && /A Player Mode|Cindy/.test(visible)) {
        fail(file, `unknown AI coach "${name}"`);
      }
    }
    for (const [, name] of html.matchAll(/\bdata-coach-name\b[^>]*>([^<]*)</g)) {
      if (text(name) !== coaching.coachName) fail(file, `unknown coach "${name}"`);
    }
  }
}

function checkPrices(file, claim, key) {
  const list = expected[key];
  if (!list || !sameAmounts(claim, list) || list.some(({ amount, wording }) =>
    !new RegExp(`\\$\\s*${escapeRegExp(amount)}${wording.source}`, 'i').test(claim)
  )) {
    fail(file, `price or billing interval does not match ${key}`);
  }
}

function checkCards(file) {
  const html = read(file);
  const cards = [...html.matchAll(/<(article|div)\b[^>]*\bdata-coach-plan="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g)];
  if (cards.map(card => card[2]).sort().join() !== Object.keys(plans).sort().join()) {
    fail(file, 'expected one pricing card per approved coaching plan');
  }
  for (const [, , key, content] of cards) checkPrices(file, text(content), key);
  if (file === landing && !sameAmounts(text(html), Object.values(expected).flat())) {
    fail(file, 'coaching page has missing or unapproved USD amounts');
  }
}

function checkSchema(file, id, exact) {
  const graph = [...read(file).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .flatMap(([, json]) => JSON.parse(json)['@graph'] ?? []);
  const offers = graph.find(node => node['@id'] === id)?.offers ?? [];
  for (const [key, list] of Object.entries(expected)) {
    const name = plans[key].displayName;
    const matching = offers.filter(offer => offer.name === name || offer.name?.startsWith(`${name} (`));
    const prices = exact ? list : list.filter(price => price.duration === 'P1M');
    if (matching.length !== prices.length || prices.some(({ amount, duration }) =>
      !matching.some(offer =>
        offer.priceCurrency === 'USD' && String(offer.price) === amount &&
        offer.priceSpecification?.priceCurrency === 'USD' &&
        String(offer.priceSpecification.price) === amount &&
        offer.priceSpecification.billingDuration === duration
      )
    )) {
      fail(file, `structured offers do not match ${name}`);
    }
  }
  if (exact && offers.length !== Object.values(expected).flat().length) {
    fail(file, 'unexpected structured offers');
  }
}

walk(root);
for (const file of [home, landing]) checkCards(file);
checkSchema(landing, 'https://aplayermode.com/ai-coach/#service', true);
checkSchema(home, 'https://aplayermode.com/#app', false);
// The companion guide and sister-site callout link to pricing without quoting a second grid.
for (const [file, content] of [
  [companion, read(companion)],
  ['index.html', read('index.html').match(/<section aria-labelledby="h-call-coach"[\s\S]*?<\/section>/)?.[0] ?? ''],
]) {
  if (!content || amounts(text(content)).length) fail(file, 'coach pricing belongs on the linked offer page');
}
const facts = read(llms).split('\n');
for (const [key, plan] of Object.entries(plans)) {
  const line = facts.find(value => value.startsWith(`- ${plan.displayName}: $`));
  checkPrices(llms, line ?? '', key);
}
if (issues.length) {
  console.error(issues.join('\n'));
  process.exitCode = 1;
} else {
  console.log('PASS: published A Player Mode coaching roster, prices and billing periods');
}
