// The protected download page changes only on purpose: its published bytes are pinned, and the weekly
// search check (boss-os) compares the live page with the same pin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { stamp } = createRequire(import.meta.url)('../scripts/lib/refund_words.cjs');
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('the protected download page is the one that was pinned', () => {
  const pin = JSON.parse(read('data/page_contracts/bhpc_download_pin.json'));
  const sha = createHash('sha256').update(stamp(read(pin.page), pin.page)).digest('hex');
  assert.equal(sha, pin.sha256, `${pin.page} (as published) changed. It is the page behind the only verified sales: if the change is deliberate and only about this page, set sha256 to ${sha} and say what changed in data/page_contracts/bhpc_download_pin.json; otherwise undo it.`);
});
