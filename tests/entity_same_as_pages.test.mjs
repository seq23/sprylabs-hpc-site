// config/entity.json is the one list of Spry Labs and A Player Mode profiles (sameAs). The weekly
// Entity Backlink Watch promotes a profile into it and stops red until the published pages carry
// the same change (10 Dec 2026: Google Play was promoted). This test fails the PR when a page and
// the config disagree, so the watch's "make the same change on the pages" step cannot be skipped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const entity = JSON.parse(read('config/entity.json'));

function appSameAs(html) {
  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  const app = JSON.parse(ld[1])['@graph'].find((n) => n['@type'] === 'SoftwareApplication');
  return app.sameAs;
}

test('the aplayermode.com app node declares exactly the sameAs in config/entity.json', () => {
  const want = entity.sites['aplayermode.com'].sameAs;
  assert.ok(want.length > 0, 'config lists no A Player Mode profiles');
  assert.deepEqual(appSameAs(read('aplayermode/index.html')), want);
});

test('the Spry Labs entity home links every profile in config/entity.json', () => {
  const page = read('spry-labs.html');
  const all = [...entity.sameAs, ...Object.values(entity.sites).flatMap((s) => s.sameAs)];
  assert.ok(all.length > 0);
  for (const url of all) assert.ok(page.includes(`href="${url}"`), `spry-labs.html does not link ${url}`);
});
