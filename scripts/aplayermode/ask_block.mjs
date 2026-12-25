#!/usr/bin/env node
// The app ask on aplayermode.com (25 Dec 2026, her words: "whatever pages we want to come up and
// surface need CTAs to download our apps or visit our site and should encourage ppl to do that").
//
// One block, two places on every page wanted in search: right after the answer and again at the end.
// The words for each page are in config/aplayermode_ask.json; the store links come from
// aplayermode/config.js. A store button shows only for a store whose URL is set there.
//
//   node scripts/aplayermode/ask_block.mjs           stamp every page
//   node scripts/aplayermode/ask_block.mjs --check   exit 1 if any page is out of date
//
// Run again any time: what it wrote is between markers and is rewritten in place. A store row that
// was already on a page keeps its own campaign tags, except that an end row with the same tag as the
// first one gets "-end", so the two can be told apart. build_routine_pages.mjs, build_questions_index.mjs
// and the Search Loop post-build call it, so generated pages carry the block too.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const readJson = (root, rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

export const askConfig = (root = HERE) => readJson(root, 'config/aplayermode_ask.json');

export function storeLinks(root = HERE) {
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'aplayermode/config.js'), 'utf8'), { window });
  return { ...window.APM_LINKS.stores, join: window.APM_LINKS.join };
}

/** Every page file that can carry the ask: route -> repo file. */
export function askRoutes(root = HERE) {
  const routes = { '/': 'aplayermode/index.html', '/about/': 'aplayermode/about.html', '/questions/': 'aplayermode/questions/index.html' };
  for (const [route, file] of Object.entries(readJson(root, 'config/aplayermode_content_pages.json').pages)) routes[route] = file.replace(/^\//, '');
  const dir = path.join(root, 'aplayermode/questions');
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = `aplayermode/questions/${e.name}/index.html`;
    if (e.isDirectory() && fs.existsSync(path.join(root, file))) routes[`/questions/${e.name}/`] = file;
  }
  return routes;
}

