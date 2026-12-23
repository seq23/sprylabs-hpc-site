// SISTER SITES GUARD (her ask 5 Dec 2026: "this should be treated as a sister site to aplayermode
// whatever we do for apm we should do fir it"). billionairehighperformancecoach.com (search-loop.config.json)
// and aplayermode.com (search-loop.aplayermode.config.json) are the two sites of the A Player Mode brand
// (~/Brains/a-player-mode.md, 23 Nov 2026). This fails the day aplayermode.com gets a Search Loop treatment
// that billionairehighperformancecoach.com lacks: a config key, a faster mode or day guard, a claim pattern,
// a seed list, a product key, a find setting, an engine pin or a secret its caller job passes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The only aplayermode.com keys BHPC may lack, each with why. Anything else APM has, BHPC must have.
export const SITE_ONLY = Object.freeze({
  menu_pages: 'BHPC needs no approval for menu pages (menu_pages_need_approval false), so it lists none',
  cap: 'each site sets its own publishing limit (aplayermode.com is held to 3 new pages a week); a LOWER daily limit on BHPC is still a gap below',
  cap_reason: 'the written reason for that limit; BHPC writes its own if it is ever limited',
});
const RANK = { off: 0, slow: 1, normal: 2 };
const PER_DAY_DEFAULT = 10; // search-loop src/defaults.mjs CAP_DEFAULTS.max_per_day

/** The caller job's `uses`, `engine_ref` and secret names, read from the workflow text. */
export function jobOf(workflow, name) {
  const lines = workflow.split('\n');
  const start = lines.findIndex((l) => l === `  ${name}:`);
  if (start < 0) return null;
  const body = [];
  for (const l of lines.slice(start + 1)) { if (/^ {2}\S/.test(l) || /^\S/.test(l)) break; body.push(l); }
  const text = body.join('\n');
  const sIdx = body.findIndex((l) => /^ {4}secrets:\s*$/.test(l));
  const secrets = sIdx < 0 ? [] : body.slice(sIdx + 1).map((l) => (l.match(/^ {6}([A-Z0-9_]+):/) || [])[1]).filter(Boolean);
  return { uses: (text.match(/^ {4}uses:\s*(\S+)/m) || [])[1] ?? null, engine_ref: (text.match(/^ {6}engine_ref:\s*(\S+)/m) || [])[1] ?? null, secrets };
}

/** Every Search Loop treatment aplayermode.com has and billionairehighperformancecoach.com lacks. */
export function sisterGaps(apm, bhpc, workflow) {
  const gaps = [];
  for (const k of Object.keys(apm)) if (!(k in bhpc) && !(k in SITE_ONLY)) gaps.push(`config key "${k}"`);
  // The one allowed lower mode: a recorded pause (off, with since, why and resume).
  const paused = bhpc.mode === 'off' && ['since', 'why', 'resume'].every((k) => bhpc.paused?.[k]);
  if (!paused && (RANK[bhpc.mode] ?? -1) < (RANK[apm.mode] ?? 0)) gaps.push(`mode ${bhpc.mode} below aplayermode.com's ${apm.mode}`);
  const perDay = (c) => c.cap?.max_per_day ?? PER_DAY_DEFAULT;
  if (perDay(bhpc) < perDay(apm)) gaps.push(`cap.max_per_day ${perDay(bhpc)} below aplayermode.com's ${perDay(apm)}`);
  if (bhpc.blitz?.off && (RANK[bhpc.blitz.off.mode] ?? -1) < (RANK[apm.mode] ?? 0)) gaps.push(`blitz off returns to ${bhpc.blitz.off.mode}, below aplayermode.com's ${apm.mode}`);
  for (const k of Object.keys(apm.find || {})) if (!(k in (bhpc.find || {}))) gaps.push(`find.${k}`);
  for (const k of Object.keys(apm.product || {})) if (!(k in (bhpc.product || {}))) gaps.push(`product.${k}`);
  for (const p of apm.gate?.banned_patterns || []) if (!(bhpc.gate?.banned_patterns || []).includes(p)) gaps.push(`gate.banned_patterns ${p}`);
  if ((apm.seeds || []).length && !(bhpc.seeds || []).length) gaps.push('seeds (none)');
  const a = jobOf(workflow, 'search-loop-aplayermode');
  const b = jobOf(workflow, 'search-loop');
  if (!a || !b) return [...gaps, `caller job missing (${!a ? 'search-loop-aplayermode' : 'search-loop'})`];
  if (!a.secrets.length) gaps.push('no secrets read for the aplayermode.com job (the guard would see nothing)');
  if (a.uses !== b.uses) gaps.push(`engine pin ${b.uses} differs from aplayermode.com's ${a.uses}`);
  if (a.engine_ref !== b.engine_ref) gaps.push(`engine_ref ${b.engine_ref} differs from aplayermode.com's ${a.engine_ref}`);
  for (const s of a.secrets) if (!b.secrets.includes(s)) gaps.push(`secret ${s}`);
  return gaps;
}

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const APM = read('search-loop.aplayermode.config.json');
const BHPC = read('search-loop.config.json');
const WF = fs.readFileSync('.github/workflows/search-loop.yml', 'utf8');

test('billionairehighperformancecoach.com has every Search Loop treatment aplayermode.com has', () => {
  assert.equal(APM.site, 'aplayermode.com');
  assert.equal(BHPC.site, 'billionairehighperformancecoach.com');
  assert.deepEqual(sisterGaps(APM, BHPC, WF), []);
});

test('the guard sees each kind of gap (it is never green on nothing)', () => {
  const job = jobOf(WF, 'search-loop-aplayermode');
  assert.ok(job.secrets.length >= 8 && job.uses && job.engine_ref, JSON.stringify(job));
  const without = (o, k) => Object.fromEntries(Object.entries(o).filter(([x]) => x !== k));
  const cases = [
    [{ ...APM, new_treatment: true }, BHPC, WF, 'config key "new_treatment"'],
    [APM, { ...BHPC, mode: 'slow' }, WF, 'mode slow below'],
    [APM, { ...without(BHPC, 'paused'), mode: 'off' }, WF, 'mode off below'],
    [APM, { ...BHPC, cap: { ...BHPC.cap, max_per_day: 0 } }, WF, 'cap.max_per_day 0'],
    [APM, { ...BHPC, blitz: { ...BHPC.blitz, off: { ...BHPC.blitz.off, mode: 'slow' } } }, WF, 'blitz off returns to slow'],
    [APM, { ...BHPC, seeds: [] }, WF, 'seeds (none)'],
    [APM, { ...BHPC, gate: { ...BHPC.gate, banned_patterns: [] } }, WF, 'gate.banned_patterns'],
    [APM, { ...BHPC, product: without(BHPC.product, 'sources') }, WF, 'product.sources'],
    [APM, { ...BHPC, find: {} }, WF, 'find.exclude_words'],
    [APM, without(BHPC, 'author'), WF, 'config key "author"'],
    [APM, BHPC, WF.replace(/(\n {2}search-loop:[\s\S]*?) {6}BRAVE_SEARCH_API_KEY:[^\n]*\n/, '$1'), 'secret BRAVE_SEARCH_API_KEY'],
    [APM, BHPC, WF.replace(/(\n {2}search-loop:\n {4}uses: \S+)@\S+/, '$1@v1.0.0'), 'engine pin'],
  ];
  for (const [a, b, w, want] of cases) assert.ok(sisterGaps(a, b, w).some((g) => g.includes(want)), `missed: ${want}`);
});
