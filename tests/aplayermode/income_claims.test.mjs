/**
 * aplayermode.com makes no income or health promise (risk R-ADV-05, R-ADV-06): every public
 * page under aplayermode/ and every queued Pinterest pin. Same rule as the app's store-listing
 * check (aplayer-mode apps/mobile/test/store-listing.test.mjs). Run: node --test tests/aplayermode/
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'aplayermode');
export const PROMISE = /\$\s?\d+(\.\d+)?\s?k\b|\b(make|earn|making|earning) \$\s?\d|six[- ]figure|seven[- ]figure|lose \d+ ?(lb|lbs|kg|pounds)|guarantee(d|s)? (results|weight|income|earnings)/i;

const text = (html) => html.replace(/<script[\s\S]*?<\/script[^>]*>|<style[\s\S]*?<\/style[^>]*>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ');
function pages(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'vendor') pages(p, out); } else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}
export function promisesIn(str) { const m = str.match(PROMISE); return m ? m[0] : null; }

test('no aplayermode.com page or queued pin promises income or weight loss', () => {
  const files = pages(ROOT);
  assert.ok(files.length >= 10, `read only ${files.length} pages under aplayermode/`);
  const hits = [];
  for (const f of files) { const h = promisesIn(text(fs.readFileSync(f, 'utf8'))); if (h) hits.push(`${path.relative(ROOT, f)}: "${h}"`); }
  const queue = path.join(ROOT, 'data', 'pinterest', 'queue.json');
  if (fs.existsSync(queue)) { const h = promisesIn(fs.readFileSync(queue, 'utf8')); if (h) hits.push(`data/pinterest/queue.json: "${h}"`); }
  assert.deepEqual(hits, []);
});

test('the check catches an income promise and passes a plain price (negative proof)', () => {
  assert.ok(promisesIn(text('<p>Make $10K/month with your coach</p>')));
  assert.ok(promisesIn('Founders earn $5,000 more'));
  assert.ok(promisesIn('Guaranteed results in 30 days'));
  assert.equal(promisesIn('Founding 100 from $9.99/mo. Cancel any time.'), null);
});
