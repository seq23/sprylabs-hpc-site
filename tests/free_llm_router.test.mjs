// The free router is a thin call to the shared reader (search-loop/free-reader), which walks
// the model plan (boss-os chains.json). Every case runs the REAL reader with a stub plan and a
// stub network: named stops pass through, a cost or an off-plan model throws, a model list in
// this repo is refused, and the citation probe (the router's one caller) is run end to end.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resetFreeReader } from 'search-loop/free-reader';
import { freeChat, checkPlan, checkRouting, loadRouting, keyInfo, PaidCostError, PLAN_KIND } from '../scripts/lib/free_llm_router.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FREE = ['vendor/model-a:free', 'vendor/model-b:free'];
// Only kind 3 exists, so a router that asks another kind ends in UNKNOWN_KIND.
const PLAN = () => ({
  version: 1, cooldownMinutes: 30, geminiKeyPool: ['GEMINI_API_KEY'],
  lanes: { openrouter_free: { pay: 'free' }, gemini_free: { pay: 'free' }, claude_api: { pay: 'capped' } },
  models: { gemini_free: ['gemini-test'], openrouter_free: FREE, workers_ai: '@cf/test/model' },
  kinds: { 3: { name: 'reading', order: [{ lane: 'openrouter_free' }, { lane: 'claude_api' }] } },
});
const res = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const answer = (model, cost = 0) => res(200, { model, usage: { cost }, choices: [{ message: { content: `answer from ${model}` }, finish_reason: 'stop' }] });
function net(reply) {
  const calls = [];
  const f = async (url, init = {}) => { calls.push({ url: String(url), model: init.body ? JSON.parse(init.body).model : null }); return reply(String(url)); };
  f.calls = calls;
  return f;
}
const msgs = [{ role: 'user', content: 'TEST question' }];
const ask = (o) => freeChat({ messages: msgs, root: ROOT, plan: PLAN(), env: { OPENROUTER_API_KEY: 'sk-test' }, ...o });
beforeEach(() => resetFreeReader({ plan: true }));

test('every free lane down ends in the named stop NO_FREE_MODEL, and only the plan\'s $0 models were asked', async () => {
  const f = net(() => res(503, { error: { message: 'down' } }));
  const r = await ask({ fetchImpl: f });
  assert.equal(r.ok, false, JSON.stringify(r));
  assert.equal(r.stop, 'NO_FREE_MODEL');
  assert.ok(f.calls.length >= FREE.length);
  assert.ok(f.calls.every((c) => c.url.includes('openrouter.ai') && FREE.includes(c.model)), JSON.stringify(f.calls));
});

test('no key ends in FREE_MODEL_KEY_MISSING with no network call', async () => {
  const f = net(() => { throw new Error('must not be called'); });
  const r = await ask({ env: {}, fetchImpl: f });
  assert.equal(r.ok, false);
  assert.equal(r.stop, 'FREE_MODEL_KEY_MISSING');
  assert.equal(f.calls.length, 0);
});

test('an unreadable model plan ends in MODEL_PLAN_UNREADABLE: there is no default list', async () => {
  const f = net(() => { throw new Error('offline'); });
  const r = await ask({ plan: undefined, fetchImpl: f });
  assert.equal(r.ok, false);
  assert.equal(r.stop, 'MODEL_PLAN_UNREADABLE');
  assert.ok(f.calls.every((c) => new URL(c.url).hostname === 'raw.githubusercontent.com'), 'only the plan was asked for');
});

test('a reported cost throws PaidCostError', async () => {
  await assert.rejects(ask({ fetchImpl: net(() => answer(FREE[0], 0.0003)) }), (e) => e instanceof PaidCostError && e.code === 'PAID_COST_REPORTED');
});

test('an answer from a model off the plan throws PaidCostError', async () => {
  await assert.rejects(ask({ fetchImpl: net(() => answer('openai/gpt-4o-mini')) }), (e) => e instanceof PaidCostError);
});

test('a $0 answer from the plan comes back with its lane and model, on kind 3', async () => {
  const f = net((u) => (u.includes('openrouter.ai') ? answer(FREE[0]) : res(404, {})));
  const r = await ask({ fetchImpl: f });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.lane, 'openrouter_free');
  assert.equal(r.model, FREE[0]);
  assert.equal(r.answer, `answer from ${FREE[0]}`);
  assert.equal(r.cost_usd, 0);
  assert.equal(PLAN_KIND, 3);
});

test('the committed routing config loads; a model list, a paid fallback or a non-zero cap is refused', () => {
  const cfg = loadRouting(ROOT);
  assert.equal(cfg.policy.max_cost_usd, 0);
  for (const bad of [
    { ...cfg, free_models: [{ id: FREE[0], pricing: { prompt: '0', completion: '0' } }] },
    { ...cfg, models: [FREE[0]] },
    { ...cfg, policy: { ...cfg.policy, fallback_to_paid: true } },
    { ...cfg, policy: { ...cfg.policy, max_cost_usd: 0.01 } },
  ]) assert.throws(() => checkRouting(bad), /FAIL_LOUD/);
});

