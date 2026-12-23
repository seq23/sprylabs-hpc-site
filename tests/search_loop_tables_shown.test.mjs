// A comparison table a page's draft holds must be on the published page. Pages are hand-edited and
// re-rendered from their drafts; either way, losing the table is what the weekly search check
// reported (d2, 23 Dec 2026), and a draft without it would drop it on the next re-render.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const books = fs.readdirSync('data').filter((d) => d.startsWith('search-loop-') && fs.existsSync(path.join('data', d, 'pages.json')));

const tables = books.flatMap((book) => JSON.parse(fs.readFileSync(path.join('data', book, 'pages.json'), 'utf8')).pages
  .filter((p) => p.rel && fs.existsSync(p.rel) && fs.existsSync(path.join('data', book, 'drafts', `${p.slug}.json`)))
  .flatMap((p) => JSON.parse(fs.readFileSync(path.join('data', book, 'drafts', `${p.slug}.json`), 'utf8')).sections
    .filter((s) => s.table)
    .map((s) => ({ rel: p.rel, heading: s.heading, table: s.table }))));

test('every table a draft holds is on its published page', () => {
  assert.ok(tables.some((t) => t.rel.includes('life-operating-system-notion-template')), 'the Notion template comparison table is missing from its draft');
  for (const { rel, heading, table } of tables) {
    const html = fs.readFileSync(rel, 'utf8');
    for (const cell of [...table.columns, ...table.rows.flat()]) {
      assert.ok(html.includes(`>${esc(cell)}</t`), `${rel}: "${heading}" lost the table cell "${cell}"`);
    }
  }
});
