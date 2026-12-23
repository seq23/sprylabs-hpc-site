// 22 Dec 2026, search recovery: 42 phase4 pages with no Search Console views in 100 days each 301 to
// the closest useful page. Seven of the 49 had a view under their .html address and stay.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { consolidationRedirect } from '../functions/_lib/host_consolidation.js';
import { FOLDED_ROUTES } from '../functions/_lib/fold_table.js';
import { EXCLUDE } from '../scripts/lib/published_surface.cjs';

const ORIGIN = 'https://billionairehighperformancecoach.com';
const all = JSON.parse(fs.readFileSync('data/content/manual_redirects.json', 'utf8')).redirects;
const moved = all.filter((r) => r.reason?.startsWith('Folded 2026-12-22:'));
const routeOf = (r) => '/' + r.source_path.replace(/(\/index)?\.html$/, '');
const movedRoutes = moved.map(routeOf);
// Older redirects that had followed a moved page, now pointed at the page for their own subject.
const retargeted = all.filter((r) => r.reason?.includes('Retargeted 2026-12-22'));
const sitemap = fs.readFileSync('sitemap-bhpc.xml', 'utf8');
const KEPT = [
  '/answers/phase4/how-can-i-create-a-daily-operating-system-to-reduce-decision-fatigue',
  '/answers/phase4/how-can-i-install-an-execution-system-to-protect-one-priority',
  '/answers/phase4/how-can-i-set-up-ai-support-to-restart-without-catch-up-work',
  '/answers/phase4/how-can-i-turn-ai-into-a-structure-to-stay-accountable-without-shame',
  '/glossary/phase4/arbitration-engine-for-task-sequencing',
  '/glossary/phase4/minimum-viable-day-for-system-drift',
  '/methods/phase4/minimum-viable-day-protocol-for-needing-a-lower-friction-plan',
];
// The file Pages serves a path from, or undefined.
const fileFor = (pathname) => (pathname.endsWith('/') ? [`.${pathname}index.html`] : [`.${pathname}.html`, `.${pathname}/index.html`])
  .find((f) => fs.existsSync(f));
const staticSources = new Set(fs.readFileSync('_redirects', 'utf8').split('\n')
  .filter((l) => l.trim() && !l.startsWith('#')).map((l) => l.trim().split(/\s+/)[0].replace(/\.html$/, '')));

test('the 42 moved pages answer every spelling with one 301 to their target, on both hosts', () => {
  assert.equal(moved.length, 42);
  for (const [i, entry] of moved.entries()) {
    const route = movedRoutes[i];
    const want = new URL(entry.target, ORIGIN).href;
    for (const host of ['billionairehighperformancecoach.com', 'spryexecutiveos.com']) {
      for (const form of [route, `${route}/`, `${route}.html`]) {
        assert.equal(consolidationRedirect(`https://${host}${form}`), want, `${host}${form}`);
      }
    }
  }
});

test('every target is one hop: a live, indexable, self-canonical page that redirects nowhere', () => {
  assert.ok(retargeted.length > 0, 'no retargeted row read');
  for (const { target } of [...moved, ...retargeted]) {
    const url = new URL(target, ORIGIN);
    const file = fileFor(url.pathname);
    assert.ok(file, `${target}: no page`);
    assert.equal(consolidationRedirect(url.href), null, `${target}: is itself redirected`);
    assert.ok(!staticSources.has(url.pathname), `${target}: is a _redirects source`);
    const html = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(html, /<meta[^>]+name="robots"[^>]+noindex/i, `${target}: noindex`);
    const tag = html.match(/<link\b[^>]*rel="canonical"[^>]*>/i)?.[0];
    const canonical = tag?.match(/href="([^"]+)"/i)?.[1];
    assert.equal(canonical?.replace(/\.html$/, ''), url.href, `${target}: canonical`);
    assert.ok(sitemap.includes(`<loc>${url.href}</loc>`), `${target}: not in the sitemap`);
  }
});

