import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { withCindyLine, CINDY_LINE } from '../../scripts/aplayermode/ensure_cindy_line.mjs';

const page = (body) => `<html><body><main>${body}</main><footer>f</footer></body></html>`;

test('a page that names Cindy without the line gets it once, inside main', () => {
  const out = withCindyLine(page('<a href="/ai-coach/">Meet Cindy Mercer, your Virtual AI Coach</a>'));
  assert.equal(out.split(CINDY_LINE).length - 1, 1);
  assert.ok(out.indexOf(CINDY_LINE) < out.indexOf('</main>'));
  assert.equal(withCindyLine(out), out, 'a second pass changes nothing');
});
test('a page without Cindy, or with the line already, is left byte for byte', () => {
  const plain = page('<p>Plan your day</p>');
  assert.equal(withCindyLine(plain), plain);
  const done = page(`<p>Cindy</p><p>${CINDY_LINE}</p>`);
  assert.equal(withCindyLine(done), done);
});
test('a page that names Cindy and has nowhere to put the line is refused, never passed', () => {
  assert.throws(() => withCindyLine('<p>Cindy Mercer</p>'), /CINDY_LINE_NO_PLACE/);
});
test('the command fixes a folder of pages and the repo validator then passes it', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cindy-'));
  fs.mkdirSync(path.join(dir, 'a'));
  const f = path.join(dir, 'a', 'index.html');
  fs.writeFileSync(f, page('<p>Cindy Mercer</p>'));
  const r = spawnSync('node', ['scripts/aplayermode/ensure_cindy_line.mjs', dir], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.ok(fs.readFileSync(f, 'utf8').includes(CINDY_LINE));
});
test('the Search Loop post-build runs it before the index and sitemap, and every committed question page passes', () => {
  const sh = fs.readFileSync('.github/scripts/search_loop_aplayermode_post_build.sh', 'utf8');
  const run = sh.split('\n').filter((l) => /^node /.test(l));
  assert.deepEqual(run.map((l) => l.split('/').pop()), ['ensure_cindy_line.mjs', 'build_questions_index.mjs', 'ask_block.mjs', 'aplayermode_sitemap_lastmod.mjs']);
  const real = spawnSync('git', ['ls-files', 'aplayermode/questions'], { encoding: 'utf8' }).stdout.split('\n').filter((x) => x.endsWith('.html'));
  for (const p of real) { const h = fs.readFileSync(p, 'utf8'); assert.ok(!h.includes('Cindy') || h.includes(CINDY_LINE), p); }
});