test('the plan check is FAIL, never free, when the plan or pricing cannot be read', async () => {
  assert.equal((await checkPlan({ check: async () => { throw new Error('offline'); } })).state, 'FAIL');
  assert.equal((await checkPlan({ check: async () => ({ ok: false, problems: ['OpenRouter pricing could not be read'], notes: [] }) })).state, 'FAIL');
  assert.equal((await checkPlan({ check: async () => ({ ok: true, problems: [], notes: [] }) })).state, 'OK');
});

test('keyInfo returns the label alone and reports a refused key, never the key itself', async () => {
  const secret = 'sk-or-v1-test-secret-0123456789';
  const ok = await keyInfo(secret, async () => res(200, { data: { label: 'sk-or-v1-tes...789', limit: 0, usage: 0, extra: secret } }));
  assert.equal(ok.label, 'sk-or-v1-tes...789');
  assert.ok(!JSON.stringify(ok).includes(secret));
  assert.equal((await keyInfo(secret, async () => res(401, { error: { message: 'disabled' } }))).status, 'http_401');
  assert.equal((await keyInfo('')).status, 'no_key');
});

// ------------------------------------------------------------------ the real caller, end to end
// The probe runs as a child process in a scratch folder, with fetch stubbed by an --import
// module (plan, key and model replies chosen by STUB_SCENARIO). No real key is passed.
const STUB = `
const plan = ${JSON.stringify(PLAN())};
const j = (s, b) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
globalThis.fetch = async (url) => {
  const u = String(url);
  if (u.includes('raw.githubusercontent.com')) return j(200, plan);
  if (u.endsWith('/auth/key')) return j(200, { data: { label: 'stub-label', limit: 0, usage: 0 } });
  const s = process.env.STUB_SCENARIO;
  if (s === 'down') return j(503, { error: { message: 'down' } });
  if (s === 'paid') return j(200, { model: ${JSON.stringify(FREE[0])}, usage: { cost: 0.002 }, choices: [{ message: { content: 'x' } }] });
  return j(200, { model: ${JSON.stringify(FREE[0])}, usage: { cost: 0 }, choices: [{ message: { content: 'Try billionairehighperformancecoach.com' } }] });
};`;
function probe(scenario) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'probe-'));
  for (const p of ['config/llm_routing.json', 'data/signals/citation_probe_config.json']) fs.cpSync(path.join(ROOT, p), path.join(dir, p));
  fs.writeFileSync(path.join(dir, 'queries.json'), JSON.stringify(['TEST which coach for executives']));
  fs.writeFileSync(path.join(dir, 'stub.mjs'), STUB);
  const r = spawnSync(process.execPath, ['--import', pathToUrl(path.join(dir, 'stub.mjs')), path.join(ROOT, 'scripts/llm_citation_probe.mjs'), '--queries', 'queries.json', '--limit', '1'], {
    cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: process.env.HOME, OPENROUTER_API_KEY: 'sk-test', STUB_SCENARIO: scenario },
  });
  const outFile = path.join(dir, 'data/signals/llm_citation_observations.json');
  const doc = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : null;
  fs.rmSync(dir, { recursive: true, force: true });
  return { code: r.status, out: `${r.stdout}${r.stderr}`, doc };
}
const pathToUrl = (p) => new URL(`file://${p}`).href;

test('probe: every lane down records the named stop NO_FREE_MODEL and exits 0', () => {
  const r = probe('down');
  assert.equal(r.code, 0, r.out);
  assert.equal(r.doc?.last_skip?.state, 'NO_FREE_MODEL', r.out);
  assert.match(r.out, /NAMED STOP NO_FREE_MODEL/);
  assert.deepEqual(r.doc?.latest_summary?.answered_by, [], 'a run no model answered names no plan lane');
  assert.doesNotMatch(r.out, /RECEIPT/);
});

test('probe: a reported cost fails the run, never a provider error it walks past', () => {
  const r = probe('paid');
  assert.notEqual(r.code, 0, r.out);
  assert.match(r.out, /PaidCostError: PAID COST REPORTED/);
  assert.equal(r.doc, null, 'the run stops at the breach: no observation (and no "provider_error") is recorded');
});

test('probe: a $0 answer is recorded with the plan model that gave it', () => {
  const r = probe('answer');
  assert.equal(r.code, 0, r.out);
  const obs = r.doc?.runs?.at(-1)?.observations?.[0];
  assert.equal(obs?.engine, `openrouter:${FREE[0]}`, r.out);
  assert.equal(obs?.status, 'observed');
  assert.equal(obs?.self_cited, true);
});

test('probe: the run names the plan lane and model that answered, in the observation, the summary and the receipt line', () => {
  const r = probe('answer');
  assert.equal(r.code, 0, r.out);
  assert.equal(r.doc?.runs?.at(-1)?.observations?.[0]?.lane, 'openrouter_free', r.out);
  assert.deepEqual(r.doc?.latest_summary?.answered_by, [{ lane: 'openrouter_free', model: FREE[0] }]);
  assert.match(r.out, new RegExp(`RECEIPT: free router, 1 answered, plan lanes and models: openrouter_free ${FREE[0].replace(/[/.]/g, '\\$&')}, cost_usd=0`));
});
