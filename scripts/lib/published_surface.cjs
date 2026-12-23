'use strict';
/**
 * Which top-level repository entries are NOT part of the published Pages surface.
 * The one list: scripts/assemble_pages_output.js copies everything else, and
 * validators that read "every published page" (validate_product_offers.mjs)
 * walk the same set rather than keeping their own.
 */
const fs = require('fs');
const path = require('path');

const EXCLUDE = new Set([
  '.pages-output', 'dist', 'node_modules', '.git', '.github', '.gitignore',
  '.nvmrc', '.build', '.validation-cache', '.validation-runtime',
  'scripts', 'data', 'reports', 'artifacts', 'docs', 'tests', 'fixtures',
  'config', 'content', 'functions', 'seo', 'LICENSES',
  // workers/ holds the aplayermode.com Worker source; it deploys on its own.
  'workers',
  // templates/ holds the raw Mustache sources the generators render FROM. They
  // are not pages, but the root deploy published them anyway, so
  // https://spryexecutiveos.com/templates/answer_page and eleven siblings
  // answered 200 on both hostnames - each one an unrendered template carrying
  // `href="{{canonical}}"`, which resolves to /templates/{{canonical}} and 404s,
  // plus hard links to every other template that kept the island crawlable.
  // Ahrefs Site Audit, 3 September 2026, reported this as the whole of the
  // Spryexecutiveos error budget: "Page has links to broken page: 3",
  // "4XX page: 2", "404 page: 2" against Errors 7.
  'templates',
  'package.json', 'package-lock.json', 'requirements-validation.txt',
  'playwright.config.mjs', 'wrangler.toml',
  'distribution.config.json', 'distribution.config.example.json',
]);
// Repo contracts and docs at the root: _repo_*.json, _validation_*.json and
// every top-level markdown file.
function excluded(name) {
  return EXCLUDE.has(name)
    || /^_(repo|validation|artifact|baseline)[-_]/.test(name)
    || name.endsWith('.md');
}

// Pages written but not yet cleared to publish. Only a Cloudflare preview branch ships them;
// production, CI and a local build (no branch name) drop them. Publishing = take the name off.
const DRAFT_DIRS = [
  // Names BetterUp: waits for a dated screenshot of BetterUp's own FAQ (panel, 22 Dec 2026).
  'betterup-individual-coaching-ending',
];
function withholdDrafts(outDir, env) {
  const branch = env.CF_PAGES_BRANCH;
  if (branch && branch !== 'main') return [];
  for (const name of DRAFT_DIRS) fs.rmSync(path.join(outDir, name), { recursive: true, force: true });
  return DRAFT_DIRS;
}

// Pages retired onto another page by _redirects: the source stays in the repo, no build ships it
// (a shipped copy would answer at /<dir>/index.html with a second hop).
const RETIRED_DIRS = ['vs/betterup'];
function withholdRetired(outDir) {
  for (const name of RETIRED_DIRS) fs.rmSync(path.join(outDir, name), { recursive: true, force: true });
}

module.exports = { EXCLUDE, excluded, DRAFT_DIRS, withholdDrafts, RETIRED_DIRS, withholdRetired };
