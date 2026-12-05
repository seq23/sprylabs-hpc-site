// The zero-paid-llm guard lets OPENROUTER_API_KEY reach a scheduled job only through the
// shared search-loop engine. It must accept the engine at @v1 or pinned to a full commit sha of
// seq23/search-loop's own workflow (boss-os #574 pins callers that way), and refuse any other
// repo, path or a branch name. Each case runs the real validator on a copy of this repo's files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const WF = '.github/workflows/search-loop.yml';
const SHA = '56a1b11eb0262dd00dd4c379db7ff45dfebde4b6';
const USES = /^(\s+uses:\s*)seq23\/search-loop\/\.github\/workflows\/search-loop\.yml@\S+\s*$/gm;
const APM_CONFIG = 'search-loop.aplayermode.config.json';

// usesRef swaps every job's engine line; { only: n } swaps only the n-th (0-based); apmConfig edits
// the aplayermode.com config the second job runs.
function run(usesRef, { only = null, apmConfig = null, json = {}, wfEdit = (t) => t } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zpl-'));
  for (const p of ['config', 'scripts', '.github', 'package.json', 'search-loop.config.json', APM_CONFIG]) fs.cpSync(path.join(ROOT, p), path.join(dir, p), { recursive: true });
  const wf = fs.readFileSync(path.join(dir, WF), 'utf8');
  assert.equal(wf.match(USES)?.length, 2, 'the caller has two engine uses: lines (BHPC and aplayermode.com)');
  assert.match(wf, /^\s+OPENROUTER_API_KEY: \$\{\{ secrets\.OPENROUTER_API_KEY \}\}/m, 'the caller passes the OpenRouter key by name');
  let n = -1;
  fs.writeFileSync(path.join(dir, WF), wfEdit(usesRef === null ? wf : wf.replace(USES, (m, pre) => { n += 1; return only === null || only === n ? `${pre}${usesRef}` : m; })));
  if (apmConfig) fs.writeFileSync(path.join(dir, APM_CONFIG), JSON.stringify(apmConfig(JSON.parse(fs.readFileSync(path.join(dir, APM_CONFIG), 'utf8')))));
  for (const [file, edit] of Object.entries(json)) fs.writeFileSync(path.join(dir, file), JSON.stringify(edit(JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')))));
  const r = spawnSync(process.execPath, [path.join(dir, 'scripts/validators/validate_zero_paid_llm.mjs')], { cwd: dir, encoding: 'utf8' });
  fs.rmSync(dir, { recursive: true, force: true });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}
const exposed = /scheduled workflow exposes a model-provider secret/;

test('engine pinned to a full commit sha of seq23/search-loop passes', () => {
  const r = run(`seq23/search-loop/.github/workflows/search-loop.yml@${SHA}`);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /\[validate:zero-paid-llm\] PASS/);
});
test('engine at @v1 still passes', () => {
  assert.equal(run('seq23/search-loop/.github/workflows/search-loop.yml@v1').code, 0);
});
const ENGINE = 'seq23/search-loop/.github/workflows/search-loop.yml';
test('this repo as it is: both jobs at the exact release v1.18.0 with engine_ref v1.18.0 passes', () => {
  const wf = fs.readFileSync(path.join(ROOT, WF), 'utf8');
  assert.equal(wf.match(new RegExp(`${ENGINE.replace(/[./]/g, '\\$&')}@v1\\.18\\.0\\s*$`, 'gm'))?.length, 2);
  assert.equal(wf.match(/^\s+engine_ref: v1\.18\.0\s*$/gm)?.length, 2);
  const r = run(null);
  assert.equal(r.code, 0, r.out);
});
test('a release older than the model-plan reader (v1.17.2) or a short tag (v1.18) fails', () => {
  for (const ref of ['v1.17.2', 'v1.18', 'v2.0.0']) {
    const r = run(`${ENGINE}@${ref}`, { wfEdit: (t) => t.replace(/engine_ref: v1\.18\.0/g, `engine_ref: ${ref}`) });
    assert.equal(r.code, 1, ref); assert.match(r.out, exposed, ref);
  }
});
test('a pinned release with a floating engine_ref: v1 fails', () => {
  const r = run(null, { wfEdit: (t) => t.replace(/engine_ref: v1\.18\.0/, 'engine_ref: v1') });
  assert.equal(r.code, 1); assert.match(r.out, exposed);
});
test('two jobs pinned to two different releases fail', () => {
  const r = run(`${ENGINE}@v1.19.1`, { only: 1, wfEdit: (t) => { let k = 0; return t.replace(/engine_ref: v1\.18\.0/g, (m) => (k++ === 1 ? 'engine_ref: v1.19.1' : m)); } });
  assert.equal(r.code, 1); assert.match(r.out, exposed);
});
test('the same sha in another repo fails', () => {
  const r = run(`seq23/other-loop/.github/workflows/search-loop.yml@${SHA}`);
  assert.equal(r.code, 1); assert.match(r.out, exposed);
});
test('another workflow path in seq23/search-loop fails', () => {
  const r = run(`seq23/search-loop/.github/workflows/other.yml@${SHA}`);
  assert.equal(r.code, 1); assert.match(r.out, exposed);
});
test('a branch name or a short sha fails', () => {
  for (const ref of ['main', SHA.slice(0, 12), `${SHA}0`]) {
    const r = run(`seq23/search-loop/.github/workflows/search-loop.yml@${ref}`);
    assert.equal(r.code, 1, ref); assert.match(r.out, exposed, ref);
  }
});
test('one job on another repo fails even when the other job is the pinned engine', () => {
  const r = run(`seq23/other-loop/.github/workflows/search-loop.yml@${SHA}`, { only: 1 });
  assert.equal(r.code, 1); assert.match(r.out, exposed);
});
test('the aplayermode.com config may not point the engine at a model list of its own', () => {
  assert.equal(run(null).code, 0, 'as committed');
  for (const edit of [(c) => ({ ...c, llm: { routing_file: 'config/llm_routing.json' } }), (c) => ({ ...c, llm: { routing_file: 'config/paid.json' } })]) {
    const r = run(null, { apmConfig: edit });
    assert.equal(r.code, 1, r.out); assert.match(r.out, exposed);
  }
});

// The model plan (boss-os chains.json) is the only model list: one coming back here fails.
test('a model list in config/llm_routing.json fails the guard', () => {
  for (const key of ['free_models', 'models']) {
    const r = run(null, { json: { 'config/llm_routing.json': (c) => ({ ...c, [key]: [{ id: 'vendor/model:free', pricing: { prompt: '0', completion: '0' } }] }) } });
    assert.equal(r.code, 1, r.out); assert.match(r.out, new RegExp(`carries "${key}"`));
  }
});
test('the free reader dependency must be search-loop v1.18.0 or later', () => {
  for (const dep of ['github:seq23/search-loop#v1.17.2', 'github:other/search-loop#v1.18.0', undefined]) {
    const r = run(null, { json: { 'package.json': (p) => ({ ...p, dependencies: { ...p.dependencies, 'search-loop': dep } }) } });
    assert.equal(r.code, 1, `${dep}: ${r.out}`); assert.match(r.out, /dependency search-loop must be/);
  }
});
test('a router that names its own model id fails the guard', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zpl-router-'));
  for (const p of ['config', 'scripts', '.github', 'package.json', 'search-loop.config.json', APM_CONFIG]) fs.cpSync(path.join(ROOT, p), path.join(dir, p), { recursive: true });
  const router = path.join(dir, 'scripts/lib/free_llm_router.mjs');
  fs.appendFileSync(router, "\nexport const FALLBACK = ['vendor/model-a:free'];\n");
  const r = spawnSync(process.execPath, [path.join(dir, 'scripts/validators/validate_zero_paid_llm.mjs')], { cwd: dir, encoding: 'utf8' });
  fs.rmSync(dir, { recursive: true, force: true });
  assert.equal(r.status, 1, `${r.stdout}${r.stderr}`); assert.match(r.stderr, /names a chat endpoint or a model id of its own/);
});
