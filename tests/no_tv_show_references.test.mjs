// The served-file guard for her 4 Dec 2026 ruling: no Billions / Wendy Rhoades / Showtime / Paramount
// on any served file, and the fictional-character line wherever Cindy is named.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const CHECK = new URL('../scripts/validators/check_no_tv_show_references.mjs', import.meta.url).pathname;
const CINDY_LINE = 'Cindy Mercer is a fictional, AI-generated character. Any resemblance to any real person, or to any character in film or television, is coincidental.';
const run = (args) => spawnSync(process.execPath, [CHECK, ...args], { encoding: 'utf8' });

function site(files) {
  const root = mkdtempSync(join(tmpdir(), 'tvref-'));
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(join(root, rel, '..'), { recursive: true });
    writeFileSync(join(root, rel), body);
  }
  return root;
}
const clean = { 'index.html': '<h1>Plan your day</h1>', 'aplayermode/index.html': `<p>Cindy Mercer</p><p>${CINDY_LINE}</p>` };

test('the real repository passes: no names on any served file, the Cindy line where she appears', () => {
  const r = run([]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /PASS: 0 TV-show references in \d{4,} served text files/);
});

test('a clean site passes', () => {
  const root = site(clean);
  try { assert.equal(run(['--root', root, '--min', '2']).status, 0); } finally { rmSync(root, { recursive: true }); }
});

for (const [where, rel, body] of [
  ['page text', 'faq.html', '<p>Is this affiliated with Billions?</p>'],
  ['lower case', 'legal.html', '<p>not sponsored by showtime</p>'],
  ['JSON-LD', 'a/index.html', '<script type="application/ld+json">{"name":"Wendy Rhoades style"}</script>'],
  ['meta description', 'b.html', '<meta name="description" content="A Rhoades-style coach">'],
  ['alt text', 'c.html', '<img alt="Paramount logo" src="x.png">'],
  ['llms file', 'aplayermode/llms.txt', '- Think Wendy from the show'],
  ['served JSON', 'atlas.json', '{"q":"a Wendy Rhoades coach"}'],
  ['sitemap', 'sitemap.xml', '<loc>https://x.com/answers/wendy-rhoades-style-coaching</loc>'],
]) {
  test(`fails on a name in ${where}`, () => {
    const root = site({ ...clean, [rel]: body });
    try {
      const r = run(['--root', root, '--min', '2']);
      assert.equal(r.status, 1);
      assert.match(r.stderr, new RegExp(rel.replace('.', '\\.')));
    } finally { rmSync(root, { recursive: true }); }
  });
}

test('fails on a name in a served file name', () => {
  const root = site({ ...clean, 'answers/wendy-rhoades-style-coaching.png': 'x' });
  try { assert.equal(run(['--root', root, '--min', '2']).status, 1); } finally { rmSync(root, { recursive: true }); }
});

test('fails when a page names Cindy without the fictional-character line', () => {
  const root = site({ ...clean, 'aplayermode/pages/ai-coach.html': '<p>Cindy Mercer is included in Autopilot.</p>' });
  try {
    const r = run(['--root', root, '--min', '2']);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /ai-coach\.html: names Cindy without the fictional-character line/);
  } finally { rmSync(root, { recursive: true }); }
});

test('files Pages never publishes (data/, reports/) are not served, so they are not checked', () => {
  const root = site({ ...clean, 'data/old.json': '{"url":"/answers/wendy-rhoades-style-coaching"}', 'reports/x/trace.json': 'Billions' });
  try { assert.equal(run(['--root', root, '--min', '2']).status, 0); } finally { rmSync(root, { recursive: true }); }
});

test('a walk that reads too few files is a named stop, never a pass', () => {
  const root = site({});
  try {
    const r = run(['--root', root, '--min', '1']);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /NAMED STOP \[TOO_FEW_FILES\]/);
  } finally { rmSync(root, { recursive: true }); }
});
