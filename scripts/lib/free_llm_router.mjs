// The only path from this repository to a language model.
//
// Owner, 11 Oct 2026: "nothing should be paid". Which models run is the model plan
// (boss-os src/shared/models/chains.json, her yes 4 Dec 2026), read by the shared free
// reader (search-loop/free-reader): $0 lanes only, first to last. This file lists no
// models of its own, and config/llm_routing.json may not list any either (a second
// list beside the plan is refused). When no free model answers, the caller gets the
// reader's named stop (NO_FREE_MODEL, FREE_MODEL_KEY_MISSING, MODEL_PLAN_UNREADABLE …)
// and must generate nothing. A reported cost, or an answer from a model off the plan,
// throws PaidCostError and fails the run.
//
// paidLaneAllowed() is the matching gate for the lanes that cannot be free at all
// (OpenRouter's web plugin bills per request): they run only when CONFIRM_PAID is
// exactly "true", which the workflows set only on workflow_dispatch with
// confirm_paid: true.
//
//   node scripts/lib/free_llm_router.mjs --check          the plan reads and its OpenRouter models are still $0
//   node scripts/lib/free_llm_router.mjs --check --ping   ...and one free model answers a marked TEST prompt
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { freeRead, checkFree, PaidCostError } from 'search-loop/free-reader';

export { PaidCostError };
export const ROUTING_PATH = 'config/llm_routing.json';
export const DISABLED_STATE = 'DISABLED_BY_OWNER_POLICY';
// Kind 3 (reading): the one caller here is the citation probe, an internal measurement
// whose answers are recorded, never published.
export const PLAN_KIND = 3;
// Keys that would put a model list in this repo beside the plan.
export const REFUSED_LIST_KEYS = ['free_models', 'models', 'excluded_models', 'pricing_snapshot'];

export function loadRouting(root = process.cwd()) {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, ROUTING_PATH), 'utf8'));
  return checkRouting(cfg);
}

export function checkRouting(cfg) {
  if (cfg?.policy?.max_cost_usd !== 0) throw new Error(`[free-llm-router] FAIL_LOUD: ${ROUTING_PATH} policy.max_cost_usd must be 0, found ${JSON.stringify(cfg?.policy?.max_cost_usd)}`);
  if (cfg?.policy?.fallback_to_paid !== false) throw new Error(`[free-llm-router] FAIL_LOUD: ${ROUTING_PATH} policy.fallback_to_paid must be false`);
  const lists = REFUSED_LIST_KEYS.filter((k) => cfg && Object.hasOwn(cfg, k));
  if (lists.length) throw new Error(`[free-llm-router] FAIL_LOUD: ${ROUTING_PATH} carries ${lists.join(', ')}; the model plan (boss-os chains.json) is the only model list`);
  return cfg;
}

// Callers pass process.env.CONFIRM_PAID explicitly, so the read is visible in the
// lane script itself (validate:workflow-step-env-contract traces env names there).
export function paidLaneAllowed(confirmPaid) {
  return confirmPaid === 'true';
}

export function paidLaneStopMessage(lane) {
  return `[${lane}] NAMED STOP ${DISABLED_STATE}: this lane bills per call and the owner turned paid model calls off on 11 Oct 2026 ("nothing should be paid"). Nothing was called. To run it once on purpose: workflow_dispatch with confirm_paid: true.`;
}

function parseJson(text) { try { return JSON.parse(text); } catch { return {}; } }

// Which OpenRouter key is this? GET /api/v1/auth/key describes the calling key without
// exposing it. Only these six fields are kept; the key itself is never printed. It says
// which key ran, never which model runs.
export async function keyInfo(apiKey = process.env.OPENROUTER_API_KEY, fetchImpl = fetch) {
  if (!apiKey) return { status: 'no_key' };
  try {
    const res = await fetchImpl('https://openrouter.ai/api/v1/auth/key', { headers: { authorization: `Bearer ${apiKey}` } });
    // A failed body read is an error, never an "ok" key with every field null.
    const body = parseJson(await res.text());
    if (!res.ok) return { status: `http_${res.status}`, error: String(body?.error?.message || '').slice(0, 120) };
    const d = body?.data || {};
    return { status: 'ok', label: d.label ?? null, limit: d.limit ?? null, usage: d.usage ?? null, is_free_tier: d.is_free_tier ?? null, limit_remaining: d.limit_remaining ?? null, disabled: d.disabled ?? null };
  } catch (e) {
    return { status: 'error', error: String(e?.message || e).slice(0, 120) };
  }
}

// messages: OpenAI-style chat messages. Returns
//   { ok: true, model, lane, answer, cost_usd: 0, attempts }  or
//   { ok: false, stop, reason, attempts }  (stop is the reader's named stop; nothing generated)
// Throws PaidCostError on any reported cost or an answer from a model off the plan.
export async function freeChat({ messages, maxTokens = 1200, temperature = 0, timeoutMs, env = process.env, fetchImpl = fetch, plan, root, read = freeRead } = {}) {
  loadRouting(root);
  const r = await read({ kind: PLAN_KIND, messages, maxTokens, temperature, env, fetchImpl, plan, ...(timeoutMs ? { timeoutMs } : {}) });
  if (!r?.ok) return { ok: false, stop: r?.stop || 'NO_FREE_MODEL', reason: r?.reason || 'the free reader returned no answer; nothing was generated', attempts: r?.attempts || [] };
  return { ok: true, model: r.model, lane: r.lane, answer: r.text, cost_usd: 0, attempts: r.attempts || [] };
}

// Keyless unless ping: the plan reads, the kind is known, and every OpenRouter model it
// runs is still listed at $0. An unreadable plan or pricing list is FAIL, never free.
export async function checkPlan({ ping = false, env = process.env, fetchImpl = fetch, check = checkFree } = {}) {
  let r;
  try { r = await check({ kind: PLAN_KIND, ping, env, fetchImpl }); } catch (err) { return { state: 'FAIL', problems: [String(err?.message || err)], notes: [] }; }
  return { state: r?.ok ? 'OK' : 'FAIL', problems: r?.problems || ['checkFree returned nothing'], notes: r?.notes || [], receipt: r?.receipt };
}

async function main(argv) {
  if (!argv.includes('--check')) { console.error('usage: free_llm_router.mjs --check [--ping]'); return 2; }
  loadRouting(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'));
  const r = await checkPlan({ ping: argv.includes('--ping') });
  for (const n of r.notes) console.log(`note: ${n}`);
  console.log(`LLM_ROUTER_RECEIPT ${JSON.stringify({ kind: PLAN_KIND, state: r.state, problems: r.problems, receipt: r.receipt })}`);
  if (r.state !== 'OK') { console.error(`NAMED STOP FREE_MODEL_CHECK: ${r.problems.join('; ')}`); return 1; }
  console.log(r.receipt?.answered ? `free model answered: ${r.receipt.answered} (cost $0)` : `model plan kind ${PLAN_KIND} reads; its OpenRouter models are $0`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => { console.error(`[free-llm-router] ${e.code || 'ERROR'} ${e.message}`); process.exitCode = 1; });
}
