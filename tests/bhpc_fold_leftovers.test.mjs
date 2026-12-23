// 23 Dec 2026: what the 22 Dec redirects left behind. Lists stop naming moved pages, the four kept
// answers have a link in, topic pages state the number they list, and /agency/ speaks plainly.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { canonicalHostResponse } from '../functions/_lib/canonical_host.js';
import { consolidationResponse } from '../functions/_lib/host_consolidation.js';
import { spryRescueResponse } from '../functions/_lib/spry_rescue.js';
import { routeOwnerResponse } from '../functions/_lib/route_owner_host.js';

const read = (f) => fs.readFileSync(f, 'utf8');
const json = (f) => JSON.parse(read(f));
const redirects = (url) => [canonicalHostResponse, consolidationResponse, spryRescueResponse, routeOwnerResponse]
  .some((fn) => fn(new Request(url)));

test('no discovery list names an address that redirects', () => {
  const lists = {
    'answers.json': json('answers.json').items.map((i) => i.url),
    'public_route_manifest.json': json('data/routes/public_route_manifest.json').routes.map((r) => r.canonical_url),
    'citable_pages.json': json('data/citation/citable_pages.json').pages.filter((p) => p.status === 'ACTIVE').map((p) => p.canonical_url),
  };
  for (const [name, urls] of Object.entries(lists)) {
    assert.ok(urls.length, `${name} is empty`);
    assert.deepEqual(urls.filter(redirects).slice(0, 3), [], name);
  }
});

test('the four kept answers that lost their links are linked again', () => {
  for (const [from, to] of [
    ['questions/overwhelmed-cognitive-load/index.html', 'answers/phase4/how-can-i-create-a-daily-operating-system-to-reduce-decision-fatigue'],
    ['how-to-use-ai-for-prioritization.html', 'answers/phase4/how-can-i-install-an-execution-system-to-protect-one-priority'],
    ['how-to-recover-after-missing-a-day.html', 'answers/phase4/how-can-i-set-up-ai-support-to-restart-without-catch-up-work'],
    ['glossary/arbitration-engine/index.html', 'glossary/phase4/arbitration-engine-for-task-sequencing'],
  ]) {
    assert.ok(read(from).includes(`href="/${to}"`), from);
    assert.ok(fs.existsSync(`${to}.html`), to);
  }
});

test('each topic page states the number of pages its own data lists', () => {
  for (const dir of ['methods/topics/consistency-and-habits', 'methods/topics/daily-planning-and-routines', 'vs/topics/ai-coaching-and-alternatives',
    'vs/topics/ai-coaching-and-alternatives-2', 'vs/topics/ai-coaching-and-alternatives-3', 'vs/topics/chatgpt-prompts-and-setup']) {
    const html = read(`${dir}/index.html`);
    const listed = html.match(/"numberOfItems":(\d+)/)[1];
    const stated = [...new Set([...html.matchAll(/\b(\d+) pages/g)].map((m) => m[1]))];
    assert.deepEqual(stated, [listed], dir);
  }
});

test('/agency/ stays up, prints no internal codes and links each page where it answers', () => {
  const html = read('agency/index.html');
  const visible = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ');
  assert.equal(redirects('https://spryexecutiveos.com/agency/'), false);
  assert.match(html, /<meta name="robots" content="noindex/);
  assert.deepEqual(visible.match(/\b[A-Za-z]+_[A-Za-z_]+\b/g), null);
  assert.deepEqual(visible.match(/\b(DEGRADED|UNAVAILABLE|APPLIED|SUPERSEDED)\b/g), null);
  const links = [...html.matchAll(/<td><a href="([^"]+)">([^<]*)<\/a>/g)];
  assert.ok(links.length, 'no page links left in the tables');
  for (const [, href, shown] of links) {
    assert.equal(redirects(href), false, href);
    assert.equal(shown, new URL(href).pathname);
  }
});
