#!/usr/bin/env node
// validate:zero-paid-llm - owner, 11 Oct 2026: "nothing should be paid ... cut the
// probes and make them free."
//
// Refuses, by reading the code and workflows rather than any prose:
//  1. config/llm_routing.json with a max_cost_usd other than 0, a paid fallback, or
//     a model list of its own (the model plan, boss-os chains.json, read through
//     search-loop/free-reader, is the only list); a router that is not the thin call
//     to that reader, or a search-loop dependency not pinned to a v1.18+ tag.
//  2. Any script that sends a request to a model provider other than the free
//     router (scripts/lib/free_llm_router.mjs) or a paid lane listed in
//     paid_lanes - and every paid lane must gate on paidLaneAllowed().
//  3. A scheduled workflow exposing a model-provider secret to a step that a
//     schedule can reach, or a paid-lane step whose CONFIRM_PAID is not
//     gated on workflow_dispatch + inputs.confirm_paid (default false).
// Hard-fails on zero items scanned. Evidence: artifacts/validation/zero-paid-llm.json
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];
const evidence = { checked_at: new Date().toISOString(), models_from: 'boss-os chains.json via search-loop/free-reader', model_callers: [], workflows_scanned: 0, scheduled_workflows: [], provider_secret_refs: [] };
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

