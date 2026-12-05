# Zero paid LLM calls

Owner, 11 Oct 2026: "nothing should be paid … cut the probes and make them free."
Policy lives in code: `config/llm_routing.json` (read by `scripts/lib/free_llm_router.mjs`); which
models run is the model plan (boss-os `src/shared/models/chains.json`), never a list in this repo;
guarded by the `zero-paid-llm` check in `npm run validate` (the merge gate).

## What was paid (inventory taken 11 Oct 2026)

| Call site | Schedule | Model | What it did | Now |
|---|---|---|---|---|
| `scripts/llm_citation_probe.mjs` in Daily Citation Intelligence | daily 13:37 UTC | `openai/gpt-4o-mini` + OpenRouter web plugin (billed per request) | 25 grounded questions a run; recorded whether answers cited our domains (`data/signals/llm_citation_observations.json`) | **Off every schedule.** Run by hand, knowledge mode goes through the free router (the model plan's $0 lanes only). Grounded (paid) mode runs only with `confirm_paid: true`; otherwise `DISABLED_BY_OWNER_POLICY`, exit 0, nothing called |
| `scripts/search_intelligence/observe_live_search.mjs` in Search Intelligence Cycle (`search:observe`, run twice per cycle) | daily 13:23 UTC | `openai/gpt-4o-mini` + web plugin, `parallel` engine (~$0.00127/call) | up to 24 grounded observations × 2 passes a run (`data/search_intelligence/live_search_observations.json`) | **Off.** The cycle stays daily for the free parts (GSC truth, diagnose, bounded repair); the observer gets no key and records `DISABLED_BY_OWNER_POLICY` (healthy by policy, only when 0 calls were attempted) unless dispatched with `confirm_paid: true` |
| Gemini path in `llm_citation_probe.mjs` | none (no key in CI) | `gemini-3.6-flash` | knowledge/grounded fallback | **Removed** |

Already free, verified by reading the code: Spry Content Release, Agent Drop Intake and the
zero-dollar autonomous gap fill (`release:zero-dollar-autonomous`) made no model calls at all (all three retired 7 Nov 2026).

## The free router

- `scripts/lib/free_llm_router.mjs` is a thin call to the shared reader `search-loop/free-reader`
  (dependency `github:seq23/search-loop#v1.18.0`). The reader walks the model plan, boss-os
  `src/shared/models/chains.json`, kind 3 (reading), first lane to last, and runs only its $0 lanes
  (Gemini free keys, Workers AI free allowance, OpenRouter `:free` models with `provider.max_price` 0).
- `config/llm_routing.json` keeps `max_cost_usd: 0` and `fallback_to_paid: false`, and lists no models:
  a `free_models`, `models`, `excluded_models` or `pricing_snapshot` key there is refused by the router
  and by `zero-paid-llm`. To change which free models run, change the plan in boss-os; every site picks
  it up on its next run.
- A reported `usage.cost` above 0, or an answer from a model that is not on the plan, throws
  `PaidCostError` (`PAID_COST_REPORTED`) and fails the run.
- No free model answers → `NO_FREE_MODEL`; no $0 lane has a key → `FREE_MODEL_KEY_MISSING`; the plan
  cannot be read → `MODEL_PLAN_UNREADABLE` (there is no default list). The citation probe records the
  stop by name, exits 0 and generates nothing.
- `node scripts/lib/free_llm_router.mjs --check` (no key) confirms the plan reads and its OpenRouter
  models are still listed at $0; `--check --ping` also makes one marked TEST read.

## Running a paid lane on purpose

Actions → the workflow → Run workflow → tick `confirm_paid`. Nothing scheduled can reach a
model-provider secret; the `zero-paid-llm` check fails the build if that changes.

**One scheduled exception (1 Nov 2026):** the shared search loop (`.github/workflows/search-loop.yml`,
owner ruling "writing model: each site's existing $0 model route") writes its daily pages with the engine's
free lanes. The `zero-paid-llm` check allows it only in this exact shape: every job calls
`seq23/search-loop/.github/workflows/search-loop.yml` at `@v1`, a full commit sha, or an exact release
`@v1.18.0` or later (then every `engine_ref` names that same release; today both jobs run `v1.18.0`), `OPENROUTER_API_KEY` is the only provider secret
and is passed only in that call's `secrets:` block, and no engine config (`search-loop.config.json`,
`search-loop.aplayermode.config.json`) names an `llm.routing_file`: the engine's models come from the
model plan (search-loop v1.18.0 and later), never from a list a config points at. The engine fails
loud on any non-zero `usage.cost`. Change any part and the validator fails again.
