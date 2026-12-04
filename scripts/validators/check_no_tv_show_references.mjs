#!/usr/bin/env node
// No TV-show references on any served file (owner ruling 4 Dec 2026: "drop the ref to billions and
// showtime etc ... and use the simpler line"; replaces her 8 Nov ruling that kept the Wendy Rhoades
// comparison). Walks every file Cloudflare Pages can publish (scripts/lib/published_surface.cjs, the
// list scripts/assemble_pages_output.js copies from, aplayermode/ included; pages the rescue table
// retires are checked too, so a retired page can never come back with a name), and fails on any of the names below,
// in page text, JSON-LD, meta tags, alt text, llms files, sitemaps or file names.
// A served page (html or txt) that names Cindy carries the exact fictional-character line.
//
// Usage: node scripts/validators/check_no_tv_show_references.mjs [--root <dir>] [--min <files>]
// Exit 1 on a hit, and on a walk that read fewer than --min text files (Rule 0: never a PASS on nothing).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname, relative } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { excluded } = require('../lib/published_surface.cjs');

const NAMES = /\b(billions|wendy|rhoades|showtime|paramount)\b/i;
const CINDY_LINE = 'Cindy Mercer is a fictional, AI-generated character. Any resemblance to any real person, or to any character in film or television, is coincidental.';
const PAGE = new Set(['.html', '.htm', '.txt']);
const TEXT = new Set(['.html', '.htm', '.txt', '.xml', '.json', '.js', '.mjs', '.css', '.webmanifest', '.svg', '']);

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const root = arg('--root', new URL('../../', import.meta.url).pathname);
const min = Number(arg('--min', '1000'));

const hits = [];
let read = 0;
function walk(dir, depth) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (depth === 0 && excluded(entry.name)) continue;
    const full = join(dir, entry.name);
    const rel = relative(root, full);
    if (NAMES.test(entry.name)) hits.push(`${rel}: file name`);
    if (entry.isDirectory()) { walk(full, depth + 1); continue; }
    if (!entry.isFile() || !TEXT.has(extname(entry.name).toLowerCase())) continue;
    if (statSync(full).size > 20 * 1024 * 1024) continue;
    read += 1;
    const body = readFileSync(full, 'utf8');
    if (PAGE.has(extname(entry.name).toLowerCase()) && body.includes('Cindy') && !body.includes(CINDY_LINE)) {
      hits.push(`${rel}: names Cindy without the fictional-character line`);
    }
    const lines = body.split('\n');
    lines.forEach((line, i) => {
      const m = line.match(NAMES);
      if (m) hits.push(`${rel}:${i + 1}: "${m[0]}" in …${line.slice(Math.max(0, m.index - 60), m.index + 60).trim()}…`);
    });
  }
}
walk(root, 0);

if (read < min) {
  console.error(`NAMED STOP [TOO_FEW_FILES]: read ${read} served text files, expected at least ${min}; the walk saw nothing to check`);
  process.exit(1);
}
if (hits.length) {
  console.error(`FAIL: ${hits.length} problem(s) on served files (Billions, Wendy, Rhoades, Showtime, Paramount are never named; a page naming Cindy carries the fictional-character line):`);
  for (const h of hits.slice(0, 40)) console.error('  ' + h);
  process.exit(1);
}
console.log(`PASS: 0 TV-show references in ${read} served text files`);