// 1. Routing config
const ROUTING = 'config/llm_routing.json';
let routing = {};
try { routing = JSON.parse(rd(ROUTING)); } catch (e) { errors.push(`${ROUTING}: unreadable (${e.message})`); }
if (routing?.policy?.max_cost_usd !== 0) errors.push(`${ROUTING}: policy.max_cost_usd must be 0`);
if (routing?.policy?.fallback_to_paid !== false) errors.push(`${ROUTING}: policy.fallback_to_paid must be false`);
// A model list here would be a second source of truth beside the model plan: refused.
for (const k of ['free_models', 'models', 'excluded_models', 'pricing_snapshot']) if (routing && Object.hasOwn(routing, k)) errors.push(`${ROUTING}: carries "${k}"; the model plan (boss-os src/shared/models/chains.json) is the only model list - remove it`);
{
  let dep = '';
  try { dep = String(JSON.parse(rd('package.json'))?.dependencies?.['search-loop'] || ''); } catch { /* reported below */ }
  const m = dep.match(/^github:seq23\/search-loop#v1\.(\d+)\.\d+$/);
  if (!m || Number(m[1]) < 18) errors.push(`package.json: dependency search-loop must be github:seq23/search-loop#v1.18.0 or a later v1 tag (the free reader), found ${JSON.stringify(dep)}`);
}

// 2. Model callers in code
const PROVIDER_HOST = /(openrouter\.ai\/api|generativelanguage\.googleapis\.com|api\.openai\.com|api\.anthropic\.com|api\.perplexity\.ai|serpapi\.com|api\.groq\.com|api\.together\.xyz|api\.mistral\.ai|api\.deepseek\.com)/;
const ROUTER = 'scripts/lib/free_llm_router.mjs';
const paidScripts = Object.entries(routing?.paid_lanes || {}).filter(([k]) => !k.startsWith('_')).map(([, v]) => v?.script).filter(Boolean);
if (!paidScripts.length) errors.push(`${ROUTING}: paid_lanes lists no scripts; the probe lanes must be named so they can be gated`);
const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules' && !e.name.startsWith('.')) walk(rel, out); }
    else if (/\.(m?js|cjs|py|sh)$/.test(e.name)) out.push(rel);
  }
  return out;
};
const codeFiles = [...walk('scripts'), ...walk('.github/scripts')];
if (!codeFiles.length) errors.push('no code files scanned under scripts/ - zero items is a failure, not a pass');
for (const f of codeFiles) {
  const src = rd(f);
  const calls = /\bfetch\s*\(|requests\.(post|get)\(|urlopen\(|curl\s/.test(src);
  if (!calls || !PROVIDER_HOST.test(src)) continue;
  evidence.model_callers.push(f);
  if (paidScripts.includes(f)) {
    if (!/paidLaneAllowed\(process\.env\.CONFIRM_PAID\)/.test(src)) errors.push(`${f}: paid lane does not gate on paidLaneAllowed(process.env.CONFIRM_PAID)`);
    continue;
  }
  errors.push(`${f}: calls a model provider outside the free router (${ROUTER}) and is not a gated paid lane in ${ROUTING}`);
}
// The router is a thin call to the shared reader: it imports it, keeps the policy
// check, and holds no model id or chat endpoint of its own.
{
  const src = fs.existsSync(path.join(ROOT, ROUTER)) ? rd(ROUTER) : '';
  if (!/from 'search-loop\/free-reader'/.test(src) || !/\bfreeRead\b/.test(src)) errors.push(`${ROUTER}: the free router is missing or does not call search-loop/free-reader`);
  if (!src.includes('loadRouting(')) errors.push(`${ROUTER}: must check the $0 policy in ${ROUTING} before every call`);
  if (/chat\/completions|generativelanguage|['"][\w.-]+\/[\w.-]+:free['"]/.test(src)) errors.push(`${ROUTER}: names a chat endpoint or a model id of its own; the model plan decides`);
}

// 3. Workflows
const SECRET = /secrets\.(OPENROUTER|GEMINI|GOOGLE_GEMINI|OPENAI|ANTHROPIC|PERPLEXITY|SERPAPI)\w*/;
const GATE = /github\.event_name == 'workflow_dispatch' && inputs\.confirm_paid/;
const PAID_STEP = /llm_citation_probe|search:observe|search:intelligence-cycle|workflow:search-intelligence/;
const wfDir = '.github/workflows';
const workflows = fs.readdirSync(path.join(ROOT, wfDir)).filter((f) => /\.ya?ml$/.test(f));
evidence.workflows_scanned = workflows.length;
if (!workflows.length) errors.push('no workflows scanned - zero items is a failure, not a pass');
const indentOf = (l) => l.match(/^\s*/)[0].length;
// The ONE scheduled lane allowed the OpenRouter key: the shared search loop
// (owner ruling 1 Nov 2026: daily pages, "writing model: each site's existing $0
// model route"). It is allowed only in this exact shape, every part checked:
//  - the job calls the engine seq23/search-loop/.github/workflows/search-loop.yml at @v1, at an
//    exact release tag v1.18.0 or later (the model-plan reader; same floor as the package.json
//    dependency), or pinned to a full 40-character commit sha of that same repo and path
//    (boss-os #574). Any other repo, path, branch, short tag or older release fails. With an
//    exact release tag every job's engine_ref names that same tag, so the engine code runs at
//    the release the workflow is pinned to (a floating engine_ref: v1 under a pinned workflow
//    ran whatever v1 pointed at that day);
//  - the key is passed only in that call's `secrets:` block, and it is the only
//    model-provider secret the file names;
//  - search-loop.config.json, and every other config a job passes as `config:`, names no
//    llm.routing_file: the engine's models come from the model plan (v1.18.0+) and never
//    from a list a config points at. The engine refuses a non-zero usage.cost.
// Any other scheduled exposure still fails. docs/cost/zero-paid-llm.md says the same.
const FREE_ROUTED_CALLER = { file: 'search-loop.yml', uses: /^uses: seq23\/search-loop\/\.github\/workflows\/search-loop\.yml@(v1|v1\.(\d+)\.\d+|[0-9a-f]{40})$/, secret: 'OPENROUTER_API_KEY', config: 'search-loop.config.json' };
function freeRoutedCallerAllows(wf, lines, i) {
  if (wf !== FREE_ROUTED_CALLER.file) return false;
  // Every job in the file calls the engine (two since 27 Nov 2026): one good `uses:` never covers another.
  const uses = lines.filter((l) => /^\s+uses:/.test(l));
  const refs = uses.map((l) => l.trim().match(FREE_ROUTED_CALLER.uses));
  if (!uses.length || !refs.every((m) => m && (m[2] === undefined || Number(m[2]) >= 18))) return false;
  const tags = [...new Set(refs.filter((m) => m[2] !== undefined).map((m) => m[1]))];
  if (tags.length > 1 || (tags.length === 1 && refs.some((m) => m[1] !== tags[0]))) return false;
  if (tags.length === 1) {
    const engineRefs = lines.filter((l) => /^\s+engine_ref:/.test(l)).map((l) => l.match(/^\s+engine_ref:\s*["']?([^"'\s#]+)/)?.[1]);
    if (engineRefs.length !== uses.length || engineRefs.some((r) => r !== tags[0])) return false;
  }
  const names = lines.filter((l) => SECRET.test(l) && !/^\s*#/.test(l)).map((l) => l.match(SECRET)[0]);
  if (names.some((n) => n !== `secrets.${FREE_ROUTED_CALLER.secret}`)) return false;
  let j = i - 1; while (j >= 0 && (!lines[j].trim() || indentOf(lines[j]) >= indentOf(lines[i]))) j--;
  if (j < 0 || lines[j].trim() !== 'secrets:') return false;
  // Every site config the caller runs the engine with (the default one, plus each job's `config:`
  // input: aplayermode.com joined on 27 Nov 2026) must name no model list of its own.
  const configs = [FREE_ROUTED_CALLER.config, ...lines.map((l) => l.match(/^\s+config:\s*["']?([^"'\s#]+)["']?\s*(?:#.*)?$/)?.[1]).filter(Boolean)];
  return configs.every((file) => { try { const c = JSON.parse(rd(file)); return !!c && typeof c === 'object' && !c?.llm?.routing_file; } catch { return false; } });
}
for (const wf of workflows) {
  const rel = `${wfDir}/${wf}`;
  const lines = rd(rel).split('\n');
  const scheduled = lines.some((l) => /^\s+schedule:\s*$/.test(l));
  if (scheduled) evidence.scheduled_workflows.push(rel);
  // Steps: a "- " list item inside steps:
  const stepStarts = [];
  lines.forEach((l, i) => { if (/^\s*- (name|uses|run|if|id|env):?/.test(l) || /^\s*- [a-z_-]+:/.test(l)) stepStarts.push(i); });
  const stepOf = (i) => {
    let s = -1; for (const st of stepStarts) if (st <= i) s = st;
    if (s < 0) return null;
    const ind = indentOf(lines[s]);
    let e = s + 1; while (e < lines.length && !(lines[e].trim() && indentOf(lines[e]) <= ind)) e++;
    return lines.slice(s, e).join('\n');
  };
  lines.forEach((l, i) => {
    if (!SECRET.test(l) || /^\s*#/.test(l)) return;
    const step = stepOf(i);
    const ref = `${rel}:${i + 1}`;
    evidence.provider_secret_refs.push(ref);
    if (freeRoutedCallerAllows(wf, lines, i)) { evidence.free_routed_scheduled = [...(evidence.free_routed_scheduled || []), ref]; return; }
    if (!step) { errors.push(`${ref}: model-provider secret outside any step (workflow/job env reaches every step)`); return; }
    if (!scheduled) return;
    const stepIfDispatch = /\n?\s*-?\s*if:.*github\.event_name == 'workflow_dispatch'/.test(step);
    if (!GATE.test(l) && !stepIfDispatch) errors.push(`${ref}: scheduled workflow exposes a model-provider secret to a step a schedule can reach`);
  });
  if (!scheduled) continue;
  for (const st of stepStarts) {
    const step = stepOf(st);
    if (!step || !PAID_STEP.test(step.split('\n').filter((x) => !/^\s*#/.test(x)).join('\n'))) continue;
    if (!/^\s+WORKFLOW_ARGV:/m.test(step) && !/CONFIRM_PAID:/.test(step)) errors.push(`${rel}:${st + 1}: step runs a paid lane with no CONFIRM_PAID env`);
    const cp = step.match(/CONFIRM_PAID:\s*(.*)/);
    if (cp && !GATE.test(cp[1])) errors.push(`${rel}:${st + 1}: CONFIRM_PAID is not gated on workflow_dispatch + inputs.confirm_paid`);
    if (cp) {
      const src = lines.join('\n');
      const input = src.match(/confirm_paid:\s*\n((?:\s{8,}.*\n)+)/);
      if (!input || !/type:\s*boolean/.test(input[1]) || !/default:\s*false/.test(input[1])) errors.push(`${rel}: workflow_dispatch input confirm_paid must be boolean, default false`);
    }
  }
}

fs.mkdirSync(path.join(ROOT, 'artifacts/validation'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'artifacts/validation/zero-paid-llm.json'), JSON.stringify({ ...evidence, errors, status: errors.length ? 'FAIL' : 'PASS' }, null, 2) + '\n');
if (errors.length) { console.error(`[validate:zero-paid-llm] FAIL (${errors.length})`); for (const e of errors) console.error(`  - ${e}`); process.exit(1); }
console.log(`[validate:zero-paid-llm] PASS models_from=plan (no list in ${ROUTING}) model_callers=${evidence.model_callers.length} (${evidence.model_callers.join(', ')}) workflows=${workflows.length} scheduled=${evidence.scheduled_workflows.length} provider_secret_refs=${evidence.provider_secret_refs.length}`);