const slugOf = (route) => route.replace(/^\/|\/$/g, '').replace(/\//g, '-') || 'home';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const AI_LINE = 'A Player Mode is AI, not a human coach, therapist or licensed advisor.';
const CINDY_AI_LINE = 'Cindy Mercer is a fictional AI coach, not a human coach, therapist or licensed advisor.';
const ENTRY_PRICE = [
  '<p class="small" data-founding-open>$9.99 a month for the first 100 members, locked while you stay subscribed. After the first 100: $9.99 a month for 3 months, then $24.99 a month from month four. Renews every month until cancelled.</p>',
  '<p class="small" data-founding-full hidden>$9.99 a month for your first 3 months, then $24.99 a month from month four. Renews every month until cancelled.</p>',
];
const COACH_PRICE = ['<p class="small">Virtual AI Coach $99.99 a month or $899.99 a year, or Autopilot $79.99 a month with 15 live minutes. Cindy Mercer voice is sold only in the iPhone and Android apps. Renews until you cancel; cancel any time in the app.</p>'];
// The coach landing page and its companion guide quote no price of their own: the approved price cards
// are on /ai-coach/ and the safety check (validate_aplayermode_coach_offer) holds them to one place.
const LINKED_PRICE = ['<p class="small">Virtual AI Coach voice is sold only in the iPhone and Android apps. <a href="/ai-coach/#pricing">See the coach plans and prices</a>. Renews until you cancel; cancel any time in the app.</p>'];
const PRICES = { coach: COACH_PRICE, linked: LINKED_PRICE };
const priceOf = (ask) => PRICES[ask.price] ?? ENTRY_PRICE;

/** This page's words: its own entry, or for a new search question one built from that question. */
export function askFor(route, html, root = HERE) {
  const own = askConfig(root).pages[route];
  if (own) return own;
  if (!/^\/questions\/[^/]+\/$/.test(route)) throw new Error(`ASK_NO_LINE: ${route} has no line in config/aplayermode_ask.json`);
  let query = '';
  const ledger = path.join(root, 'data/search-loop-aplayermode/pages.json');
  if (fs.existsSync(ledger)) query = (JSON.parse(fs.readFileSync(ledger, 'utf8')).pages ?? []).find((p) => p.route === route)?.query ?? '';
  // Split on "<" and drop up to each ">": no opening bracket can be left, however the tags are nested.
  query ||= (/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? '').split('<').map((part, i) => (i ? part.slice(part.indexOf('>') + 1) : part)).join('').trim();
  query = query.replace(/[<>]/g, ''); // it goes into the page's HTML: no half-stripped tag may survive
  if (!query) throw new Error(`ASK_NO_LINE: ${route} has no line, no search question and no h1`);
  return { line: `For “${query}”: A Player Mode puts your next step on today’s plan and follows up until it is done.` };
}

function storeRow(campaign, links) {
  const buttons = [];
  if (links.appStore) buttons.push(`    <a class="store-btn" data-store="ios" href="${links.appStore}" rel="noopener"><span>App Store</span><span class="sub">Download on the App Store</span></a>`);
  if (links.googlePlay) buttons.push(`    <a class="store-btn" data-store="android" href="${links.googlePlay}&amp;referrer=utm_source%3Daplayermode%26utm_campaign%3D${campaign}" rel="noopener"><span>Google Play</span><span class="sub">Get it on Google Play</span></a>`);
  return `<div class="btn-row" data-stores>\n${buttons.join('\n')}\n  </div>`;
}

const ROW = /<div class="btn-row" data-stores>[\s\S]*?<\/div>/;
const CAMPAIGN = /utm_campaign%3D([a-z0-9-]+)/g;
const TOP = /<!--apm-ask:top-->[\s\S]*?<!--\/apm-ask:top-->/;
const END = /\n?[ \t]*<!--apm-ask:end-->[\s\S]*?<!--\/apm-ask:end-->/;
// A row that was already on the page, with any price lines written straight under it.
const ROW_AND_PRICE = /<div class="btn-row" data-stores>[\s\S]*?<\/div>(\s*<p class="small" data-founding-[\s\S]*?<\/p>)*/;

function topBlock(route, ask, row, links) {
  const lines = [`<p class="apm-ask-line">${esc(ask.line)}</p>`];
  if (ask.ai) lines.push(`<p class="small">${ask.ai === 'cindy' ? CINDY_AI_LINE : AI_LINE}</p>`);
  lines.push(row, ...priceOf(ask));
  // Cindy's voice is not sold on the web, so a coach page offers the two stores only.
  if (!ask.price) lines.push(`<p class="small"><a href="${links.join}?utm_source=aplayermode&amp;utm_medium=site&amp;utm_campaign=${slugOf(route)}-top" rel="noopener">Or join on the web</a></p>`);
  return `<!--apm-ask:top--><div class="apm-ask" data-apm-ask="top" role="region" aria-label="Get A Player Mode">\n    ${lines.join('\n    ')}\n  </div><!--/apm-ask:top-->`;
}

function placeTop(html, route, ask, links) {
  const fresh = () => storeRow(slugOf(route), links);
  const had = TOP.exec(html);
  if (had) return html.replace(TOP, () => topBlock(route, ask, ROW.exec(had[0])?.[0] ?? fresh(), links));
  const firstAside = html.indexOf('<aside class="next-step');
  const row = ROW_AND_PRICE.exec(html);
  if (row && (firstAside < 0 || row.index < firstAside)) {
    return `${html.slice(0, row.index)}${topBlock(route, ask, ROW.exec(row[0])[0], links)}${html.slice(row.index + row[0].length)}`;
  }
  const after = [
    /<p class="coach-status[\s\S]*?<\/p>/,
    /<p class="quick-answer"[\s\S]*?<\/section>/,
    /<p class="direct-answer"[\s\S]*?<\/p>(\s*<p class="page-dates"[\s\S]*?<\/p>)?/,
    /<p class="(definition|hero-lead|lead)"[\s\S]*?<\/p>/,
  ];
  for (const re of after) {
    const m = re.exec(html);
    if (!m) continue;
    const at = m.index + m[0].length;
    return `${html.slice(0, at)}\n\n  ${topBlock(route, ask, fresh(), links)}${html.slice(at)}`;
  }
  throw new Error(`ASK_NO_PLACE: ${route} has no answer paragraph to follow`);
}

function placeEnd(html, route, ask, links) {
  let out = html.replace(END, '');
  let asides = [...out.matchAll(/<aside class="next-step[^"]*"[^>]*>[\s\S]*?<\/aside>/g)];
  if (!asides.length) {
    const action = /<p class="site-action">[\s\S]*?<\/p>/.exec(out);
    const open = '<aside class="next-step" data-apm-ask="end" aria-label="Get A Player Mode">\n    <h2>Get A Player Mode</h2>';
    if (action) {
      out = `${out.slice(0, action.index)}${open}\n    ${action[0]}\n  </aside>${out.slice(action.index + action[0].length)}`;
    } else {
      const at = [out.indexOf('<nav class="related"'), out.indexOf('<p class="byline"'), out.lastIndexOf('</main>')].find((i) => i >= 0);
      if (at === undefined) throw new Error(`ASK_NO_PLACE: ${route} has no end to put the ask in`);
      out = `${out.slice(0, at)}${open}\n  </aside>\n\n  ${out.slice(at)}`;
    }
    asides = [...out.matchAll(/<aside class="next-step[^"]*"[^>]*>[\s\S]*?<\/aside>/g)];
  }
  const aside = asides.at(-1);
  let block = aside[0];
  const first = new Set([...(TOP.exec(out)?.[0] ?? '').matchAll(CAMPAIGN)].map((m) => m[1]));
  block = block.replace(CAMPAIGN, (tag, c) => (first.has(c) ? `utm_campaign%3D${c}-end` : tag));
  const h2 = block.indexOf('</h2>');
  if (h2 < 0) throw new Error(`ASK_NO_PLACE: ${route} end block has no heading`);
  const lines = [`<p class="apm-ask-line">${esc(ask.line)}</p>`];
  // A block that already links the app keeps its own buttons and price.
  if (!block.includes(links.appStore || links.googlePlay)) {
    lines.push(storeRow(`${slugOf(route)}-end`, links));
  }
  // The end block always shows what it costs; a renewal sentence it already carries is not said twice.
  const renews = block.includes('Renews');
  const priced = ask.price === 'linked' ? block.includes('#pricing') : /\$\d/.test(block);
  if (!renews || !priced) {
    const price = priceOf(ask);
    lines.push(...(renews ? price.map((l) => l.replace(' Renews until you cancel; cancel any time in the app.', '')) : price));
  }
  block = `${block.slice(0, h2 + 5)}\n    <!--apm-ask:end-->\n    ${lines.join('\n    ')}\n    <!--/apm-ask:end-->${block.slice(h2 + 5)}`;
  if (!block.includes('data-apm-ask="end"')) block = block.replace(/^<aside class="([^"]*)"/, '<aside class="$1" data-apm-ask="end"');
  return `${out.slice(0, aside.index)}${block}${out.slice(aside.index + aside[0].length)}`;
}

/** The page with the ask after its answer and at its end. A skipped route is returned as it was. */
export function stampAsk(html, route, root = HERE) {
  if (askConfig(root).skip[route]) return html;
  const ask = askFor(route, html, root);
  const links = storeLinks(root);
  return placeEnd(placeTop(html, route, ask, links), route, ask, links);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const skip = askConfig(HERE).skip;
  const routes = Object.entries(askRoutes(HERE)).filter(([route]) => !skip[route]);
  if (!routes.length) { console.error('[ask-block] FAIL: ASK_NO_PAGES, no page was read'); process.exit(1); }
  const changed = [];
  for (const [route, file] of routes) {
    const before = fs.readFileSync(path.join(HERE, file), 'utf8');
    const after = stampAsk(before, route, HERE);
    if (after === before) continue;
    changed.push(file);
    if (!check) fs.writeFileSync(path.join(HERE, file), after);
  }
  if (check && changed.length) { console.error(`[ask-block] FAIL: out of date: ${changed.join(', ')}`); process.exit(1); }
  console.log(`[ask-block] OK: ${routes.length} pages read, ${changed.length} written`);
}