test('no folded or static redirect still points at a moved page', () => {
  const gone = new Set(movedRoutes);
  const key = (value) => new URL(value, ORIGIN).pathname.replace(/(\.html|\/)$/, '');
  for (const [from, to] of FOLDED_ROUTES) assert.ok(!gone.has(key(to)), `${from} -> ${to} is a chain`);
  for (const line of fs.readFileSync('_redirects', 'utf8').split('\n')) {
    const to = line.trim().split(/\s+/)[1];
    if (to && !line.startsWith('#')) assert.ok(!gone.has(key(to)), `${line} is a chain`);
  }
});

test('the sitemap and every page Google is told about hold no link to a moved page', () => {
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  assert.ok(locs.length > 400, `sitemap read ${locs.length} addresses`);
  const gone = new Set(movedRoutes);
  const offences = [];
  let links = 0;
  for (const pathname of locs) {
    assert.ok(!gone.has(pathname.replace(/(\.html|\/)$/, '')), `${pathname} is moved and still in the sitemap`);
    const file = pathname === '/' ? './index.html' : fileFor(pathname);
    if (!file) continue;
    for (const [, href] of fs.readFileSync(file, 'utf8').matchAll(/href="([^"#?]+)/g)) {
      const url = new URL(href, ORIGIN + pathname);
      links += 1;
      if (gone.has(url.pathname.replace(/(\.html|\/)$/, ''))) offences.push(`${file} -> ${href}`);
    }
  }
  assert.ok(links > 1000, `read ${links} links`);
  assert.deepEqual(offences, []);
});

test('the 42 moved pages are kept, out of the published build', () => {
  for (const [i, entry] of moved.entries()) {
    assert.ok(fs.existsSync(`data/retired_pages/${entry.source_path}`), `${entry.source_path}: page not kept`);
    assert.equal(fileFor(movedRoutes[i]), undefined, `${movedRoutes[i]}: still served`);
  }
  assert.ok(EXCLUDE.has('data'), 'data/ would be published');
});

test('no listed page, hidden page data or llms file still prints a moved address', () => {
  const files = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => new URL(m[1]).pathname)
    .map((p) => (p === '/' ? './index.html' : fileFor(p)))
    .filter(Boolean);
  assert.ok(files.length > 400, `read ${files.length} pages`);
  const moved_address = new RegExp(`(?:${movedRoutes.join('|')})(?![a-z0-9-])`);
  const offences = [...files, 'llms.txt', 'llms-full.txt']
    .map((f) => [f, fs.readFileSync(f, 'utf8').match(moved_address)?.[0]])
    .filter(([, hit]) => hit);
  assert.deepEqual(offences, []);
});

test('an older redirect answers with the page for its own subject', () => {
  const lands = (route) => consolidationRedirect(ORIGIN + route);
  assert.equal(
    lands('/use-cases/phase4/a-player-mode-for-a-builder-who-is-closing-a-chaotic-week'),
    `${ORIGIN}/how-to-run-a-weekly-review-with-ai`,
  );
  assert.equal(
    lands('/vs/phase4/billionaire-high-performance-coach-vs-bullet-journal-for-private-journaling-boundaries'),
    `${ORIGIN}/vs/bullet-journal/`,
  );
  for (const entry of retargeted) {
    assert.equal(lands(routeOf(entry)), new URL(entry.target, ORIGIN).href, entry.source_path);
  }
});

test('pages with a view stay, and the slash rule shadows no live folder', () => {
  for (const route of KEPT) {
    assert.ok(fileFor(route), `${route}: no page`);
    assert.equal(consolidationRedirect(ORIGIN + route), null, `${route} has a view and must not be moved`);
    assert.ok(sitemap.includes(`<loc>${ORIGIN}${route}`), `${route} left the sitemap`);
  }
  for (const k of FOLDED_ROUTES.keys()) {
    if (!k.endsWith('/') && !FOLDED_ROUTES.has(`${k}/`)) assert.ok(!fs.existsSync(`.${k}/index.html`), `${k}/ is a live page the slash rule would move`);
  }
});
